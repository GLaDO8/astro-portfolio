import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { photoOrder, printPositions, visiblePrints } from "../src/components/snaps/photoRoll.ts";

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

for (const compact of [false, true]) {
	test(`neighboring prints lean opposite ways on ${compact ? "phone" : "desktop"}`, () => {
		const { positions } = printPositions([0.7, 1.6, 0.8, 1.4, 1.5, 0.7, 1], compact);
		positions.forEach(({ left, tilt }, index) => {
			assert.equal(left < 50, index % 2 === 0);
			if (index % 2) assert.ok(tilt * positions[index - 1].tilt < 0);
			if (index >= 2) assert.ok(tilt * positions[index - 2].tilt < 0);
		});
	});

	test(`the ${compact ? "phone" : "desktop"} roll has two staggered columns and stays within the board`, () => {
		const ratios = [2 / 3, 1.5, 1, 2 / 3, 1.5, 0.55, 1.3, 1.7, 0.8];
		const { positions, height } = printPositions(ratios, compact);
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
}
