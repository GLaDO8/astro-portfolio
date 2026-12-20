import shuffled from "../../lib/fisher-shuffle.ts";

const random = (min: number, max: number) => min + Math.random() * (max - min);

export function photoOrder(ids: string[], selected: string[]) {
	const remaining = new Set(ids);
	const first = selected.filter((id) => remaining.delete(id));
	return [...first, ...shuffled([...remaining])];
}

// Distances are in hundredths of the board width. Keep neighbors paired
// even when several tall photos land in the same column.
export function printPositions(ratios: number[], compact: boolean) {
	const next = [5, 11];
	const inset = compact ? 3 : 4.5;
	const firstTilt = Math.random() < 0.5 ? 1 : -1;
	const positions = ratios.map((ratio, index) => {
		const column = index % 2;
		if (column === 0) {
			const earliest = Math.max(...next) - 8;
			next[0] = Math.max(next[0], earliest);
			next[1] = Math.max(next[1], earliest);
		}
		const width =
			Math.min(ratio < 1 ? random(27, 31) : random(36, 41), 44 * ratio) + (compact ? 3 : 0);
		const left = 50 * column + random(inset, 50 - inset - width);
		const top = next[column];
		const direction = (Math.floor(index / 2) + column) % 2 ? -firstTilt : firstTilt;
		const tilt = random(2, 6) * direction;
		next[column] += width / ratio + random(7, 12);
		return { left, top, width, tilt };
	});
	return { positions, height: Math.max(...next) };
}

export function arrangeRoll(page: Document, selected: string[] = []) {
	const grid = page.querySelector<HTMLElement>("[data-snaps-grid]");
	if (!grid || grid.hasAttribute("data-arranged")) return;

	const prints = new Map<string, { frame: HTMLElement; image: HTMLImageElement }>();
	for (const frame of grid.querySelectorAll<HTMLElement>("figure[data-snap]")) {
		const image = frame.querySelector("img");
		if (image && frame.dataset.snap) prints.set(frame.dataset.snap, { frame, image });
	}

	const order = photoOrder([...prints.keys()], selected);
	const items = order.map((id) => prints.get(id)).filter((item) => item !== undefined);
	const ratios = items.map(
		({ image }) => Number(image.getAttribute("width")) / Number(image.getAttribute("height")),
	);
	const { positions, height } = printPositions(ratios, matchMedia("(max-width: 40rem)").matches);
	grid.dataset.arranged = selected.length ? "widget" : "direct";
	grid.style.height = `${height}cqw`;
	items.forEach(({ frame, image }, index) => {
		const { left, top, width, tilt } = positions[index];
		frame.style.left = `${left}%`;
		frame.style.top = `${top}cqw`;
		frame.style.width = `${width}%`;
		frame.style.rotate = `${tilt}deg`;
		if (index < 3) image.loading = "eager";
		grid.append(frame);
	});
	return prints;
}

// Both directions use the rendered paper size, including responsive widget zoom.
function setPaperInsets(sheet: HTMLElement, root: HTMLElement) {
	const paper = getComputedStyle(sheet);
	const zoom = sheet.currentCSSZoom || 1;
	const edge = parseFloat(paper.paddingTop);
	const crop = sheet.querySelector<HTMLElement>("[data-photo-crop]");
	if (!crop) return;
	const bottom = parseFloat(paper.height) - edge - parseFloat(getComputedStyle(crop).height);
	root.style.setProperty("--roll-edge", `${edge * zoom}px`);
	root.style.setProperty("--roll-bottom", `${bottom * zoom}px`);
}

function clearPaperInsets() {
	document.documentElement.style.removeProperty("--roll-edge");
	document.documentElement.style.removeProperty("--roll-bottom");
}

