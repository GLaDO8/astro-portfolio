import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import exiftool from "exiftool-vendored.pl";
import { readLocation } from "../../lib/snap-location.mjs";

const run = promisify(execFile);

function place(value) {
	if (typeof value !== "string" || value.length > 80 || /[\p{Cc}]/u.test(value)) {
		throw new Error("Invalid place name.");
	}
	return value.trim();
}

export async function writeLocations(changes, directory, backups) {
	const files = new Set(
		(await readdir(directory, { withFileTypes: true }))
			.filter((entry) => entry.isFile() && entry.name.endsWith(".webp"))
			.map((entry) => entry.name),
	);
	if (!Array.isArray(changes) || !changes.length || changes.length > files.size) {
		throw new Error("Invalid photo selection.");
	}
	const edits = changes.map(({ file, city, country }) => {
		if (!files.delete(file)) throw new Error("Unknown or duplicate photo.");
		return { file, city: place(city), country: place(country) };
	});

	await mkdir(backups, { recursive: true });
	const backup = await mkdtemp(join(backups, `${Date.now()}-`));
	const staged = join(backup, "staged");
	await mkdir(staged);
	try {
		// Verify the complete batch before replacing any source file.
		for (const { file, city, country } of edits) {
			const original = join(directory, file);
			const output = join(staged, file);
			const comment = [city, country].filter(Boolean).join(", ");
			await copyFile(original, join(backup, file));
			await run("perl", [
				exiftool,
				"-o",
				output,
				`-XMP-photoshop:City=${city}`,
				`-XMP-photoshop:Country=${country}`,
				`-EXIF:UserComment=${comment}`,
				original,
			]);
			const saved = await readLocation(output);
			if (saved.city !== city || saved.country !== country) {
				throw new Error(`Location verification failed for ${file}.`);
			}
		}
		for (const { file } of edits) {
			await rename(join(staged, file), join(directory, file));
		}
	} finally {
		await rm(staged, { recursive: true, force: true });
	}
}
