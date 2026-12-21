import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localCatalog } from "./catalog.mjs";

export const localGarageDir = process.env.GARAGE_LOCAL_DIR
	? path.resolve(process.env.GARAGE_LOCAL_DIR)
	: fileURLToPath(new URL("../../../.local-data/garage", import.meta.url));

export async function localGarageEnv() {
	const config = await readFile(path.join(localGarageDir, ".env.local"), "utf8").catch((error) => {
		if (error.code === "ENOENT") return "";
		throw error;
	});
	return {
		...localCatalog(),
		passwordHash: config.match(/^ADMIN_PASSWORD_HASH='([^']+)'/m)?.[1],
		demo: true,
		clientIp: () => "local-preview",
	};
}