// The mobile carousel contains multiple stacks. Only the clicked one participates.
export function prepareRoll(event: DocumentEventMap["astro:before-preparation"]) {
	const link = event.sourceElement;
	if (!(link instanceof HTMLAnchorElement) || link.pathname !== "/snaps") return;
	const sources = [...link.querySelectorAll<HTMLImageElement>("img[data-snap]")];
	if (!sources.length) return;
	const ids = sources.map((source) => source.dataset.snap ?? "");
	link.dataset.openingRoll = "";

	const load = event.loader;
	event.loader = async () => {
		await load();
		if (event.signal.aborted || event.defaultPrevented) return;
		const prints = arrangeRoll(event.newDocument, ids);
		if (
			!prints ||
			!document.startViewTransition ||
			matchMedia("(prefers-reduced-motion: reduce)").matches
		)
			return;

		// Capture the whole sheet, including the label and the extra paper below
		// the image. The destination snapshot is full bleed until it lands.
		const sheet = link.querySelector<HTMLElement>("[data-polaroid]");
		if (!sheet) return;
		setPaperInsets(sheet, event.newDocument.documentElement);

		const decodes = ids.map(async (id, index) => {
			const print = prints.get(id);
			const source = sources[index];
			const card = source.closest<HTMLElement>("[data-polaroid]");
			if (!print || !card) return;
			print.frame.dataset.flying = "";
			print.frame.style.viewTransitionName = card.style.viewTransitionName = `roll-${index}`;
			print.image.style.background = `center / cover url("${source.src}")`;
			const preload = new Image();
			preload.src = print.image.src;
			await preload.decode();
		});
		await Promise.race([
			Promise.allSettled(decodes),
			new Promise((resolve) => setTimeout(resolve, 300)),
		]);
		const main = event.newDocument.querySelector<HTMLElement>("[data-shell-content]");
		if (main) main.dataset.pageState = "entered";

		// Don't capture the prints again on an unrelated navigation or Back.
		document.addEventListener(
			"astro:before-swap",
			(swap) => {
				swap.viewTransition.finished.then(() => {
					clearPaperInsets();
					for (const { frame, image } of prints.values()) {
						delete frame.dataset.flying;
						frame.style.removeProperty("view-transition-name");
						image.style.removeProperty("background");
					}
				});
			},
			{ once: true, signal: event.signal },
		);
	};
}

export function visiblePrints(frames: HTMLElement[], viewportHeight: number) {
	return frames
		.map((frame) => {
			const { top, bottom, height } = frame.getBoundingClientRect();
			const visible = Math.min(viewportHeight, bottom) - Math.max(0, top);
			return { frame, fraction: visible / height };
		})
		.filter(({ fraction }) => fraction > 0)
		.sort((a, b) => b.fraction - a.fraction)
		.slice(0, 3)
		.map(({ frame }) => frame);
}

export function returnToStack(event: DocumentEventMap["astro:before-preparation"]) {
	if (event.to.pathname !== "/") return;
	const grid = document.querySelector<HTMLElement>("[data-snaps-grid]");
	if (!grid) return;
	const animate =
		"startViewTransition" in document && !matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (animate) grid.dataset.openingRoll = "";

	const load = event.loader;
	event.loader = async () => {
		await load();
		if (event.signal.aborted || event.defaultPrevented) return;
		const link = event.newDocument.querySelector<HTMLElement>(
			'[data-widget-grid] a[href="/snaps"]:not([data-home-widget-copy])',
		);
		const cards = link?.querySelectorAll<HTMLElement>("[data-polaroid]");
		if (!link || !cards?.length) return;
		const prints = visiblePrints(
			[...grid.querySelectorAll<HTMLElement>("figure[data-snap]")],
			innerHeight,
		);
		if (!prints.length) return;
		link.dataset.rollPhotos = JSON.stringify(prints.map((frame) => frame.dataset.snap));
		if (!animate) return;

		link.dataset.collecting = "";
		const main = event.newDocument.querySelector<HTMLElement>("[data-shell-content]");
		if (main) main.dataset.pageState = "entered";
		prints.forEach((frame, index) => {
			frame.dataset.flying = "";
			frame.style.viewTransitionName = `stack-${index}`;
			link.style.setProperty(`--card-${index}`, `stack-${index}`);
		});

		// Measure the new stack after Astro restores scroll, before the browser captures it.
		document.addEventListener(
			"astro:after-swap",
			() => {
				const scroller = link.closest<HTMLElement>(".home-widget-scroller");
				if (scroller?.clientWidth) {
					const { left, width } = link.getBoundingClientRect();
					scroller.scrollLeft += left + width / 2 - innerWidth / 2;
				}
				setPaperInsets(cards[0], document.documentElement);
			},
			{ once: true, signal: event.signal },
		);

		document.addEventListener(
			"astro:before-swap",
			(swap) => {
				swap.viewTransition.finished.then(() => {
					clearPaperInsets();
					delete link.dataset.collecting;
					for (const i of prints.keys()) link.style.removeProperty(`--card-${i}`);
				});
			},
			{ once: true, signal: event.signal },
		);
	};
}
