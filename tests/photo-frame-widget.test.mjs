import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/components/widgets/PhotoFrameWidget.tsx", "utf8");

test("the reflection is clipped with the photo inside the shared white frame", () => {
	assert.match(
		source,
		/widget-frame[^>]*>\s*<div className="relative size-full widget-art">\s*<img[^>]*>\s*<div\s+aria-hidden="true"\s+className="pointer-events-none absolute inset-0/s,
	);
});
