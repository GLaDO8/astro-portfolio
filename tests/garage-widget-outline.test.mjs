import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/components/widgets/GarageWidget.tsx", "utf8");

test("the Garage outline follows the same corners as both moving flaps", () => {
	const backing = source.match(/<g\b[^>]*fill="white"[^>]*>[\s\S]*?<\/g>/)?.[0] ?? "";
	assert.match(backing, /strokeWidth="12"/);
	for (const flap of ["front", "back"]) {
		const points = `points={${flap}.points}`;
		assert.ok(backing.includes(points));
		assert.ok(source.replace(backing, "").includes(points));
	}
});
