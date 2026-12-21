import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localGarageDir } from "./local-env.mjs";

// This test submits synthetic requests and creates a listing. Never run it remotely.
const base = new URL(process.argv[2] ?? "http://localhost:4321");
assert.ok(
	["localhost", "127.0.0.1"].includes(base.hostname),
	"Browser checks only support local previews.",
);
const session = "garage";
function browser(args, input) {
	const result = spawnSync("agent-browser", ["--session", session, ...args], {
		encoding: "utf8",
		input,
	});
	assert.equal(result.status, 0, result.stdout + result.stderr);
	return result.stdout;
}
const evaluate = (code) => browser(["eval", "--stdin"], code);
const wait = (condition) => browser(["wait", "--fn", condition]);
const open = (path) => browser(["open", new URL(path, base).href]);
const fill = (name, value) =>
	browser(["fill", `input[name="${name}"],textarea[name="${name}"]`, value]);
const click = (selector) => browser(["click", selector]);
const stamp = Date.now();
try {
	browser(["set", "viewport", "390", "844"]);
	open(`/garage?qa=${stamp}`);
	wait("document.querySelectorAll('main article').length === 5");
	evaluate(`(() => {
		if (document.documentElement.scrollWidth > innerWidth) throw Error('Mobile page overflows');
		localStorage.removeItem('garage.box.v1');
		return 'Mobile layout passed';
	})()`);
	open(`/garage?qa=${stamp + 1}`);
	wait("document.querySelectorAll('main article').length === 5");
	evaluate(
		"document.querySelector('a[aria-label=\"View A trusty claw hammer\"]').closest('article').querySelector('button').click()",
	);
	evaluate(
		"document.querySelector('a[aria-label=\"View V60 coffee dripper\"]').closest('article').querySelector('button').click()",
	);
	wait("document.querySelector('[data-garage-front] text').textContent === '2'");
	open(`/garage?qa=${stamp + 2}`);
	wait(
		"document.querySelector('[data-garage-front] text')?.textContent === '2' && document.querySelectorAll('main article').length === 5",
	);
	const garageHistoryLength = evaluate("history.length");
	click('a[aria-label="View V60 coffee dripper"]');
	wait("Boolean(document.querySelector('dialog[open] a[target=_blank]'))");
	assert.equal(evaluate("history.length"), garageHistoryLength, "Opening an item added history");
	evaluate(
		"(() => { if(!document.querySelector('dialog').contains(document.activeElement)) throw Error('Dialog did not receive focus'); return 'Dialog focus passed'; })()",
	);
	browser(["press", "Escape"]);
	wait("!document.querySelector('dialog')");
	assert.equal(evaluate("history.length"), garageHistoryLength, "Closing an item added history");
	click("[data-garage-logo] a");
	wait("Boolean(document.querySelector('input[name=name]'))");
	assert.equal(evaluate("history.length"), garageHistoryLength, "Opening the box added history");
	evaluate(`(() => {
		const dialog = document.querySelector("dialog[open]");
		const rect = dialog.getBoundingClientRect();
		if (rect.width !== innerWidth || Math.abs(rect.bottom - innerHeight) > 1)
			throw Error("Mobile box is not a bottom sheet");
		if ([...dialog.querySelectorAll("li")].some(item => getComputedStyle(item).borderBottomWidth !== "0px"))
			throw Error("Box items have dividers");
	})()`);
	browser(["set", "viewport", "1111", "1031"]);
	evaluate(`(() => {
		const rect = document.querySelector("dialog[open]").getBoundingClientRect();
		if (rect.left <= 0 || Math.abs(rect.left + rect.right - innerWidth) > 1 ||
			Math.abs(rect.top + rect.bottom - innerHeight) > 1)
			throw Error("Desktop box is not centered");
	})()`);
	browser(["set", "viewport", "390", "844"]);
	click("button[type=submit]");
	evaluate(
		"(() => { if(document.activeElement.name!=='name') throw Error('Missing name is not focused'); return 'Required name passed'; })()",
	);
	fill("name", "Local browser check");
	click("button[type=submit]");
	evaluate(
		"(() => { if(!document.querySelector('[name=whatsapp]').validationMessage) throw Error('Missing contact accepted'); return 'Required contact passed'; })()",
	);
	fill("email", "garage-browser-check@example.com");
	fill("notes", "Saturday pickup works for me.");
	click("input[name=bangalore]");
	wait("Boolean(document.querySelector('[name=city]'))");
	fill("city", "Mumbai");
	browser(["screenshot", "/tmp/garage-box.png"]);
	click("button[type=submit]");
	wait("Boolean(document.querySelector('dialog [role=status]'))");
	evaluate(
		"(() => { if(document.querySelector('[data-garage-front] text').textContent!=='0') throw Error('Sent box not cleared'); return 'Box request sent'; })()",
	);
	open(`/garage/admin?qa=${stamp}`);
	wait("Boolean(document.querySelector('[name=password]'))");
	const password = readFileSync(path.join(localGarageDir, ".local-admin-password"), "utf8").trim();
	evaluate(
		`(() => { const input=document.querySelector('[name=password]'); input.value=${JSON.stringify(password)}; input.form.requestSubmit(); return 'Signing in'; })()`,
	);
	wait("Boolean(document.querySelector('main a[href$=\"edit=new\"]'))");
	click('main a[href$="edit=new"]');
	wait("Boolean(document.querySelector('[name=title]'))");
	fill("title", "Local browser test listing");
	fill(
		"description",
		"Synthetic listing used to verify photo uploads, free listings, and category visibility.",
	);
	fill("category", "Browser test category");
	fill("brand", "Test brand");
	fill("originalUrl", "https://example.com/product");
	click("input[name=free]");
	browser(["select", "[name=status]", "available"]);
	browser([
		"upload",
		"[name=photo]",
		fileURLToPath(new URL("../../../src/assets/widgets/hammer.webp", import.meta.url)),
	]);
	click("button[type=submit]");
	wait("Boolean(document.querySelector('main a[href$=\"edit=new\"]'))");
	open(`/garage?qa=${stamp + 3}`);
	wait("document.querySelectorAll('main article').length === 6");
	evaluate(
		"(() => { const p=[...document.querySelectorAll('main article')].find(p=>p.textContent.includes('Local browser test listing')); if(!p.querySelector('img') || !p.textContent.includes('Free')) throw Error('Photo or free price missing'); return 'Listing published'; })()",
	);
	evaluate(
		"[...document.querySelectorAll('main article')].find(p=>p.textContent.includes('Local browser test listing')).querySelector('a').click()",
	);
	wait(
		"document.querySelector('dialog[open]')?.textContent.includes('Local browser test listing') && !document.querySelector('dialog[open]').textContent.includes('Browser test category')",
	);
	wait("document.querySelector('dialog img')?.naturalWidth > 0");
	browser(["press", "Escape"]);
	wait("!document.querySelector('dialog')");
	evaluate(
		"location.href='/garage/admin?edit='+new URL([...document.querySelectorAll('main article')].find(p=>p.textContent.includes('Local browser test listing')).querySelector('a').href).searchParams.get('item')",
	);
	wait("Boolean(document.querySelector('[name=status]'))");
	browser(["select", "[name=status]", "reserved"]);
	click("button[type=submit]");
	wait("Boolean(document.querySelector('main a[href$=\"edit=new\"]'))");
	open(`/garage?qa=${stamp + 4}`);
	wait("document.querySelectorAll('main article').length === 5");
	evaluate(
		"(() => { if (document.querySelector('main').textContent.includes('Local browser test listing')) throw Error('Reserved item is still visible'); return 'Reserved listing hidden'; })()",
	);
	open("/garage/admin?view=requests");
	wait("Boolean(document.querySelector('main article:has(select)'))");
	evaluate(
		"(() => { const card=[...document.querySelectorAll('main article:has(select)')].find(e=>e.textContent.includes('Local browser check')); if(!card || !card.textContent.includes('Mumbai') || !card.textContent.includes('Saturday pickup works for me.') || card.querySelectorAll('li').length!==2 || !card.textContent.includes('₹900')) throw Error('Inbox request does not match the box'); return 'Request inbox passed'; })()",
	);
	browser(["screenshot", "/tmp/garage-admin.png"]);
	browser(["select", "main article:has(select) select", "contacted"]);
	wait("document.querySelector('main article header span')?.textContent === 'contacted'");
	evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Sign out').click()");
	wait("Boolean(document.querySelector('[name=password]'))");
	evaluate(
		"(async () => { if((await fetch('/api/garage/admin/requests')).status!==401) throw Error('Private inbox accessible after logout'); return 'Sign out passed'; })()",
	);
	browser(["set", "viewport", "1440", "1000"]);
	open(`/garage?qa=${stamp + 5}`);
	wait("document.querySelectorAll('main article').length === 5");
	browser(["screenshot", "/tmp/garage-desktop.png"]);
	console.log(
		"Browser checks passed: mobile layout, product details, saved box, native dialog focus, form validation, alternate city, requests, login, photo upload, free listing, availability, private inbox, and logout.",
	);
} catch (error) {
	console.error(browser(["snapshot", "-i"]));
	console.error(
		evaluate(
			"JSON.stringify([...document.querySelectorAll('input,textarea,select')].filter(e=>!e.validity.valid).map(e=>({name:e.name,message:e.validationMessage})))",
		),
	);
	browser(["screenshot", "/tmp/garage-browser-failure.png"]);
	throw error;
} finally {
	browser(["close"]);
}
