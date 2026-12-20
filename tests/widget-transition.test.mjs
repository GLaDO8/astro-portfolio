import assert from "node:assert/strict";
import test from "node:test";
import { arcOffset } from "../src/components/widgets/helper/widgetTransition.ts";

test("the frame dips below the straight path and follows the same curve home", () => {
	const offset = arcOffset(480, -70, 420, 1280);
	assert.ok(offset.y > 90);
	assert.deepEqual(arcOffset(-480, 70, 420, 1280), offset);
});

test("vertical moves bend inward and the bend stays proportional on phones", () => {
	for (const x of [80, 300]) {
		const offset = arcOffset(20, 600, x, 390);
		assert.equal(Math.sign(offset.x), x < 195 ? 1 : -1);
		assert.ok(Math.hypot(offset.x, offset.y) <= 59);
		assert.deepEqual(arcOffset(-20, -600, x, 390), offset);
	}
});

test("a stationary widget stays put", () => {
	const { x, y } = arcOffset(0, 0, 200, 400);
	assert.equal(Math.hypot(x, y), 0);
});
