import type { APIRoute } from "astro";
import { handleRequest } from "../../../features/garage/server/index";
import { productionEnv } from "../../../features/garage/server/production";

export const prerender = false;

export const ALL: APIRoute = async ({ request }) => {
	try {
		const env = import.meta.env.DEV
			? await (await import("../../../dev/garage/local-env.mjs")).localGarageEnv()
			: productionEnv();
		return await handleRequest(request, env);
	} catch (error) {
		console.error("Garage could not initialize.", error instanceof Error ? error.message : "");
		return Response.json(
			{ error: "The garage is not ready yet. Please try again later." },
			{ status: 503, headers: { "Cache-Control": "no-store" } },
		);
	}
};
