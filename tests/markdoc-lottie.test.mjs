import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import test from "node:test";
import Markdoc from "@markdoc/markdoc";
import markdocConfig from "../markdoc.config.ts";

const lottieComponentPath = "./src/components/mdoc/Lottie.astro";
const lottieComponent = readFileSync("src/components/mdoc/LottiePlayer.astro", "utf8");

test("lottie tags render through the MDOC Lottie component", () => {
	const tree = Markdoc.transform(
		Markdoc.parse('{% lottie src="/lottie/labelling.json" label="Image-first flow" /%}'),
		markdocConfig,
	);
	const [lottie] = tree.children;

	assert.equal(lottie.name.path, lottieComponentPath);
	assert.deepEqual(
		{ ...lottie.attributes },
		{
			src: "/lottie/labelling.json",
			label: "Image-first flow",
			width: "wide",
			align: "center",
			aspectRatio: "video",
			loop: true,
			autoplay: true,
			controls: true,
		},
	);
});

test("lottie tags can hide controls while looping automatically", () => {
	const tree = Markdoc.transform(
		Markdoc.parse(
			'{% lottie src="/lottie/labelling.json" label="Image-first flow" loop=true autoplay=true controls=false /%}',
		),
		markdocConfig,
	);
	const [lottie] = tree.children;

	assert.equal(lottie.name.path, lottieComponentPath);
	assert.deepEqual(
		{ ...lottie.attributes },
		{
			src: "/lottie/labelling.json",
			label: "Image-first flow",
			width: "wide",
			align: "center",
			aspectRatio: "video",
			loop: true,
			autoplay: true,
			controls: false,
		},
	);
});

test("Lottie component loads JSON by path and cleans up animation instances", () => {
	assert.match(lottieComponent, /import\("\.\/lottieRuntime\.js"\)/);
	assert.match(lottieComponent, /lottie\.loadAnimation\(\{/);
	assert.match(lottieComponent, /path: src/);
	assert.match(readFileSync(lottieComponentPath, "utf8"), /controls && \(/);
	assert.match(lottieComponent, /this\.#animation\?\.destroy\(\)/);
});

test("the expression-free player supports every effect in the published animations", () => {
	const runtime = readFileSync("src/components/mdoc/lottieRuntime.js", "utf8");
	assert.match(runtime, /modules\/svg_light\.js/);
	const effects = new Set();
	for (const file of readdirSync("public/lottie").filter((name) => name.endsWith(".json"))) {
		JSON.parse(readFileSync(`public/lottie/${file}`, "utf8"), (key, value) => {
			if (key === "x" && typeof value === "string") assert.fail(`Expression in ${file}`);
			if (value?.ks && Array.isArray(value.ef)) {
				for (const effect of value.ef) effects.add(effect.ty);
			}
			return value;
		});
	}
	for (const id of effects)
		assert.ok(runtime.includes(`registerEffect(${id},`), `Missing effect ${id}`);
});

test("labelling case study references the tracked lottie asset with matching case", () => {
	const caseStudy = readFileSync("src/content/case-studies/labelling.mdoc", "utf8");
	const lottieSrcMatch = caseStudy.match(/\{% lottie[^%]*src="\/lottie\/([^"]+)"/);

	assert.ok(lottieSrcMatch);
	assert.ok(readdirSync("public/lottie").includes(basename(lottieSrcMatch[1])));
});
