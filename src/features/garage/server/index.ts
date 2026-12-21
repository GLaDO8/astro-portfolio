import sharp from "sharp";
import { sessionCookie, sha256, verifyPassword } from "./auth.ts";
import type { GarageEnv } from "./types.ts";
import { HttpError, parseProducts, productInput, requestInput } from "./validation.ts";

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
	Response.json(data, {
		status,
		headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
	});
async function limitedBody(request: Request, limit: number) {
	if (Number(request.headers.get("Content-Length")) > limit)
		throw new HttpError(413, "This upload is too large. Choose a photo under 4 MB.");
	const reader = request.body?.getReader();
	if (!reader) return new Uint8Array();
	const chunks: Uint8Array[] = [];
	let size = 0;
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > limit) {
			await reader.cancel();
			throw new HttpError(413, "This upload is too large. Choose a photo under 4 MB.");
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.length;
	}
	return bytes;
}
async function body(request: Request) {
	if (!request.headers.get("Content-Type")?.startsWith("application/json"))
		throw new HttpError(415, "Send this form as JSON.");
	const bytes = await limitedBody(request, 24000);
	try {
		const data = JSON.parse(new TextDecoder().decode(bytes));
		if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
		return data as Record<string, unknown>;
	} catch {
		throw new HttpError(400, "Check the form and try again.");
	}
}
// Local editor sessions and per-instance throttling expire with the server process.
const sessions = new Map<string, number>();
const attempts = new Map<string, { count: number; expires: number }>();
async function rateLimit(
	request: Request,
	env: GarageEnv,
	scope: string,
	max: number,
	seconds: number,
) {
	const now = Date.now();
	const key = await sha256(`${scope}:${env.clientIp(request)}`);
	for (const [id, entry] of attempts) if (entry.expires <= now) attempts.delete(id);
	const entry = attempts.get(key) ?? { count: 0, expires: now + seconds * 1000 };
	entry.count++;
	attempts.set(key, entry);
	if (entry.count > max)
		throw new HttpError(
			429,
			`Too many attempts. Try again in ${Math.ceil((entry.expires - now) / 60000)} minutes.`,
		);
}
async function session(request: Request, env: GarageEnv) {
	const token = request.headers
		.get("Cookie")
		?.match(/(?:^|;\s*)garage_session=([a-f0-9-]{72})(?:;|$)/)?.[1];
	if (!token || !env.passwordHash) return null;
	const hash = await sha256(`${env.passwordHash}:${token}`);
	return (sessions.get(hash) ?? 0) > Date.now() ? hash : null;
}
async function handle(request: Request, env: GarageEnv): Promise<Response> {
	const url = new URL(request.url);
	const path = url.pathname.replace(/\/$/, "");
	if (!["GET", "HEAD"].includes(request.method) && request.headers.get("Origin") !== url.origin)
		throw new HttpError(403, "Open this website directly and try again.");
	if (path === "/api/garage/products" && request.method === "GET")
		return json({
			products: parseProducts(env.readProducts()).filter((p) => p.status === "available"),
			demo: Boolean(env.demo),
		});
	if (path === "/api/garage/session" && request.method === "GET")
		return json({ authenticated: Boolean(await session(request, env)) });
	if (path === "/api/garage/login" && request.method === "POST") {
		if (!env.passwordHash) throw new HttpError(503, "Admin login is not configured yet.");
		if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname))
			throw new HttpError(403, "Use the HTTPS address to sign in.");
		await rateLimit(request, env, "login", 5, 900);
		const { password } = await body(request);
		if (typeof password !== "string" || !password.length || password.length > 256)
			throw new HttpError(400, "Enter your password (up to 256 characters).");
		if (!(await verifyPassword(password, env.passwordHash)))
			throw new HttpError(401, "That password didn’t match. Try again.");
		const token = crypto.randomUUID() + crypto.randomUUID();
		const hash = await sha256(`${env.passwordHash}:${token}`);
		for (const [id, expires] of sessions) if (expires <= Date.now()) sessions.delete(id);
		sessions.set(hash, Date.now() + 43200000);
		return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token, url) });
	}
	if (path === "/api/garage/logout" && request.method === "POST") {
		const hash = await session(request, env);
		if (hash) sessions.delete(hash);
		return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", url, 0) });
	}
	if (path === "/api/garage/requests" && request.method === "POST") {
		const input = requestInput(await body(request));
		await rateLimit(request, env, "requests", 6, 3600);
		const items = parseProducts(env.readProducts())
			.filter((p) => p.status === "available" && input.productIds.includes(p.id))
			.map(({ id, title, pricePaise }) => ({ id, title, pricePaise }));
		if (items.length !== input.productIds.length)
			throw new HttpError(
				409,
				"Something in your box is no longer available. Refresh the page, review your box, and try again.",
			);
		if (env.demo) return json({ id: input.id, demo: true });
		if (!env.notifyRequest) throw new HttpError(503, "Requests are unavailable on this preview.");
		try {
			await env.notifyRequest({ ...input, items });
		} catch {
			console.error("Garage email delivery failed for request", input.id);
			throw new HttpError(
				503,
				"Couldn’t send your request. Your box is still here. Please try again.",
			);
		}
		return json({ ok: true, id: input.id }, 201);
	}
	if (path.startsWith("/api/garage/admin/")) {
		if (!(await session(request, env)))
			throw new HttpError(401, "Your session has ended. Sign in again.");
		if (path === "/api/garage/admin/products" && request.method === "GET") {
			return json({ products: parseProducts(env.readProducts()) });
		}
		const productMatch = path.match(/^\/api\/garage\/admin\/products\/([a-f0-9-]{36})$/);
		if (
			(path === "/api/garage/admin/products" && request.method === "POST") ||
			(productMatch && ["PUT", "DELETE"].includes(request.method))
		) {
			if (!env.editor) throw new HttpError(403, "Edit listings in your local checkout.");
			const product = request.method === "DELETE" ? null : productInput(await body(request));
			if (product?.imageKey && !env.editor.hasPhoto(product.imageKey))
				throw new HttpError(400, "This photo is missing. Upload it again.");
			const id = productMatch?.[1] ?? crypto.randomUUID();
			const products = parseProducts(env.readProducts());
			const index = products.findIndex((p) => p.id === id);
			if (productMatch && index === -1) throw new HttpError(404, "This listing no longer exists.");
			if (!product) products.splice(index, 1);
			else if (productMatch) products[index] = { id, ...product };
			else products.unshift({ id, ...product });
			env.editor.writeProducts(products);
			return json({ id }, productMatch ? 200 : 201);
		}
		if (path === "/api/garage/admin/photos" && request.method === "POST") {
			if (!env.editor) throw new HttpError(403, "Edit listings in your local checkout.");
			const bytes = await limitedBody(request, 4 * 1024 * 1024);
			let photo: Buffer;
			try {
				const image = sharp(bytes, { limitInputPixels: 50_000_000, failOn: "warning" });
				const { format, pages } = await image.metadata();
				if (!["jpeg", "png", "webp"].includes(format) || (pages ?? 1) > 1)
					throw new Error("Unsupported photo");
				// Public storage only receives a resized, orientation-corrected copy without metadata.
				photo = await image
					.rotate()
					.resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
					.webp({ quality: 88 })
					.toBuffer();
			} catch {
				throw new HttpError(
					400,
					"Choose a valid JPG, PNG, or WebP photo under 4 MB and 50 megapixels.",
				);
			}
			const key = `${crypto.randomUUID()}.webp`;
			await env.editor.putPhoto(key, photo);
			return json({ key }, 201);
		}
	}
	const imageMatch = path.match(/^\/api\/garage\/images\/([a-f0-9-]{36}\.(?:jpg|png|webp))$/);
	if (env.editor && imageMatch && ["GET", "HEAD"].includes(request.method)) {
		const response = await env.editor.getPhoto(imageMatch[1]);
		if (!response) throw new HttpError(404, "Photo not found.");
		return request.method === "HEAD"
			? new Response(null, { status: response.status, headers: response.headers })
			: response;
	}
	throw new HttpError(404, "This page could not be found.");
}
export async function handleRequest(request: Request, env: GarageEnv) {
	try {
		return await handle(request, env);
	} catch (error) {
		if (error instanceof HttpError) return json({ error: error.message }, error.status);
		console.error("Garage request failed.");
		return json({ error: "Something went wrong. Please try again in a moment." }, 500);
	}
}
