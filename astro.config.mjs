import { readFileSync, writeFileSync } from "node:fs";
import markdoc from "@astrojs/markdoc";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import vercel from "@astrojs/vercel";
import { glideSourceStamping } from "@srivarsank/glide/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import { healthDataPlugin, healthDevIntegration } from "./src/dev/health/healthDevIntegration.mjs";
import { isLocalRequest } from "./src/dev/local-request.mjs";

const sidequestsPageUrl = new URL("./src/pages/sidequests.astro", import.meta.url);

const maxEditorBytes = 16 * 1024;
const updateSidequestItemClass = (source, item) => {
	if (
		!/^[a-z0-9-]{1,64}$/.test(item?.id) ||
		typeof item?.id !== "string" ||
		![item.topRem, item.leftRem].every((value) => Number.isFinite(value) && Math.abs(value) <= 1000)
	) {
		throw new Error("Invalid position.");
	}
	const sectionPattern = new RegExp(
		`<section\\b(?=[^>]*\\bdata-sidequest-item="${item.id}")[^>]*>`,
	);
	const section = source.match(sectionPattern)?.[0];
	if (!section || !/\bclass="[^"]*"/.test(section)) throw new Error("Unknown sidequest.");
	const updated = section.replace(/\bclass="([^"]*)"/, (_, classes) => {
		const rest = classes.split(/\s+/).filter((token) => !/^(?:[a-z]+:)?(?:top|left)-/.test(token));
		return `class="${rest.join(" ")} top-[${item.topRem}rem] left-[${item.leftRem}rem]"`;
	});
	return source.replace(section, () => updated);
};

const sidequestsPositionerPlugin = () => ({
	name: "sidequests-positioner-dev-server",
	apply: "serve",
	configureServer(server) {
		server.middlewares.use("/__dev/sidequests-positioner", async (request, response, next) => {
			if (request.method !== "POST") {
				next();
				return;
			}

			try {
				if (!isLocalRequest(request)) {
					response.statusCode = 403;
					response.end();
					return;
				}
				if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
					response.statusCode = 415;
					response.end();
					return;
				}
				if (Number(request.headers["content-length"]) > maxEditorBytes) {
					response.statusCode = 413;
					response.end();
					return;
				}
				let size = 0;
				const chunks = [];
				for await (const chunk of request.iterator({ destroyOnReturn: false })) {
					size += chunk.length;
					if (size > maxEditorBytes) {
						response.statusCode = 413;
						response.end();
						return;
					}
					chunks.push(chunk);
				}
				const payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));

				if (!Array.isArray(payload?.items) || !payload.items.length || payload.items.length > 32) {
					throw new Error("Expected an items array.");
				}

				let source = readFileSync(sidequestsPageUrl, "utf8");

				for (const item of payload.items) {
					source = updateSidequestItemClass(source, item);
				}

				writeFileSync(sidequestsPageUrl, source);

				response.statusCode = 200;
				response.setHeader("Content-Type", "application/json");
				response.end(JSON.stringify({ ok: true }));
			} catch (error) {
				response.statusCode = 400;
				response.setHeader("Content-Type", "application/json");
				response.end(
					JSON.stringify({
						ok: false,
						error: error instanceof Error ? error.message : "Unknown error.",
					}),
				);
			}
		});
	},
});

export default defineConfig({
	site: "https://shrey.fyi",
	experimental: { collectionMetadata: true },
	integrations: [
		react(),
		markdoc(),
		sitemap(),
		healthDevIntegration(),
		{
			name: "local-editors",
			hooks: {
				"astro:config:setup": ({ command, injectRoute }) => {
					if (command === "dev") {
						injectRoute({
							pattern: "/garage/admin",
							entrypoint: new URL("./src/dev/pages/garage-admin.astro", import.meta.url),
						});
						injectRoute({
							pattern: "/dev/snap-locations",
							entrypoint: new URL("./src/dev/pages/snap-locations.astro", import.meta.url),
						});
					}
				},
			},
		},
	],
	adapter: vercel(),
	fonts: [
		{
			provider: fontProviders.local(),
			name: "Commissioner",
			cssVariable: "--font-commissioner",
			fallbacks: ["sans-serif"],
			options: {
				variants: [
					{
						src: ["./src/assets/fonts/Commissioner-Variable.woff2"],
						weight: "100 900",
						style: "normal",
						stretch: "75% 125%",
						display: "swap",
					},
				],
			},
		},
		{
			provider: fontProviders.local(),
			name: "Recursive",
			cssVariable: "--font-recursive",
			fallbacks: ["ui-monospace", "monospace"],
			options: {
				variants: [
					{
						src: ["./src/assets/fonts/Recursive-Variable.woff2"],
						weight: "300 1000",
						style: "normal",
						display: "swap",
					},
				],
			},
		},
	],
	prefetch: {
		prefetchAll: true,
	},
	vite: {
		build: {
			rolldownOptions: {
				output: {
					codeSplitting: {
						// Keep the viewer lazy and cache Three's core and WebGL renderer separately.
						groups: [
							{ name: "three-core", test: /\/three\/build\/three\.core\.js$/ },
							{ name: "three-webgl", test: /\/three\/build\/three\.module\.js$/ },
						],
					},
				},
			},
		},
		server: {
			watch: {
				ignored: ["**/.env"],
			},
		},
		optimizeDeps: {
			include: ["@google/model-viewer"],
		},
		plugins: [
			tailwindcss(),
			sidequestsPositionerPlugin(),
			healthDataPlugin(),
			{ ...glideSourceStamping(), apply: "serve" },
		],
	},
	output: "static",
});
