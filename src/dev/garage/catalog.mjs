import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
export const productsFile = path.join(root, "src/features/garage/products.json");
export const photosDir = path.join(root, "public/garage/photos");

// Browser checks use a separate copy so their edits never reach the real catalog.
export function localCatalog(directory = process.env.GARAGE_LOCAL_DIR) {
	const file = directory ? path.join(directory, "products.json") : productsFile;
	const photos = directory ? path.join(directory, "photos") : photosDir;
	return {
		readProducts: () => JSON.parse(readFileSync(file, "utf8")),
		editor: {
			writeProducts(products) {
				// Replace the whole file so readers never see a partial JSON document.
				const temp = `${file}.tmp`;
				writeFileSync(temp, `${JSON.stringify(products, null, "\t")}\n`);
				renameSync(temp, file);
			},
			async putPhoto(key, bytes) {
				await mkdir(photos, { recursive: true });
				await writeFile(path.join(photos, key), bytes);
			},
			hasPhoto: (key) => existsSync(path.join(photos, key)),
			async getPhoto(key) {
				if (!existsSync(path.join(photos, key))) return null;
				return new Response(await readFile(path.join(photos, key)), {
					headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600" },
				});
			},
		},
	};
}
