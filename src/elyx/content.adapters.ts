import type { ComponentProps } from "react";
import artwork from "../../public/vinyl-album-art.svg?url";
import aeropressStand from "../assets/sidequests/aeropress-stand.glb?url";
import snapOne from "../assets/snaps/DSCF0573.webp?url";
import snapTwo from "../assets/snaps/DSCF0696.webp?url";
import snapThree from "../assets/snaps/DSCF1555.webp?url";
import type { MixtapeData } from "../components/mixtapes/Mixtape";
import type { CADModel } from "../components/sidequests/CADRender";
import type { SnapsGalleryItem } from "../components/snaps/SnapsGallery";
import type SnapsWidget from "../components/widgets/SnapsWidget";
import type { Photo } from "../features/garage/components/ui";
import type { GithubData } from "../lib/github";
import type { SongData } from "../lib/widgetConfig";

export function song({
	cover = "vinyl-label",
}: { cover?: "vinyl-label" | "photograph" } = {}): SongData {
	return {
		artist: "The Night Windows",
		title: "After Hours",
		album: "After Hours",
		albumArt: cover === "photograph" ? snapOne : artwork,
		previewUrl: "",
		trackUrl: "",
		message: "On repeat lately",
		label: "Now playing",
	};
}

export function mixtape({
	cover = "vinyl-label",
}: { cover?: "vinyl-label" | "photograph" } = {}): MixtapeData {
	return {
		title: "Late-night drives",
		artworkSrc: cover === "photograph" ? snapOne : artwork,
	};
}

export function github({
	scenario = "active",
}: { scenario?: "active" | "quiet" } = {}): GithubData {
	return {
		contributions: Array.from({ length: 40 }, (_, i) => {
			const level = scenario === "active" ? (i * 7 + Math.floor(i / 3)) % 5 : 0;
			return {
				count: level * 2,
				level,
				date: new Date(Date.UTC(2025, 10, 23 + i)).toISOString().slice(0, 10),
			};
		}),
		privateRepos: scenario === "active"
			? [{ name: "sketchbook", totalCommits: 24, pushedAt: "2025-12-29T12:00:00Z" }]
			: [],
	};
}

const samplePhotos = [snapOne, snapTwo, snapThree];

export function photoRoll(): ComponentProps<typeof SnapsWidget>["gallery"] {
	return samplePhotos.map((src) => ({ src, location: "" }));
}

export function snap(
	{ order = "original" }: { order?: "original" | "reversed" } = {},
	index = 0,
): SnapsGalleryItem {
	const slot = index % samplePhotos.length;
	const src = samplePhotos[order === "reversed" ? samplePhotos.length - 1 - slot : slot];
	return {
		src: `${src}#${index}`,
		caption: "From the photo roll",
		date: "December 29",
		year: 2025,
		span: 1,
		image: { src, width: 1200, height: 800 },
	};
}

export function cadModel(): CADModel {
	return { id: "aeropress-stand", src: aeropressStand, alt: "AeroPress stand" };
}

export function garagePhoto(): ComponentProps<typeof Photo>["product"] {
	return { title: "Desk lamp", imageKey: null };
}
