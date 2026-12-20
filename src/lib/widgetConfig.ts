import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "smol-toml";
import { generateVinylSvg, layoutVinylAlbum } from "./vinylRecord.mjs";

export interface SongData {
	artist: string;
	title: string;
	album: string;
	albumArt: string;
	previewUrl: string;
	soundCloud?: { trackId: string; startMs: number };
	trackUrl: string;
	vinylSrc?: string;
	message: string;
	label: string;
}

export interface PhotoFrameData {
	src: string;
	alt?: string;
}

interface WidgetToml {
	song: {
		url?: string;
		timestamp?: string | number;
		query?: string;
		message: string;
		label: string;
	};
	photoframe: PhotoFrameData;
}

/** Extract ID and country code from an Apple Music URL */
function parseAppleMusicUrl(url: string): {
	id: string;
	country: string;
	isTrack: boolean;
} | null {
	try {
		const parsed = new URL(url);
		const segments = parsed.pathname.split("/").filter(Boolean);
		// ?i=1065096755 — track ID param on album URLs
		const trackParam = parsed.searchParams.get("i");
		// Country code is first path segment (e.g. /in/album/...)
		const country =
			segments[0] && /^[a-z]{2}$/i.test(segments[0]) ? segments[0].toLowerCase() : "us";
		if (trackParam) return { id: trackParam, country, isTrack: true };
		// /album/name/ID or /song/name/ID — last path segment
		const last = segments[segments.length - 1];
		if (last && /^\d+$/.test(last)) {
			const isTrack = segments.includes("song");
			return { id: last, country, isTrack };
		}
	} catch {}
	return null;
}

interface iTunesResult {
	trackId?: number;
	collectionId?: number;
	artistName: string;
	trackName?: string;
	collectionName: string;
	artworkUrl100: string;
	previewUrl?: string;
	trackViewUrl?: string;
	collectionViewUrl?: string;
}

async function fetchFromiTunes(config: WidgetToml["song"]): Promise<iTunesResult> {
	let apiUrl: string;

	if (config.url) {
		const parsed = parseAppleMusicUrl(config.url);
		if (parsed) {
			apiUrl = `https://itunes.apple.com/lookup?id=${parsed.id}&country=${parsed.country}`;
		} else {
			throw new Error(`Could not parse Apple Music URL: ${config.url}`);
		}
	} else if (config.query) {
		apiUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(config.query)}&media=music&entity=musicTrack&limit=1`;
	} else {
		throw new Error("widget.toml must have either url or query");
	}

	const res = await fetch(apiUrl, { signal: AbortSignal.timeout(15_000) });
	if (!res.ok) throw new Error(`iTunes returned HTTP ${res.status}`);
	const data = await res.json();
	const result = data.results?.[0];
	if (!result) throw new Error(`No iTunes results`);
	return result;
}

/** Called by Astro at build time; album failures must not disable song playback. */
async function getVinylSrc(
	result: iTunesResult,
	config: WidgetToml["song"],
): Promise<string | undefined> {
	try {
		if (!result.trackId || !result.collectionId) return undefined;
		const country = config.url ? (parseAppleMusicUrl(config.url)?.country ?? "us") : "us";
		const response = await fetch(
			`https://itunes.apple.com/lookup?id=${result.collectionId}&country=${country}&entity=song&limit=200`,
			{ signal: AbortSignal.timeout(15_000) },
		);
		if (!response.ok) throw new Error(`iTunes album lookup returned HTTP ${response.status}`);
		const data: {
			results?: Array<{
				wrapperType?: string;
				kind?: string;
				collectionId?: number;
				trackCount?: number;
				trackId?: number;
				discNumber?: number;
				trackNumber?: number;
				trackTimeMillis?: number;
			}>;
		} = await response.json();
		const collection = data.results?.find(
			(item) => item.wrapperType === "collection" && item.collectionId === result.collectionId,
		);
		const tracks = data.results?.filter(
			(item) => item.kind === "song" && item.collectionId === result.collectionId,
		);
		if (!collection || !tracks?.length || tracks.length !== collection.trackCount) {
			throw new Error("Incomplete album track list");
		}
		const layout = layoutVinylAlbum(
			tracks.map((track) => ({
				id: track.trackId,
				discNumber: track.discNumber,
				trackNumber: track.trackNumber,
				durationMs: track.trackTimeMillis,
			})),
			result.trackId,
		);
		const side = layout.sides[layout.selectedSide];
		const svg = generateVinylSvg(side.tracks, {
			title: `${result.collectionName} — vinyl ${side.record}, side ${side.face}`,
		});
		return `data:image/svg+xml,${encodeURIComponent(svg)}`;
	} catch (error) {
		console.warn("[music] Vinyl generation failed, using static record:", error);
		return undefined;
	}
}

