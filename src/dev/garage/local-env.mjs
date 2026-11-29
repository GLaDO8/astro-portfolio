import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

export const localGarageDir = process.env.GARAGE_LOCAL_DIR
	? path.resolve(process.env.GARAGE_LOCAL_DIR)
	: fileURLToPath(new URL("../../../.local-data/garage", import.meta.url));

// The Astro integration and Vite's route runner share one database in the dev process.
const localEnvKey = Symbol.for("shrey.fyi.garage.localEnv");

export function localGarageEnv() {
	globalThis[localEnvKey] ??= openLocalGarage().catch((error) => {
		delete globalThis[localEnvKey];
		throw error;
	});
	return /** @type {ReturnType<typeof openLocalGarage>} */ (globalThis[localEnvKey]);
}

export async function closeLocalGarage() {
	const pending = globalThis[localEnvKey];
	delete globalThis[localEnvKey];
	const env = await pending?.catch(() => undefined);
	await env?.db.close();
}

export async function openLocalGarage() {
	const storage = localGarageDir;
	const config = await readFile(path.join(storage, ".env.local"), "utf8");
	const passwordHash = config.match(/^ADMIN_PASSWORD_HASH='([^']+)'/m)?.[1];
	const photosPath = path.join(storage, "photos");
	await mkdir(photosPath, { recursive: true });
	const database = await PGlite.create(path.join(storage, "postgres"));
	try {
		const schema = new URL("../../features/garage/migrations/0001_garage.sql", import.meta.url);
		await database.exec(await readFile(schema, "utf8"));
	} catch (error) {
		await database.close();
		throw error;
	}
	return {
		db: database,
		passwordHash,
		demo: true,
		clientIp: () => "local-preview",
		photos: {
			async put(key, data) {
				await writeFile(path.join(photosPath, key), data);
			},
			async exists(key) {
				try {
					await readFile(path.join(photosPath, key));
					return true;
				} catch (error) {
					if (error.code === "ENOENT") return false;
					throw error;
				}
			},
			async get(key) {
				try {
					const bytes = await readFile(path.join(photosPath, key));
					const ext = key.split(".").pop();
					return new Response(bytes, {
						headers: {
							"Content-Type": `image/${ext === "jpg" ? "jpeg" : ext}`,
							"Cache-Control": "public, max-age=3600",
						},
					});
				} catch (error) {
					if (error.code === "ENOENT") return null;
					throw error;
				}
			},
		},
	};
}
