import { ipAddress } from "@vercel/functions";
import products from "../products.json";
import { notifyRequest } from "./notify.ts";
import type { GarageEnv } from "./types.ts";

export function productionEnv(): GarageEnv {
	return {
		clientIp: (request) => ipAddress(request) ?? "unknown",
		readProducts: () => products,
		notifyRequest: process.env.VERCEL_ENV === "production" ? notifyRequest : undefined,
	};
}
