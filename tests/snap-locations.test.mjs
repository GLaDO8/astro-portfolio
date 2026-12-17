import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import exiftool from "exiftool-vendored.pl";
import sharp from "sharp";
import { writeLocations } from "../src/dev/snaps/write-locations.mjs";
import { readLocation } from "../src/lib/snap-location.mjs";

test("the editor writes names without recompressing the image and keeps a backup", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "snap-test-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const backups = join(dir, "backups");
	const file = "photo.webp";
	const path = join(dir, file);
	await copyFile("src/assets/snaps/DSCF4449.webp", path);
	const original = await readFile(path);
	const location = { city: "Zürich & Lucerne", country: "Switzerland" };
	await writeLocations([{ file, ...location }], dir, backups);
	assert.deepEqual(await readLocation(path), location);
	const comment = execFileSync("perl", [exiftool, "-s3", "-EXIF:UserComment", path], {
		encoding: "utf8",
	});
	assert.equal(comment.trim(), "Zürich & Lucerne, Switzerland");
	const [batch] = await readdir(backups);
	assert.ok(original.equals(await readFile(join(backups, batch, file))));
	assert.ok((await sharp(original).raw().toBuffer()).equals(await sharp(path).raw().toBuffer()));
	await writeLocations([{ file, city: "", country: "" }], dir, backups);
	assert.deepEqual(await readLocation(path), { city: "", country: "" });
	await assert.rejects(
		writeLocations([{ file: "../photo.webp", ...location }], dir, backups),
		/Unknown/,
	);
});
