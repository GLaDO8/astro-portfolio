import { randomBytes } from "node:crypto";
import { copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { hashPassword } from "../../features/garage/server/password.mjs";
import { photosDir, productsFile } from "./catalog.mjs";
import { localGarageDir } from "./local-env.mjs";

mkdirSync(localGarageDir, { recursive: true, mode: 0o700 });
const secrets = path.join(localGarageDir, ".env.local");
if (!existsSync(secrets)) {
	const password = randomBytes(24).toString("base64url");
	writeFileSync(secrets, `ADMIN_PASSWORD_HASH='${hashPassword(password)}'\n`, { mode: 0o600 });
	writeFileSync(path.join(localGarageDir, ".local-admin-password"), `${password}\n`, {
		mode: 0o600,
	});
	console.log(
		`Created local credentials. Password file: ${path.join(localGarageDir, ".local-admin-password")}`,
	);
}
if (process.env.GARAGE_LOCAL_DIR) {
	const file = path.join(localGarageDir, "products.json");
	if (!existsSync(file)) {
		if (process.argv.includes("--seed")) {
			copyFileSync(productsFile, file);
			cpSync(photosDir, path.join(localGarageDir, "photos"), { recursive: true });
		} else writeFileSync(file, "[]\n");
	}
}
