// Run from the desktop homepage with agent-browser eval --stdin < src/dev/garage/return-transition.js
(async () => {
	const nextSwap = () =>
		new Promise((resolve) => {
			document.addEventListener("astro:before-swap", (event) => resolve(event.viewTransition), {
				once: true,
			});
		});

	const opening = nextSwap();
	document.querySelector(".garage-link:not([data-home-widget-copy])").click();
	await (await opening).finished;

	const hasBoxAnimation = () =>
		document
			.getAnimations()
			.some(
				(animation) => animation.effect?.pseudoElement === "::view-transition-group(garage-box)",
			);
	await new Promise(requestAnimationFrame);
	if (hasBoxAnimation()) throw Error("Garage animation persisted after opening");

	const returning = nextSwap();
	history.back();
	const transition = await returning;
	await transition.ready;

	// The box grows from the wordmark into the home widget. A spring can
	// settle a few pixels, but must never flash back to its mid-flight size.
	const widths = [];
	const sample = () => {
		const style = getComputedStyle(document.documentElement, "::view-transition-group(garage-box)");
		const width = Number.parseFloat(style.width);
		if (Number.isFinite(width)) widths.push(width);
	};
	const frame = () => {
		sample();
		id = requestAnimationFrame(frame);
	};
	let id = requestAnimationFrame(frame);
	await transition.finished;
	cancelAnimationFrame(id);
	await new Promise(requestAnimationFrame);
	if (hasBoxAnimation()) throw Error("Garage animation persisted after returning");
	if (widths.length < 3 || widths.at(-1) <= widths[0])
		throw Error("Missing garage return animation");
	const drop = Math.max(...widths.slice(1).map((width, i) => widths[i] - width));
	if (drop > 8) throw Error(`Garage box shrank ${drop}px in one frame`);
	return { frames: widths.length, drop };
})();
