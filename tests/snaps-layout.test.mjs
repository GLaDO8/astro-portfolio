import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const documentLayout = readFileSync("src/layouts/Document.astro", "utf8");
const snapsLayout = readFileSync("src/layouts/SnapsLayout.astro", "utf8");
const snapsPage = readFileSync("src/pages/snaps.astro", "utf8");
const snapsGallery = readFileSync("src/components/snaps/SnapsGallery.tsx", "utf8");

test("Document constrains the shared shell by default but allows opt-out layouts", () => {
	assert.match(documentLayout, /constrainShell\s*=\s*true/);
	assert.match(documentLayout, /constrainShell\s*&&\s*"max-w-7xl"/);
});

test("SnapsLayout uses a full-bleed shell for the photo roll", () => {
	assert.match(snapsLayout, /constrainShell=\{false\}/);
	assert.match(snapsLayout, /"px-0 min-h-0 overflow-hidden pb-0"/);
	assert.doesNotMatch(snapsLayout, /sm:px-5/);
});

test("the photo roll opens without navigation or an intro", () => {
	assert.doesNotMatch(documentLayout + snapsLayout, /<Navbar\b|<nav\b/);
	assert.doesNotMatch(snapsPage, /<h1|Poetry written with my cameras/);
	assert.match(snapsPage, /<SnapsGallery/);
});

test("the photo roll uses native vertical scrolling and keeps its two-column fallback", () => {
	assert.doesNotMatch(snapsGallery, /onWheel|addEventListener\("wheel"|overflow-x-scroll/);
	assert.match(snapsGallery, /grid-cols-2/);
});

test("page content stays visible if transition JavaScript fails to load", () => {
	assert.doesNotMatch(
		documentLayout,
		/<script is:inline>\s*document.documentElement.dataset.shellTransitions/,
	);
});

test("the shell starts at its entrance pose without transitioning backward first", () => {
	assert.match(
		documentLayout,
		/\[data-shell-content\]\[data-page-state="entering"\]\s*\{\s*transition:\s*none/,
	);
});
