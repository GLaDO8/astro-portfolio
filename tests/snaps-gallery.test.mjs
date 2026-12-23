import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { photoOrder, printPositions, visiblePrints } from "../src/components/snaps/photoRoll.ts";
import { bindStack, clearStack, stackOrder, tuckPose } from "../src/components/snaps/photoStack.ts";

test("a returning print arcs behind the stack and stays invisible through spring overshoot", () => {
	for (const [x, y] of [
		[-330, 0],
		[0, 450],
		[220, -260],
	]) {
		assert.deepEqual(tuckPose(x, y, 1), { x, y, opacity: 1 });
		const mid = tuckPose(x, y, 0.5);
		assert.notEqual(mid.x * y, mid.y * x);
		assert.ok(mid.opacity > 0 && mid.opacity < 1);
		assert.ok(tuckPose(x, y, 0.1).opacity < mid.opacity);
		assert.equal(tuckPose(x, y, 0).opacity, 0);
		assert.equal(tuckPose(x, y, -0.025).opacity, 0);
	}
});

test("short and interrupted drags keep their release position until the return animates", (t) => {
	const previous = globalThis.matchMedia;
	globalThis.matchMedia = () => ({ matches: false });
	t.after(() => {
		if (previous) globalThis.matchMedia = previous;
		else delete globalThis.matchMedia;
	});
	const mobile = Object.assign(new EventTarget(), { matches: true });
	const card = { style: {}, dataset: {} };
	const grid = Object.assign(new EventTarget(), {
		childElementCount: 3,
		firstElementChild: card,
		style: { setProperty() {}, removeProperty() {} },
		setPointerCapture() {},
		hasPointerCapture: () => false,
	});
	const pointer = (type, x) =>
		grid.dispatchEvent(
			Object.assign(new Event(type), {
				pointerId: 1,
				isPrimary: true,
				button: 0,
				clientX: x,
				clientY: 0,
			}),
		);
	for (const [type, x] of [
		["pointerup", 6],
		["lostpointercapture", 85],
		["pointercancel", 120],
	]) {
		const controller = new AbortController();
		bindStack(grid, mobile, controller.signal);
		pointer("pointerdown", 0);
		pointer("pointermove", x);
		const dragged = card.style.translate;
		assert.ok(dragged);
		pointer(type, x);
		assert.equal(card.style.translate, dragged, type);
		pointer("pointermove", x + 10);
		assert.equal(card.style.translate, dragged, type);
		controller.abort();
		assert.equal(card.style.translate, "");
	}
});

test("mobile keeps the selected print first and groups similar shapes across the loop", () => {
	const ratios = [1.5, 0.56, 0.67, 2.1, 1.7, 0.78, 1.43, 0.67];
	const order = stackOrder(ratios);
	assert.equal(order[0], 0);
	assert.deepEqual(
		order.toSorted((a, b) => a - b),
		ratios.map((_, i) => i),
	);
	const shapes = order.map((i) => ratios[i]);
	const changes = shapes.filter((ratio, i) => ratio < 1 !== shapes.at(i - 1) < 1);
	assert.equal(changes.length, 2);
	for (const ratio of changes) assert.ok(ratio > 0.6 && ratio < 2);
});

test("swipes clear the stack along the release direction without pulling long drags back", () => {
	for (const [x, y] of [
		[20, 0],
		[-20, 0],
		[0, 15],
		[0, -15],
		[10, -10],
		[-20, 40],
		[500, 20],
	]) {
		const end = clearStack(x, y, 300, 450);
		assert.ok(Math.abs(end.x) >= 300 || Math.abs(end.y) >= 450);
		assert.ok(end.x * x + end.y * y > 0);
		assert.equal(end.x * y - end.y * x, 0);
		assert.ok(Math.hypot(end.x, end.y) >= Math.hypot(x, y));
	}
});

test("returning prints launch and overlap in the widget's back, left, front order", () => {
	const css = readFileSync("src/components/snaps/photo-roll.css", "utf8");
	const widget = readFileSync("src/components/widgets/SnapsWidget.tsx", "utf8");
	assert.match(widget, /id: "back".*id: "left".*id: "front"/s);
	for (const index of [0, 1, 2]) {
		assert.match(
			css,
			new RegExp(`::view-transition-group\\(stack-${index}\\)[^{]*\\{[^}]*--order: ${index};`),
		);
	}
	assert.match(css, /--delay: calc\(var\(--order\) \* 60ms\)/);
	assert.match(css, /z-index: calc\(var\(--order\) \+ 1\)/);
});

test("returning home favors full prints, then the most visible partial print", () => {
	const frames = [
		[-500, -50],
		[-300, 20],
		[10, 250],
		[80, 350],
		[240, 640],
		[500, 900],
	].map(([top, bottom]) => ({
		getBoundingClientRect: () => ({ top, bottom, height: bottom - top }),
	}));
	assert.deepEqual(visiblePrints(frames, 500), [frames[2], frames[3], frames[4]]);
	assert.deepEqual(visiblePrints(frames, 10), [frames[1]]);
});

test("the clicked Polaroids lead the roll once, in the captured order", () => {
	const ids = ["a", "b", "c", "d", "e", "f"];
	const selected = ["d", "f", "b"];
	const order = photoOrder(ids, selected);
	assert.deepEqual(order.slice(0, 3), selected);
	assert.deepEqual(order.toSorted(), ids);
	assert.deepEqual(photoOrder(ids, []).toSorted(), ids);
});

test("neighboring prints lean opposite ways on desktop", () => {
	const { positions } = printPositions([0.7, 1.6, 0.8, 1.4, 1.5, 0.7, 1]);
	positions.forEach(({ left, tilt }, index) => {
		assert.equal(left < 50, index % 2 === 0);
		if (index % 2) assert.ok(tilt * positions[index - 1].tilt < 0);
		if (index >= 2) assert.ok(tilt * positions[index - 2].tilt < 0);
	});
});

test("the desktop roll has two staggered columns and stays within the board", () => {
	const ratios = [2 / 3, 1.5, 1, 2 / 3, 1.5, 0.55, 1.3, 1.7, 0.8];
	const { positions, height } = printPositions(ratios);
	assert.ok(positions[0].left < 50 && positions[1].left > 50);
	assert.ok(positions[0].top < positions[1].top);
	const bottom = [0, 0];
	positions.forEach(({ left, top, width, tilt }, i) => {
		const column = left < 50 ? 0 : 1;
		assert.ok(left >= column * 50 && left + width <= (column + 1) * 50);
		assert.ok(top > bottom[column]);
		assert.ok(Math.abs(tilt) >= 2 && Math.abs(tilt) <= 6);
		bottom[column] = top + width / ratios[i];
		assert.ok(bottom[column] < height);
	});
});
