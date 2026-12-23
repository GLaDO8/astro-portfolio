import { type AnimationPlaybackControls, animate, motionValue } from "motion";

// Walk from tall to wide and back, so the extremes never meet at the loop seam.
// Rotate the cycle to keep the selected print on top.
export function stackOrder(ratios: number[]) {
	const sorted = ratios.map((_, i) => i).sort((a, b) => ratios[a] - ratios[b]);
	const loop = [
		...sorted.filter((_, i) => i % 2 === 0),
		...sorted.filter((_, i) => i % 2 === 1).reverse(),
	];
	const start = loop.indexOf(0);
	return [...loop.slice(start), ...loop.slice(0, start)];
}

// Continue along the release vector until the print clears the pile on either axis.
export function clearStack(x: number, y: number, width: number, height: number) {
	const factor = Math.max(1, Math.min(width / Math.abs(x), height / Math.abs(y)));
	return { x: x * factor, y: y * factor };
}

// Bend perpendicular to the swipe, then fade out before the spring rebounds.
export function tuckPose(x: number, y: number, remaining: number) {
	const t = Math.max(0, remaining);
	const bend = 4 * t * (1 - t) * Math.min(0.18, 64 / Math.hypot(x, y));
	return { x: x * t - y * bend, y: y * t + x * bend, opacity: t };
}

const settle = {
	type: "spring",
	stiffness: 500,
	damping: 34,
	restDelta: 0.002,
	restSpeed: 0.15,
} as const;

export function bindStack(grid: HTMLElement, mobile: MediaQueryList, signal: AbortSignal) {
	if (grid.childElementCount < 2) return;
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	const distance = motionValue(0);
	let drag: { id: number; x: number; y: number } | undefined;
	let returning: AnimationPlaybackControls | undefined;
	let advancing: AnimationPlaybackControls | undefined;
	let finishTuck: (() => void) | undefined;
	let x = 0;
	let y = 0;
	const front = () => grid.firstElementChild as HTMLElement;

	function move(dx: number, dy: number) {
		x = dx;
		y = dy;
		front().style.translate = `${x}px ${y}px`;
		grid.style.setProperty("--reveal", String(Math.min(1, Math.hypot(x, y) / 64)));
	}

	function resetFront() {
		returning?.stop();
		advancing?.stop();
		returning = advancing = undefined;
		x = y = 0;
		front().style.translate = "";
		grid.style.removeProperty("--reveal");
		if (drag && grid.hasPointerCapture(drag.id)) grid.releasePointerCapture(drag.id);
		drag = undefined;
	}

	function springBack() {
		drag = undefined;
		if (reduced.matches || (!x && !y)) return resetFront();
		const startX = x;
		const startY = y;
		returning = animate(1, 0, {
			...settle,
			onUpdate: (t) => move(startX * t, startY * t),
			onComplete: resetFront,
		});
	}

	// Once the print clears the pile, the next one is free to drag while it slides behind.
	function tuck(x: number, y: number) {
		finishTuck?.();
		const card = front();
		resetFront();
		grid.append(card);
		if (reduced.matches) return;

		card.dataset.tucking = "";
		function draw(t: number) {
			const pose = tuckPose(x, y, t);
			card.style.translate = `${pose.x}px ${pose.y}px`;
			card.style.opacity = String(pose.opacity);
			grid.style.setProperty("--tuck", String(t));
		}
		draw(1);
		const animation = animate(1, 0, {
			...settle,
			onUpdate: draw,
			onComplete: finish,
		});
		function finish() {
			animation.stop();
			card.style.translate = card.style.opacity = "";
			delete card.dataset.tucking;
			grid.style.removeProperty("--tuck");
			finishTuck = undefined;
		}
		finishTuck = finish;
	}

	function advance(dx: number, dy: number, velocity = 0) {
		if (reduced.matches) return tuck(0, 0);

		const pile = Array.from(grid.children)
			.slice(0, 3)
			.map((el) => el.getBoundingClientRect());
		const width = Math.max(...pile.map((box) => box.width));
		const height = Math.max(...pile.map((box) => box.height));
		const end = clearStack(dx, dy, width, height);
		const startX = x;
		const startY = y;
		const travel = Math.hypot(end.x - startX, end.y - startY);

		if (travel < 1) return tuck(end.x, end.y);
		advancing = animate(0, 1, {
			type: "spring",
			stiffness: 680,
			damping: 40,
			// Convert the finger's outward speed from px/s to progress/s.
			velocity: Math.min(12, Math.max(0, velocity / travel)),
			restDelta: 0.025,
			restSpeed: 0.5,
			onUpdate: (t) => move(startX + (end.x - startX) * t, startY + (end.y - startY) * t),
			onComplete: () => tuck(end.x, end.y),
		});
	}

	grid.addEventListener(
		"pointerdown",
		(event) => {
			if (!mobile.matches || drag || advancing || !event.isPrimary || event.button !== 0) return;
			grid.setPointerCapture(event.pointerId);
			if (returning) {
				// stop() samples between frames. Grab the last position actually painted.
				const lastX = x;
				const lastY = y;
				returning.stop();
				returning = undefined;
				move(lastX, lastY);
			}
			distance.jump(Math.hypot(x, y));
			drag = { id: event.pointerId, x: event.clientX - x, y: event.clientY - y };
		},
		{ signal },
	);

	grid.addEventListener(
		"pointermove",
		(event) => {
			if (drag?.id !== event.pointerId) return;
			move(event.clientX - drag.x, event.clientY - drag.y);
			distance.set(Math.hypot(x, y));
		},
		{ signal },
	);

	grid.addEventListener(
		"pointerup",
		(event) => {
			if (drag?.id !== event.pointerId) return;
			const dx = event.clientX - drag.x;
			const dy = event.clientY - drag.y;
			drag = undefined;
			if (Math.hypot(dx, dy) < 8) springBack();
			else advance(dx, dy, distance.getVelocity());
		},
		{ signal },
	);

	function cancelDrag(event: PointerEvent) {
		if (drag?.id === event.pointerId) springBack();
	}
	grid.addEventListener("pointercancel", cancelDrag, { signal });
	grid.addEventListener("lostpointercapture", cancelDrag, { signal });
	grid.parentElement?.querySelector("[data-next-snap]")?.addEventListener(
		"click",
		() => {
			if (mobile.matches && !advancing && !returning && !drag) advance(-1, 0);
		},
		{ signal },
	);
	function reset() {
		resetFront();
		finishTuck?.();
	}
	mobile.addEventListener("change", reset, { signal });
	signal.addEventListener("abort", reset, { once: true });
}
