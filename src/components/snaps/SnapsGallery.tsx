import type { ImageMetadata } from "astro";
import { cn } from "cn";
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
		<div className="@container relative mx-auto max-w-[96rem] md:pt-10">
			<section
				data-snaps-grid
				className="group peer relative grid grid-cols-2 items-start gap-6 p-6 data-stack:block data-stack:h-dvh data-stack:touch-pinch-zoom data-stack:overflow-clip data-stack:select-none data-stack:[--print-edge:6px]"
				aria-label="Photo roll"
			>
				{snaps.map(({ src, image, srcSet, caption, date, year }) => (
					<figure
						key={src}
						data-snap={src}
						style={{ aspectRatio: `${image.width} / ${image.height}` }}
						className={cn(
							"relative rounded-xs bg-white shadow-[0_0_2px_#a7a7a740,0_2px_6px_2px_#7a7a7a40]",
							"md:motion-safe:transition-transform md:motion-safe:duration-300 md:motion-safe:hover:scale-105",
							"group-data-stack:inset-0 group-data-stack:m-auto group-data-stack:h-fit group-data-stack:[&>img]:h-auto",
							"group-data-stack:after:absolute group-data-stack:after:inset-0 group-data-stack:after:rounded-[inherit]",
							"data-tucking:scale-[calc(0.88+0.12*var(--tuck,0))] data-tucking:-rotate-1",
							"group-data-stack:first:z-30 group-data-stack:first:cursor-grab group-data-stack:first:rotate-[calc(-1deg+6deg*var(--tuck,0))] group-data-stack:first:scale-[calc(1-0.05*var(--tuck,0))] group-data-stack:first:active:cursor-grabbing",
							"group-data-stack:nth-2:z-20 group-data-stack:nth-2:rotate-[calc(5deg-11deg*var(--tuck,0))] group-data-stack:nth-2:scale-[calc(0.95-0.05*var(--tuck,0))] group-data-stack:nth-2:after:bg-white/30 group-data-stack:nth-2:after:opacity-[calc(1-var(--reveal,0))]",
							"group-data-stack:nth-3:z-10 group-data-stack:nth-3:-rotate-6 group-data-stack:nth-3:scale-90 group-data-stack:nth-3:opacity-[calc(1-var(--tuck,0))] group-data-stack:nth-3:after:bg-white/50 group-data-stack:nth-3:after:opacity-[calc(1-0.4*var(--reveal,0))]",
							"group-data-stack:nth-[n+4]:not-data-tucking:hidden",
						)}
					>
						<img
							className="size-full object-cover"
							srcSet={srcSet}
							sizes="(width < 48rem) min(82vw, 28rem), min(44vw, 42rem)"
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
			<button
				type="button"
				data-next-snap
				className="sr-only hidden peer-data-stack:block focus-visible:not-sr-only focus-visible:absolute focus-visible:inset-x-0 focus-visible:bottom-8 focus-visible:mx-auto"
			>
				Next photo
			</button>
		</div>
	);
}
