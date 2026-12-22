import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/components/widgets/WritingsWidget.astro", "utf8");

test("Writings frosts the moving sheets without animating a second copy behind the pocket", () => {
	// SVG use instances can restart the wave and miss hover transitions on the original group.
	assert.doesNotMatch(source, /<use\s+href="#folder-files"[^>]*>/);
	assert.match(
		source,
		/\["middle", "left", "right"\]\.map\(\(position\) => \([\s\S]*?class:list=\{\["file", position\]\}[^>]*>\s*<use href="#markdown-file"/,
	);
	assert.equal(source.match(/href="#markdown-file"/g)?.length, 1);
});

test("the front flap and its frost follow the same opening angle", () => {
	const css = readFileSync("src/styles/global.css", "utf8");
	assert.match(css, /@property --folder-hover\s*{[^}]*syntax: "<angle>"/);
	assert.match(css, /@property --folder-flex\s*{[^}]*syntax: "<angle>"/);
	assert.match(source, /--folder-opening: max\(var\(--folder-hover\), var\(--folder-flex\)\)/);
	assert.match(source, /rotateX\(calc\(-1 \* var\(--folder-opening\)\)\)/);
	assert.match(source, /sin\(var\(--folder-opening\)\)/);
	assert.match(source, /--folder-hover: 34deg/);
	assert.match(source, /@keyframes flex-front\s*{[^}]*--folder-flex: \d+deg/);
	assert.match(source, /mask-intersect/);
	assert.match(source, /url\(#folder-pocket\)/);
});
