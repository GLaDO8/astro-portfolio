import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("MusicWidget SSR emits browser-loadable preview icon URLs", async () => {
	const server = await createServer({
		appType: "custom",
		logLevel: "silent",
		root,
		server: {
			middlewareMode: true,
		},
		resolve: {
			alias: {
				"@": resolve(root, "src"),
			},
		},
	});
	after(() => server.close());

	const { default: MusicWidget } = await server.ssrLoadModule(
		"/src/components/widgets/MusicWidget.tsx",
	);

	const html = renderToStaticMarkup(
		React.createElement(MusicWidget, {
			songData: {
				artist: "Artist",
				title: "Track",
				album: "Album",
				albumArt: "/album.jpg",
				previewUrl: "/preview.m4a",
				trackUrl: "/track",
				vinylSrc: "data:image/svg+xml,%3Csvg%2F%3E",
				message: "",
				label: "",
			},
		}),
	);

	assert.match(html, /aria-label="Play Track preview"/);
	assert.doesNotMatch(html, /src="file:\/\//);
	assert.match(html, /src="data:image\/svg\+xml,%3Csvg%2F%3E"/);
	assert.doesNotMatch(html, /record content\.webp/);
});

test("MusicWidget omits the preview control when no preview is available", async () => {
	const server = await createServer({
		appType: "custom",
		logLevel: "silent",
		root,
		server: {
			middlewareMode: true,
		},
		resolve: {
			alias: {
				"@": resolve(root, "src"),
			},
		},
	});
	after(() => server.close());

	const { default: MusicWidget, getPreviewDisabledReason } = await server.ssrLoadModule(
		"/src/components/widgets/MusicWidget.tsx",
	);

	const html = renderToStaticMarkup(
		React.createElement(MusicWidget, {
			songData: {
				artist: "Artist",
				title: "Track",
				album: "Album",
				albumArt: "/album.jpg",
				previewUrl: "",
				trackUrl: "/track",
				message: "",
				label: "",
			},
		}),
	);

	assert.equal(
		getPreviewDisabledReason({ canPlayPreview: false, hasPlaybackError: false }),
		"missing-preview-url",
	);
	assert.equal(
		getPreviewDisabledReason({ canPlayPreview: true, hasPlaybackError: true }),
		"playback-error",
	);
	assert.doesNotMatch(html, /<button/);
	assert.match(html, /record content\.webp/);
	assert.doesNotMatch(html, /aria-label="Preview unavailable for Track"/);
});

test("MusicWidget gives each vinyl label clipPath a unique id", async () => {
	const server = await createServer({
		appType: "custom",
		logLevel: "silent",
		root,
		server: {
			middlewareMode: true,
		},
		resolve: {
			alias: {
				"@": resolve(root, "src"),
			},
		},
	});
	after(() => server.close());

	const { default: MusicWidget } = await server.ssrLoadModule(
		"/src/components/widgets/MusicWidget.tsx",
	);
	const songData = {
		artist: "Artist",
		title: "Track",
		album: "Album",
		albumArt: "/album.jpg",
		previewUrl: "/preview.m4a",
		trackUrl: "/track",
		message: "",
		label: "",
	};

	const html = renderToStaticMarkup(
		React.createElement(
			React.Fragment,
			null,
			React.createElement(MusicWidget, { songData }),
			React.createElement(MusicWidget, { songData }),
		),
	);

	const clipIds = [...html.matchAll(/<clipPath id="([^"]+)"/g)].map((match) => match[1]);
	const clipReferences = [...html.matchAll(/clip-path="url\(#([^)]+)\)"/g)].map(
		(match) => match[1],
	);

	assert.equal(clipIds.length, 2);
	assert.deepEqual(new Set(clipIds).size, clipIds.length);
	assert.deepEqual(clipReferences, clipIds);
});

test("SoundCloud uses the sleeve and record artwork with a linked, playable preview", async (t) => {
	const server = await createServer({
		appType: "custom",
		logLevel: "silent",
		root,
		server: { middlewareMode: true },
	});
	t.after(() => server.close());
	const { default: MusicWidget } = await server.ssrLoadModule(
		"/src/components/widgets/MusicWidget.tsx",
	);
	const html = renderToStaticMarkup(
		React.createElement(MusicWidget, {
			songData: {
				artist: "dekmantel",
				title: "Mix 502",
				album: "",
				albumArt: "https://i1.sndcdn.com/cover.jpg",
				previewUrl: "",
				trackUrl: "https://on.soundcloud.com/example",
				soundCloud: { trackId: "2247212795", startMs: 1868000 },
			},
		}),
	);
	assert.equal(html.includes("<audio"), false);
	assert.ok(html.includes('aria-label="Play Mix 502 preview"'));
	assert.ok(html.includes('href="https://on.soundcloud.com/example"'));
	assert.ok(!html.includes("SoundCloud ↗"));
	assert.ok(html.includes('aria-label="Listen to dekmantel - Mix 502 on SoundCloud"'));
	assert.ok(html.includes('width="320" height="166"'));
	assert.ok(html.includes('href="https://i1.sndcdn.com/cover.jpg"'));
	assert.ok(html.includes('src="https://i1.sndcdn.com/cover.jpg"'));
});

test("SoundCloud resumes in place, stops after 30 seconds and replays from the timestamp", async (t) => {
	const { bindPreview } = await import("../src/components/widgets/helper/soundCloudPreview.ts");
	const events = {
		PLAY: "play",
		PAUSE: "pause",
		PLAY_PROGRESS: "progress",
		FINISH: "finish",
		ERROR: "error",
	};
	const handlers = new Map();
	const player = {
		bind: (event, listener) => handlers.set(event, listener),
		seekTo: t.mock.fn(),
		play: () => handlers.get("play")(),
		pause: () => handlers.get("pause")(),
	};
	let playing = false;
	const controls = bindPreview(
		player,
		events,
		1868000,
		(value) => {
			playing = value;
		},
		assert.fail,
	);
	controls.play();
	assert.equal(player.seekTo.mock.calls[0].arguments[0], 1868000);
	controls.pause();
	assert.equal(playing, false);
	controls.play();
	assert.equal(player.seekTo.mock.callCount(), 1);
	handlers.get("progress")({ currentPosition: 1897999 });
	assert.equal(playing, true);
	handlers.get("progress")({ currentPosition: 1898000 });
	assert.equal(playing, false);
	controls.play();
	assert.equal(player.seekTo.mock.calls[1].arguments[0], 1868000);
	handlers.get("finish")();
	assert.equal(playing, false);
	controls.play();
	assert.equal(player.seekTo.mock.calls[2].arguments[0], 1868000);
});
