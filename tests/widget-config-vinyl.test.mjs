import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
	appType: "custom",
	cacheDir: "node_modules/.vite/widget-config-vinyl-tests",
	optimizeDeps: { noDiscovery: true },
	logLevel: "silent",
	server: { middlewareMode: true, watch: null },
});
after(() => server.close());
const { getSongData } = await server.ssrLoadModule("/src/lib/widgetConfig.ts");
const apple = { url: "https://music.apple.com/in/song/selected-song/3" };
const song = {
	trackId: 3,
	collectionId: 42,
	artistName: "Artist",
	trackName: "Selected song",
	collectionName: "Album",
	artworkUrl100: "https://example.com/100x100bb.jpg",
	previewUrl: "https://example.com/preview.m4a",
};
const album = [
	{ wrapperType: "collection", collectionId: 42, trackCount: 4 },
	...[1, 2, 3, 4].map((id) => ({
		kind: "song",
		collectionId: 42,
		trackId: id,
		discNumber: 1,
		trackNumber: id,
		trackTimeMillis: 8 * 60000,
	})),
];

test("build-time album lookup generates only the linked song's side", async (t) => {
	const requests = [];
	t.mock.method(globalThis, "fetch", async (url) => {
		requests.push(String(url));
		return Response.json({ results: requests.length === 1 ? [song] : album });
	});
	const data = await getSongData(apple);
	assert.equal(requests.length, 2);
	assert.match(requests[1], /id=42&country=in&entity=song/);
	const svg = decodeURIComponent(data.vinylSrc.split(",").slice(1).join(","));
	assert.match(svg, /vinyl 1, side B/);
	assert.deepEqual(
		[...svg.matchAll(/data-track-id="(\d+)"/g)].map((match) => Number(match[1])),
		[3, 4],
	);
	assert.equal(data.previewUrl, song.previewUrl);
});

test("incomplete or failed album lookup preserves artwork and audio with static fallback", async (t) => {
	t.mock.method(console, "warn", () => {});
	for (const response of [
		Response.json({ results: album.slice(0, 3) }),
		new Response("Unavailable", { status: 503 }),
	]) {
		let calls = 0;
		const mock = t.mock.method(globalThis, "fetch", async () =>
			++calls === 1 ? Response.json({ results: [song] }) : response,
		);
		const data = await getSongData(apple);
		assert.equal(data.vinylSrc, undefined);
		assert.equal(data.title, song.trackName);
		assert.equal(data.previewUrl, song.previewUrl);
		assert.equal(data.albumArt, "https://example.com/600x600bb.jpg");
		mock.mock.restore();
	}
});

const soundCloudUrl = "https://soundcloud.com/forss/flickermood";
const embed = {
	title: "Flickermood by Forss",
	author_name: "Forss",
	thumbnail_url: "https://i1.sndcdn.com/cover.jpg",
	html: '<iframe width="100%" src="https://w.soundcloud.com/player/?visual=true&url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F293&show_artwork=true"></iframe>',
};

test("SoundCloud resolves cover art and a timestamp without an Apple lookup", async (t) => {
	const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(embed));
	const data = await getSongData({ url: soundCloudUrl, timestamp: "1:05" });
	assert.equal(fetch.mock.callCount(), 1);
	const request = new URL(fetch.mock.calls[0].arguments[0]);
	assert.equal(request.origin + request.pathname, "https://soundcloud.com/oembed");
	assert.equal(request.searchParams.get("url"), soundCloudUrl);
	assert.equal(data.artist, "Forss");
	assert.equal(data.title, "Flickermood");
	assert.equal(data.albumArt, embed.thumbnail_url);
	assert.equal(data.trackUrl, soundCloudUrl);
	assert.deepEqual(data.soundCloud, { trackId: "293", startMs: 65000 });
	assert.equal(data.previewUrl, "");
});

test("SoundCloud accepts seconds and defaults to the beginning without artwork", async (t) => {
	t.mock.method(globalThis, "fetch", async () =>
		Response.json({ ...embed, thumbnail_url: undefined }),
	);
	const data = await getSongData({ url: soundCloudUrl });
	assert.equal(data.soundCloud.startMs, 0);
	assert.equal(data.albumArt, "");
	const timed = await getSongData({ url: "https://on.soundcloud.com/song", timestamp: 90 });
	assert.equal(timed.soundCloud.startMs, 90000);
});

test("bad timestamps, playlists and failed lookups cannot play a wrong clip", async (t) => {
	t.mock.method(console, "warn", () => {});
	for (const [timestamp, response] of [
		["1:60", Response.json(embed)],
		[-5, Response.json(embed)],
		[0, Response.json({ ...embed, html: embed.html.replace("tracks", "playlists") })],
		[0, new Response(null, { status: 404 })],
	]) {
		const fetch = t.mock.method(globalThis, "fetch", async () => response);
		const data = await getSongData({ url: soundCloudUrl, timestamp });
		assert.equal(data.soundCloud, undefined);
		assert.equal(data.previewUrl, "");
		assert.equal(data.trackUrl, soundCloudUrl);
		fetch.mock.restore();
	}
});
