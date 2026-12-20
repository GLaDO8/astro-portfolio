import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const output = "dist/client";
const digest = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const privateImages = new Set();
for (const directory of [
	"src/assets/reachouts",
	"src/assets/case-studies/create-flow",
	"src/assets/snaps",
]) {
	if (!existsSync(directory)) continue;
	for (const file of readdirSync(directory, { withFileTypes: true })) {
		if (file.isFile() && !file.name.startsWith("."))
			privateImages.add(digest(join(directory, file.name)));
	}
}
for (const file of readdirSync(output, { recursive: true, withFileTypes: true })) {
	if (!file.isFile()) continue;
	const path = join(file.parentPath, file.name);
	if (/^(?:model-viewer|three[.-]|lottie).*\.js$/i.test(file.name)) {
		assert(statSync(path).size <= 500_000, `Oversized animation chunk: ${path}`);
		assert.doesNotMatch(readFileSync(path, "utf8"), /\beval\s*\(/, `Unexpected eval in ${path}`);
	}
	if (/\.(webp|jpe?g|png)$/i.test(path))
		assert(!privateImages.has(digest(path)), `Unexpected original in ${path}`);
	if (!path.endsWith(".html")) continue;
	const html = readFileSync(path, "utf8");
	const url = html.match(/property="og:image" content="([^"]+)"/)?.[1];
	assert(
		url && existsSync(join(output, decodeURIComponent(new URL(url).pathname))),
		`Missing social image for ${path}`,
	);
}
console.log("Published images and animation chunks checked.");
