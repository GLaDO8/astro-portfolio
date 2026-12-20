import { useEffect, useRef, useState } from "react";
import type { SongData } from "@/lib/widgetConfig";

interface Player {
	bind(event: string, listener: (data: { currentPosition: number }) => void): void;
	unbind(event: string): void;
	getDuration(callback: (duration: number) => void): void;
	seekTo(ms: number): void;
	play(): void;
	pause(): void;
}

interface WidgetApi {
	(frame: HTMLIFrameElement): Player;
	Events: Record<"READY" | "PLAY" | "PAUSE" | "PLAY_PROGRESS" | "FINISH" | "ERROR", string>;
}

declare global {
	interface Window {
		SC?: { Widget: WidgetApi };
	}
}

let scriptReady: Promise<WidgetApi> | undefined;

function loadWidgetApi() {
	if (window.SC?.Widget) return Promise.resolve(window.SC.Widget);
	scriptReady ??= new Promise<WidgetApi>((resolve, reject) => {
		const script = document.createElement("script");
		script.src = "https://w.soundcloud.com/player/api.js";
		const fail = () => {
			scriptReady = undefined;
			reject(new Error("SoundCloud player failed to load"));
		};
		script.onload = () => (window.SC?.Widget ? resolve(window.SC.Widget) : fail());
		script.onerror = fail;
		document.head.append(script);
	});
	return scriptReady;
}

export function bindPreview(
	player: Player,
	events: WidgetApi["Events"],
	startMs: number,
	onPlaying: (playing: boolean) => void,
	onError: () => void,
) {
	let restart = true;
	const finish = () => {
		restart = true;
		onPlaying(false);
	};
	player.bind(events.PLAY, () => onPlaying(true));
	player.bind(events.PAUSE, () => onPlaying(false));
	player.bind(events.FINISH, finish);
	player.bind(events.ERROR, onError);
	player.bind(events.PLAY_PROGRESS, ({ currentPosition }) => {
		if (!restart && currentPosition >= startMs + 30_000) {
			player.pause();
			finish();
		}
	});
	return {
		play() {
			if (restart) player.seekTo(startMs);
			restart = false;
			player.play();
		},
		pause: () => player.pause(),
	};
}

export function useSoundCloudPreview(
	clip: SongData["soundCloud"],
	onPlaying: (playing: boolean) => void,
	onError: (error: boolean) => void,
) {
	const frameRef = useRef<HTMLIFrameElement>(null);
	const [controls, setControls] = useState<ReturnType<typeof bindPreview>>();
	const { trackId, startMs } = clip ?? {};
	const [requested, setRequested] = useState(false);
	const [pending, setPending] = useState(false);
	const prepare = () => {
		if (trackId) setRequested(true);
	};
	const start = () => {
		if (!trackId) return;
		if (controls) {
			controls.play();
			return;
		}
		setPending(true);
		prepare();
	};

	useEffect(() => {
		const frame = frameRef.current;
		if (!requested || !frame || !trackId || startMs === undefined) return;

		let disposed = false;
		let disconnect: (() => void) | undefined;
		const fail = () => {
			if (disposed) return;
			onPlaying(false);
			setPending(false);
			setRequested(false);
			onError(true);
		};
		const timeout = window.setTimeout(fail, 15_000);
		loadWidgetApi()
			.then((Widget) => {
				if (disposed) return;
				// Load the iframe after the API so it cannot miss the ready event.
				const resource = `https://api.soundcloud.com/tracks/${trackId}`;
				frame.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(resource)}`;
				const player = Widget(frame);
				const events = Widget.Events;
				player.bind(events.READY, () => {
					if (disposed) return;
					player.getDuration((duration) => {
						if (disposed) return;
						window.clearTimeout(timeout);
						if (duration <= startMs) return fail();
						onError(false);
						setControls(bindPreview(player, events, startMs, onPlaying, fail));
					});
				});
				disconnect = () => {
					if (!frame.contentWindow) return;
					player.pause();
					for (const event of Object.values(events)) player.unbind(event);
				};
			})
			.catch(fail);

		return () => {
			disposed = true;
			window.clearTimeout(timeout);
			disconnect?.();
			setControls(undefined);
		};
	}, [requested, trackId, startMs, onPlaying, onError]);
	useEffect(() => {
		if (!pending || !controls) return;
		setPending(false);
		controls.play();
	}, [pending, controls]);

	return { frameRef, controls, prepare, start, pending };
}
