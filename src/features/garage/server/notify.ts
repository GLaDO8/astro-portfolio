import { money, whatsappLink } from "../lib.ts";
import type { GarageRequest } from "../types.ts";

export async function notifyRequest(request: GarageRequest) {
	const key = process.env.RESEND_API_KEY;
	const recipient = process.env.GARAGE_NOTIFY_EMAIL;
	if (!key || !recipient) throw new Error("Garage email is not configured.");
	const { id, name, city, items, notes, email, whatsapp } = request;
	const total = money(items.reduce((sum, item) => sum + item.pricePaise, 0));
	const text = [
		`${name} · ${city}`,
		...(email ? [email] : []),
		...(whatsapp ? [`WhatsApp: ${whatsappLink(whatsapp)}`] : []),
		"",
		...items.map((item) => `${item.title} — ${money(item.pricePaise)}`),
		`Total: ${total}`,
		...(notes ? ["", "Notes", notes] : []),
		"",
		`Reference: ${id.slice(0, 8)}`,
	].join("\n");
	const response = await fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${key}`,
			"Content-Type": "application/json",
			"Idempotency-Key": `garage-request/${id}`,
		},
		body: JSON.stringify({
			from: process.env.GARAGE_NOTIFY_FROM || "Garage <onboarding@resend.dev>",
			to: [recipient],
			subject: `Garage request · ${items.length} ${items.length === 1 ? "item" : "items"} · ${total}`,
			text,
			...(email && /^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email) ? { reply_to: email } : {}),
		}),
		signal: AbortSignal.timeout(5000),
	});
	if (!response.ok) throw new Error(`Garage email failed (HTTP ${response.status}).`);
}
