import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { build } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const outDir = new URL("../src/elyx/dist/", import.meta.url);
const result = await build({
	root,
	configFile: false,
	publicDir: false,
	plugins: [tailwindcss()],
	build: {
		write: false,
		cssCodeSplit: false,
		cssMinify: false,
		rolldownOptions: {
			input: fileURLToPath(new URL("../src/styles/global.css", import.meta.url)),
		},
	},
});
const [bundle] = Array.isArray(result) ? result : [result];
const stylesheet = bundle.output.find(
	(file) => file.type === "asset" && file.fileName.endsWith(".css"),
);
if (!stylesheet) throw new Error("Vite did not emit an Elyx stylesheet.");
await mkdir(outDir, { recursive: true });
await writeFile(new URL("preview.css", outDir), stylesheet.source);
