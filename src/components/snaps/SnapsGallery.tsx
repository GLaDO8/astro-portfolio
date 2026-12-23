import type { ImageMetadata } from "astro";
import "./photo-roll.css";

export type SnapsGalleryItem = {
	readonly src: string;
	readonly date: string;
	readonly year: number;
	readonly caption: string;
	readonly srcSet?: string;
	readonly image: Pick<ImageMetadata, "src" | "width" | "height">;
};

export default function SnapsGallery({ snaps }: { snaps: readonly SnapsGalleryItem[] }) {
	return (
		<div className="@container mx-auto max-w-[96rem] pt-6 sm:pt-10">
			<section
				data-snaps-grid
				className="relative grid grid-cols-2 items-start gap-6 p-6"
				aria-label="Photo roll"
			>
				{snaps.map(({ src, image, srcSet, caption, date, year }) => (
					<figure
						key={src}
						data-snap={src}
						style={{ aspectRatio: `${image.width} / ${image.height}` }}
						className="relative rounded-xs bg-white shadow-[0_0_2px_#a7a7a740,0_2px_6px_2px_#7a7a7a40] motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:scale-105"
					>
						<img
							className="size-full object-cover"
							srcSet={srcSet}
							sizes="min(44vw, 42rem)"
							src={image.src}
							alt={caption || `Photograph taken on ${date}, ${year}`}
							width={image.width}
							height={image.height}
							loading="lazy"
							draggable={false}
						/>
					</figure>
				))}
			</section>
		</div>
	);
}