function readWidgetToml(): WidgetToml {
	const tomlPath = join(process.cwd(), "widget.toml");
	const tomlContent = readFileSync(tomlPath, "utf-8");
	return parse(tomlContent) as unknown as WidgetToml;
}

export function getWidgetConfig(): WidgetToml {
	return readWidgetToml();
}

function soundCloudStartMs(timestamp: string | number = 0) {
	if (typeof timestamp === "number" && Number.isFinite(timestamp) && timestamp >= 0) {
		return Math.round(timestamp * 1000);
	}
	if (typeof timestamp === "string" && /^\d+:(?:[0-5]\d:)?[0-5]\d$/.test(timestamp)) {
		return timestamp.split(":").reduce((seconds, part) => seconds * 60 + Number(part), 0) * 1000;
	}
	throw new Error("Expected a SoundCloud timestamp in seconds or M:SS");
}

async function fetchSoundCloud(trackUrl: string, timestamp?: string | number) {
	const startMs = soundCloudStartMs(timestamp);
	const url = new URL("https://soundcloud.com/oembed");
	url.searchParams.set("format", "json");
	url.searchParams.set("url", trackUrl);
	const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
	if (!response.ok) throw new Error(`SoundCloud returned HTTP ${response.status}`);
	const embed: { title: string; author_name: string; thumbnail_url?: string; html: string } =
		await response.json();
	// Only use the ID from a single-track embed. Never render the returned HTML.
	const src = embed.html.match(/\bsrc="([^"]+)"/)?.[1];
	const resource = src && new URL(src.replaceAll("&amp;", "&")).searchParams.get("url");
	const trackId = resource?.match(/^https?:\/\/api\.soundcloud\.com\/tracks\/(\d+)$/)?.[1];
	if (!trackId) throw new Error("Expected a public SoundCloud track");
	const artist = embed.author_name;
	const suffix = ` by ${artist}`;
	return {
		artist,
		title: embed.title.endsWith(suffix) ? embed.title.slice(0, -suffix.length) : embed.title,
		album: "",
		albumArt: embed.thumbnail_url ?? "",
		previewUrl: "",
		trackUrl,
		soundCloud: { trackId, startMs },
	};
}

export async function getSongData(song = readWidgetToml().song): Promise<SongData> {
	const { message, label } = song;

	try {
		if (song.url && /^https?:\/\/(?:(?:www|m|on)\.)?soundcloud\.com\//i.test(song.url)) {
			return { ...(await fetchSoundCloud(song.url, song.timestamp)), message, label };
		}
		const result = await fetchFromiTunes(song);
		const vinylSrc = await getVinylSrc(result, song);
		return {
			artist: result.artistName,
			title: result.trackName ?? result.collectionName,
			album: result.collectionName,
			albumArt: result.artworkUrl100.replace("100x100bb", "600x600bb"),
			previewUrl: result.previewUrl ?? "",
			trackUrl: result.trackViewUrl ?? result.collectionViewUrl ?? song.url ?? "",
			vinylSrc,
			message,
			label,
		};
	} catch (err) {
		console.warn("[music] Song lookup failed, using fallback:", err);
		const fallback = song.query ?? song.url ?? "Unknown";
		return {
			artist: fallback,
			title: "",
			album: "",
			albumArt: "",
			previewUrl: "",
			trackUrl: song.url ?? "",
			message,
			label,
		};
	}
}
