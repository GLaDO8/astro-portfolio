import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { localCatalog, photosDir } from "../../src/dev/garage/catalog.mjs";
import { whatsappLink } from "../../src/features/garage/lib";
import { verifyPassword } from "../../src/features/garage/server/auth";
import { handleRequest } from "../../src/features/garage/server/index";
import { hashPassword } from "../../src/features/garage/server/password.mjs";
import * as production from "../../src/features/garage/server/production";
import type { GarageEnv } from "../../src/features/garage/server/types";
import { ALL } from "../../src/pages/api/garage/[...path]";

const directory = mkdtempSync(join(tmpdir(), "garage-test-"));
const catalog = localCatalog(directory);
const env: GarageEnv = {
	notifyRequest: vi.fn(),
	...catalog,
	clientIp: () => "test-visitor",
	passwordHash:
		"pbkdf2-sha256$100000$00000000000000000000000000000000$a2d56e39986e3d969527cf4166c513dda713312870b4338d5be6d16b014d9b1d",
};
const origin = "https://garage.example";
const productId = "11111111-1111-4111-8111-111111111111";
const secondId = "22222222-2222-4222-8222-222222222222";
const product = {
	id: productId,
	title: "Coffee dripper",
	description: "Used, good condition",
	brand: "Hario",
	originalUrl: "https://example.com/dripper",
	pricePaise: 120050,
	imageKey: null,
	status: "available",
};
const requestData = () => ({
	id: crypto.randomUUID(),
	name: "Test Visitor",
	email: "visitor@example.com",
	whatsapp: "",
	bangalore: true,
	city: "",
	productIds: [productId],
});
async function call(
	path: string,
	method = "GET",
	payload?: unknown,
	cookie = "",
	extraHeaders = {},
) {
	return handleRequest(
		new Request(`${origin}${path}`, {
			method,
			headers: {
				Origin: origin,
				...(payload ? { "Content-Type": "application/json" } : {}),
				Cookie: cookie,
				...extraHeaders,
			},
			...(payload ? { body: JSON.stringify(payload) } : {}),
		}),
		env,
	);
}
async function login() {
	const response = await call("/api/garage/login", "POST", {
		password: "synthetic-garage-password",
	});
	expect(response.status).toBe(200);
	return response.headers.get("Set-Cookie")?.split(";")[0] ?? "";
}
afterAll(() => {
	rmSync(directory, { recursive: true, force: true });
});
beforeEach(() => {
	const ip = crypto.randomUUID();
	env.clientIp = () => ip;
	delete env.demo;
	env.notifyRequest = vi.fn();
	catalog.editor.writeProducts([product]);
});

