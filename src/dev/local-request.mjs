const loopback = new Set(["::1", "127.0.0.1", "::ffff:127.0.0.1"]);

export function isLocalRequest({ socket, headers, method }) {
	if (!loopback.has(socket.remoteAddress)) return false;
	if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(headers.host ?? "")) return false;
	if (headers.forwarded || headers["x-forwarded-for"] || headers["x-forwarded-host"]) return false;
	if (headers["sec-fetch-site"] && !["same-origin", "none"].includes(headers["sec-fetch-site"]))
		return false;
	const origin = (socket.encrypted ? "https://" : "http://") + headers.host;
	return headers.origin === origin || (headers.origin === undefined && method === "GET");
}
