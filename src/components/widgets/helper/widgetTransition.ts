import {
	createGeneratorEasing,
	generateLinearEasing,
	getViewAnimationLayerInfo,
	getViewAnimations,
	reverseEasing,
	spring,
} from "motion";

function center(frame: ComputedKeyframe) {
	const matrix = new DOMMatrixReadOnly(String(frame.transform));
	return {
		x: matrix.e + Number.parseFloat(String(frame.width)) / 2,
		y: matrix.f + Number.parseFloat(String(frame.height)) / 2,
	};
}

// Offset the browser's straight-line morph without replacing its scale, tilt or crop.
// Choose the same side on the way back, bending down for horizontal moves and
// toward the middle of the screen for mainly vertical ones.
export function arcOffset(dx: number, dy: number, midX: number, viewportWidth: number) {
	const distance = Math.hypot(dx, dy);
	if (!distance) return { x: 0, y: 0 };
	const bend = Math.min(0.21, 112 / distance, (viewportWidth * 0.15) / distance);
	const side =
		Math.abs(dx) >= Math.abs(dy)
			? Math.sign(dx)
			: Math.sign(dy) * (midX < viewportWidth / 2 ? -1 : 1);
	return { x: -dy * bend * side, y: dx * bend * side };
}

function curveGroup(effect: KeyframeEffect, easing: string) {
	const [from, to] = effect.getKeyframes();
	if (!from?.transform || !to?.transform || !effect.pseudoElement) return;
	const a = center(from);
	const b = center(to);
	const { x, y } = arcOffset(b.x - a.x, b.y - a.y, (a.x + b.x) / 2, innerWidth);
	if (!Number.isFinite(x + y)) return;

	// Only translate needs intermediate samples. The native properties still
	// interpolate between their original two keyframes on the same spring.
	const steps = 24;
	const frames = Array.from({ length: steps - 1 }, (_, index) => {
		const t = (index + 1) / steps;
		const offset = 4 * t * (1 - t);
		return { offset: t, translate: `${x * offset}px ${y * offset}px` };
	});
	// Chrome can rebuild the native group animation during a repaint, briefly
	// reverting edits to its keyframes. Give the curved path its own animation.
	return document.documentElement.animate(
		[{ ...from, translate: "0px" }, ...frames, { ...to, translate: "0px" }],
		{ ...effect.getTiming(), pseudoElement: effect.pseudoElement, easing },
	);
}

// Each shared widget links back to its own spot on the homepage.
export function prepareWidgetLink(event: DocumentEventMap["astro:before-preparation"]) {
	if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches)
		return;

	const path = event.to.pathname.replace(/\/$/, "") || "/";
	const source = [...document.querySelectorAll<HTMLAnchorElement>("a[data-widget-link]")].find(
		(link) => link.pathname === path && (!event.sourceElement || event.sourceElement === link),
	);
	const name = source?.dataset.widgetLink;
	if (!source || !name) return;

	source.dataset.movingWidget = name;
	event.signal.addEventListener(
		"abort",
		() => {
			delete source.dataset.movingWidget;
		},
		{ once: true },
	);

	document.addEventListener(
		"astro:before-swap",
		({ newDocument, viewTransition }) => {
			const target = newDocument.querySelector<HTMLElement>(`a[data-widget-link="${name}"]`);
			const main = target?.closest("main");
			if (!target || !main) return;
			main.dataset.pageState = "entered";
			target.dataset.movingWidget = name;
			viewTransition.finished.then(() => {
				delete target.dataset.movingWidget;
			});
		},
		{ once: true, signal: event.signal },
	);
}

// Astro already owns the view transition. Retiming its layers avoids starting
// a second transition during the route swap.
export async function animateWidgetTransition({
	viewTransition,
}: DocumentEventMap["astro:before-swap"]) {
	if (
		matchMedia("(prefers-reduced-motion: reduce)").matches ||
		!CSS.supports("animation-timing-function", "linear(0, 1)")
	)
		return;

	try {
		await viewTransition.ready;
	} catch {
		// Navigation was interrupted before the browser created the layers.
		return;
	}

	for (const animation of getViewAnimations()) {
		const effect = animation.effect;
		if (!(effect instanceof KeyframeEffect) || !effect.pseudoElement) continue;
		const layer = getViewAnimationLayerInfo(effect.pseudoElement);
		if (
			!layer ||
			!/^(photo-frame|setup-mat|writings-folder|projects-box|garage-box|(?:roll|stack)-[012])$/.test(
				layer.layer,
			)
		)
			continue;

		// Keep the paper border in sync with its photo, leaving tape fades alone.
		const paper = animation instanceof CSSAnimation && animation.animationName === "open-print";
		if (layer.type !== "group" && !paper) continue;
		const { duration, direction } = effect.getTiming();
		if (typeof duration !== "number") continue;
		const bounce = layer.layer === "garage-box" ? 0.18 : 0.24;
		const { ease } = createGeneratorEasing({ duration, bounce }, 100, spring);
		const easing = generateLinearEasing(
			direction === "reverse" ? reverseEasing(ease) : ease,
			duration,
		);
		const curve = layer.type === "group" && curveGroup(effect, easing);
		if (curve) {
			if (animation.startTime !== null) curve.startTime = animation.startTime;
			animation.cancel();
			// Script-created animations can outlive their view-transition pseudo-elements.
			viewTransition.finished.then(() => curve.cancel());
		} else {
			effect.updateTiming({ easing });
		}
	}
}