it("generates and verifies the current admin password cost", async () => {
	const hash = hashPassword("synthetic-garage-password");
	expect(hash.startsWith("pbkdf2-sha256$600000$")).toBe(true);
	expect(await verifyPassword("synthetic-garage-password", hash)).toBe(true);
	expect(await verifyPassword("wrong", hash)).toBe(false);
});
describe("catalog and request delivery", () => {
	it("runs the same handlers through Astro’s Garage API endpoint", async () => {
		const runtime = vi.spyOn(production, "productionEnv").mockReturnValue(env);
		vi.stubEnv("DEV", false);
		const route = (request: Request) => ALL({ request } as Parameters<typeof ALL>[0]);
		try {
			const catalog = await route(new Request(`${origin}/api/garage/products`));
			expect(catalog.status).toBe(200);
			expect((await catalog.json()).products[0].pricePaise).toBe(120050);
			const submitted = await route(
				new Request(`${origin}/api/garage/requests`, {
					method: "POST",
					headers: { Origin: origin, "Content-Type": "application/json" },
					body: JSON.stringify(requestData()),
				}),
			);
			expect(submitted.status).toBe(201);
			const unauthenticated = await route(new Request(`${origin}/api/garage/admin/products`));
			expect(unauthenticated.status).toBe(401);
		} finally {
			vi.unstubAllEnvs();
			runtime.mockRestore();
		}
	});
	it("uses the same delivery key for retries and skips invalid submissions", async () => {
		const fetchEmail = vi.fn().mockResolvedValue(new Response("{}"));
		vi.stubGlobal("fetch", fetchEmail);
		vi.stubEnv("VERCEL_ENV", "production");
		vi.stubEnv("RESEND_API_KEY", "test");
		vi.stubEnv("GARAGE_NOTIFY_EMAIL", "owner@example.com");
		env.notifyRequest = production.productionEnv().notifyRequest;
		try {
			const input = { ...requestData(), notes: "Pickup tomorrow", whatsapp: "9876543210" };
			const path = "/api/garage/requests";
			expect((await call(path, "POST", { ...input, productIds: [secondId] })).status).toBe(409);
			expect((await call(path, "POST", input)).status).toBe(201);
			expect((await call(path, "POST", input)).status).toBe(201);
			expect(fetchEmail).toHaveBeenCalledTimes(2);
			expect(fetchEmail.mock.calls[1][1].headers).toEqual(fetchEmail.mock.calls[0][1].headers);
			const [url, options] = fetchEmail.mock.calls[0];
			expect(url).toBe("https://api.resend.com/emails");
			expect(options.headers["Idempotency-Key"]).toBe(`garage-request/${input.id}`);
			const email = JSON.parse(options.body);
			expect(email.to).toEqual(["owner@example.com"]);
			expect(email.reply_to).toBe(input.email);
			for (const detail of [
				input.name,
				"Bangalore",
				"Coffee dripper",
				"₹1,200.50",
				"https://wa.me/919876543210",
				input.notes,
			])
				expect(email.text).toContain(detail);
		} finally {
			delete env.notifyRequest;
			vi.unstubAllGlobals();
			vi.unstubAllEnvs();
		}
	});
	it("reports a delivery failure and allows retrying the same box", async () => {
		const send = vi
			.fn()
			.mockRejectedValueOnce(new Error("Delivery failed"))
			.mockResolvedValueOnce(undefined);
		env.notifyRequest = send;
		const input = requestData();
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			expect((await call("/api/garage/requests", "POST", input)).status).toBe(503);
			expect((await call("/api/garage/requests", "POST", input)).status).toBe(201);
			expect(send.mock.calls[0][0].id).toBe(send.mock.calls[1][0].id);
		} finally {
			log.mockRestore();
		}
	});
	it("validates local submissions without sending any email", async () => {
		env.demo = true;
		const input = requestData();
		const response = await call("/api/garage/requests", "POST", input);
		expect(await response.json()).toEqual({ id: input.id, demo: true });
		expect(env.notifyRequest).not.toHaveBeenCalled();
	});
	it("does not silently accept requests without a mailer", async () => {
		delete env.notifyRequest;
		expect((await call("/api/garage/requests", "POST", requestData())).status).toBe(503);
	});
	it("serves the deployed JSON catalog with local photos and no database", async () => {
		const runtime = production.productionEnv();
		const response = await handleRequest(new Request(`${origin}/api/garage/products`), runtime);
		expect(response.status).toBe(200);
		const { products } = await response.json();
		for (const item of products) {
			expect(item.status).toBe("available");
			if (item.imageKey)
				expect(readFileSync(join(photosDir, item.imageKey)).length).toBeGreaterThan(0);
		}
	});
	it("keeps deployed listings read-only, including uploads", async () => {
		const cookie = await login();
		const deployed = { ...env, editor: undefined };
		for (const [method, path] of [
			["POST", "products"],
			["PUT", `products/${productId}`],
			["DELETE", `products/${productId}`],
			["POST", "photos"],
		]) {
			const response = await handleRequest(
				new Request(`${origin}/api/garage/admin/${path}`, {
					method,
					headers: { Origin: origin, Cookie: cookie },
				}),
				deployed,
			);
			expect(response.status).toBe(403);
		}
		expect(catalog.readProducts()).toEqual([product]);
	});
	it("only shows available listings and supports free products", async () => {
		catalog.editor.writeProducts([
			{ ...product, pricePaise: 0 },
			{ ...product, id: secondId, status: "unavailable" },
		]);
		expect((await (await call("/api/garage/products")).json()).products).toHaveLength(1);
		expect((await call("/api/garage/requests", "POST", requestData())).status).toBe(201);
		expect(env.notifyRequest).toHaveBeenCalledWith(
			expect.objectContaining({ items: [{ id: productId, title: product.title, pricePaise: 0 }] }),
		);
	});
	it("uses the catalog price and normalized request details", async () => {
		const input = { ...requestData(), pricePaise: 1, city: "Spoof", notes: " Pickup\ntomorrow " };
		expect((await call("/api/garage/requests", "POST", input)).status).toBe(201);
		expect(env.notifyRequest).toHaveBeenCalledWith(
			expect.objectContaining({
				city: "Bangalore",
				notes: "Pickup\ntomorrow",
				items: [{ id: productId, title: product.title, pricePaise: 120050 }],
			}),
		);
	});
	it("rejects the whole box if any item is unavailable", async () => {
		expect(
			(
				await call("/api/garage/requests", "POST", {
					...requestData(),
					productIds: [productId, secondId],
				})
			).status,
		).toBe(409);
		expect(env.notifyRequest).not.toHaveBeenCalled();
	});
	it("requires a contact method, city outside Bangalore, and unique items", async () => {
		for (const patch of [
			{ email: "" },
			{ email: "bad" },
			{ bangalore: false, city: "" },
			{ bangalore: "true" },
			{ whatsapp: "12" },
			{ notes: "a".repeat(1001) },
			{ productIds: [productId, productId] },
			{ company: "spam" },
		])
			expect(
				(await call("/api/garage/requests", "POST", { ...requestData(), ...patch })).status,
			).toBe(400);
		expect(
			(
				await call("/api/garage/requests", "POST", {
					...requestData(),
					email: "",
					whatsapp: "+91 98765 43210",
					bangalore: false,
					city: "Mumbai",
				})
			).status,
		).toBe(201);
		expect(env.notifyRequest).toHaveBeenCalledWith(expect.objectContaining({ city: "Mumbai" }));
	});
	it("accepts a local WhatsApp number as the only contact and formats it for email", async () => {
		const body = { ...requestData(), email: "", whatsapp: "98765 43210" };
		expect((await call("/api/garage/requests", "POST", body)).status).toBe(201);
		expect(env.notifyRequest).toHaveBeenCalledWith(
			expect.objectContaining({ whatsapp: "9876543210" }),
		);
		expect(whatsappLink("+919876543210")).toBe("https://wa.me/919876543210");
		expect(whatsappLink("+6591234567")).toBe("https://wa.me/6591234567");
	});
	it("limits submissions and keeps buyer details private", async () => {
		for (let i = 0; i < 6; i++)
			expect((await call("/api/garage/requests", "POST", requestData())).status).toBe(201);
		expect((await call("/api/garage/requests", "POST", requestData())).status).toBe(429);
		expect((await call("/api/garage/requests")).status).toBe(404);
	});
});
describe("owner access and listings", () => {
	it("preserves whitespace in passwords", async () => {
		const response = await handleRequest(
			new Request(`${origin}/api/garage/login`, {
				method: "POST",
				headers: { Origin: origin, "Content-Type": "application/json" },
				body: JSON.stringify({ password: "  synthetic-garage-password  " }),
			}),
			{
				...env,
				passwordHash:
					"pbkdf2-sha256$100000$00000000000000000000000000000000$2db78a8013aceaa4f06302fe307982f0a4353d53bb84fafdcf330f643e028eac",
			},
		);
		expect(response.status).toBe(200);
	});
	it("rejects cross-origin writes and unauthenticated admin access", async () => {
		expect(
			(
				await call("/api/garage/login", "POST", { password: "synthetic-garage-password" }, "", {
					Origin: "https://other.example",
				})
			).status,
		).toBe(403);
		for (const path of ["/api/garage/admin/products", "/api/garage/admin/photos"])
			expect((await call(path, "POST", {})).status).toBe(401);
	});
	it("uses secure sessions and revokes expired, rotated, and signed-out sessions", async () => {
		const response = await call("/api/garage/login", "POST", {
			password: "synthetic-garage-password",
		});
		const header = response.headers.get("Set-Cookie") ?? "";
		expect(header).toContain("HttpOnly; SameSite=Strict");
		expect(header).toContain("Secure");
		const cookie = header.split(";")[0];
		expect((await call("/api/garage/admin/products", "GET", undefined, cookie)).status).toBe(200);
		expect(
			(
				await handleRequest(
					new Request(`${origin}/api/garage/admin/products`, { headers: { Cookie: cookie } }),
					{ ...env, passwordHash: "rotated" },
				)
			).status,
		).toBe(401);
		vi.useFakeTimers();
		vi.advanceTimersByTime(43200001);
		expect((await call("/api/garage/admin/products", "GET", undefined, cookie)).status).toBe(401);
		vi.useRealTimers();
		const fresh = await login();
		await call("/api/garage/logout", "POST", undefined, fresh);
		expect((await call("/api/garage/admin/products", "GET", undefined, fresh)).status).toBe(401);
	});
	it("rejects wrong passwords, limits login attempts, and fails closed without a secret", async () => {
		for (let i = 0; i < 5; i++)
			expect((await call("/api/garage/login", "POST", { password: "wrong" })).status).toBe(401);
		expect(
			(await call("/api/garage/login", "POST", { password: "synthetic-garage-password" })).status,
		).toBe(429);
		expect(
			(
				await handleRequest(
					new Request(`${origin}/api/garage/login`, {
						method: "POST",
						headers: { Origin: origin },
					}),
					{ ...env, passwordHash: undefined },
				)
			).status,
		).toBe(503);
	});
	it("deletes only as an authenticated admin and rejects future requests for the item", async () => {
		const path = `/api/garage/admin/products/${productId}`;
		const cookie = await login();
		expect((await call(path, "DELETE")).status).toBe(401);
		expect(
			(await call(path, "DELETE", undefined, cookie, { Origin: "https://other.example" })).status,
		).toBe(403);
		expect((await call("/api/garage/requests", "POST", requestData())).status).toBe(201);
		expect((await call(path, "DELETE", undefined, cookie)).status).toBe(200);
		expect((await call(path, "DELETE", undefined, cookie)).status).toBe(404);
		expect(
			(await (await call("/api/garage/admin/products", "GET", undefined, cookie)).json()).products,
		).toHaveLength(0);
		expect((await (await call("/api/garage/products")).json()).products).toHaveLength(0);
		expect((await call("/api/garage/requests", "POST", requestData())).status).toBe(409);
		expect(env.notifyRequest).toHaveBeenCalledOnce();
	});
	it("creates, hides and republishes listings", async () => {
		const cookie = await login();
		const input = {
			title: "Another dripper",
			description: "Unused",
			brand: "Hario",
			originalUrl: "https://example.com/new",
			pricePaise: 0,
			imageKey: null,
			status: "available",
		};
		const created = await call("/api/garage/admin/products", "POST", input, cookie);
		expect(created.status).toBe(201);
		const { id } = await created.json();
		const catalog = await (await call("/api/garage/products")).json();
		expect(catalog.products).toContainEqual(expect.objectContaining({ id, title: input.title }));
		expect(catalog.products[0]).not.toHaveProperty("category");
		expect(
			(
				await call(
					`/api/garage/admin/products/${id}`,
					"PUT",
					{ ...input, status: "unavailable" },
					cookie,
				)
			).status,
		).toBe(200);
		expect(localCatalog(directory).readProducts()[0]).toMatchObject({ id, status: "unavailable" });
		expect((await (await call("/api/garage/products")).json()).products).toHaveLength(1);
		expect((await call(`/api/garage/admin/products/${id}`, "PUT", input, cookie)).status).toBe(200);
		expect((await (await call("/api/garage/products")).json()).products).toHaveLength(2);
		for (const patch of [
			{ originalUrl: "javascript:alert(1)" },
			{ pricePaise: -1 },
			{ pricePaise: 1.5 },
			{ imageKey: "https://example.com/image.svg" },
			{ status: "public" },
			{ status: "reserved" },
		])
			expect(
				(await call("/api/garage/admin/products", "POST", { ...input, ...patch }, cookie)).status,
			).toBe(400);
	});
	it("accepts raster uploads while rejecting SVGs and uploads over Vercel’s safe limit", async () => {
		const cookie = await login();
		const upload = (bytes: Uint8Array) =>
			handleRequest(
				new Request(`${origin}/api/garage/admin/photos`, {
					method: "POST",
					headers: { Origin: origin, Cookie: cookie },
					body: Buffer.from(bytes),
				}),
				env,
			);
		expect((await upload(new TextEncoder().encode("<svg></svg>"))).status).toBe(400);
		expect((await upload(new Uint8Array(4 * 1024 * 1024 + 1))).status).toBe(413);
		expect((await upload(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]))).status).toBe(400);
		const png = await sharp({ create: { width: 32, height: 24, channels: 3, background: "white" } })
			.withMetadata()
			.png()
			.toBuffer();
		const saved = await upload(png);
		expect(saved.status).toBe(201);
		const { key } = await saved.json();
		const photo = await call(`/api/garage/images/${key}`);
		expect(photo.status).toBe(200);
		expect(photo.headers.get("Content-Type")).toBe("image/webp");
		const metadata = await sharp(Buffer.from(await photo.arrayBuffer())).metadata();
		expect(metadata.width).toBe(32);
		expect(metadata.exif).toBeUndefined();
		expect((await call(`/api/garage/images/${key}`, "HEAD")).body).toBeNull();
	});
});
