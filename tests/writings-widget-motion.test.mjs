import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/components/widgets/WritingsWidget.astro", "utf8");

test("Writings frosts the moving sheets without animating a second copy behind the pocket", () => {
	// SVG use instances can restart the wave and miss hover transitions on the original group.
	assert.doesNotMatch(source, /<use\s+href="#folder-files"[^>]*>/);
	assert.equal(source.match(/href="#markdown-file"/g)?.length, 3);
	assert.match(source, /backdrop-filter:\s*blur\(/);
});
