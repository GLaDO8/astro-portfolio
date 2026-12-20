import {
	type AnimationPlaybackControls,
	animate,
	motion,
	useInView,
	useReducedMotion,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import LocationTape from "./helper/LocationTape";

const widgetVariants = {
	rest: {},
	hover: {},
};

const shuffleInterval = 6000;
const gatherDuration = 300;
const staggerSeconds = 0.06;

type Photo = { id?: string; src: string; location: string };

const polaroids = [
	{
		id: "back",
		rest: { x: 10, y: 35, rotate: 19 },
		hover: { x: 30, y: 0, rotate: 25 },
		tape: "pink",
	},
	{
		id: "left",
		rest: { x: -60, y: 45, rotate: -5 },
		hover: { x: -70, y: 10, rotate: -11 },
		tape: "yellow",
	},
	{
		id: "front",
		rest: { x: 10, y: 110, rotate: 26 },
		hover: { x: 30, y: 80, rotate: 32 },
		tape: "lime",
	},
] as const;

function pickPhotos(gallery: Photo[], current: Photo[], preferred: string[] = []) {
	const pool = gallery.filter((photo) => !current.includes(photo));
	return polaroids.map((_, index) => {
		const match =
			index < preferred.length ? pool.findIndex((photo) => photo.id === preferred[index]) : -1;
		return pool.splice(match >= 0 ? match : Math.floor(Math.random() * pool.length), 1)[0];
	});
}

export default function SnapsWidget({ gallery }: { gallery: Photo[] }) {
	const widget = useRef<HTMLDivElement>(null);
	const visible = useInView(widget);
	const shouldReduceMotion = useReducedMotion();
	const [photos, setPhotos] = useState<Photo[]>([]);
	const shuffle = useRef<AnimationPlaybackControls[]>([]);
	const remaining = useRef(shuffleInterval - gatherDuration);
	const [stacked, setStacked] = useState(false);
	const [next, setNext] = useState<{ photo: Photo; image: HTMLImageElement }[]>([]);
	const [hover, setHover] = useState<"out" | "hover" | "paused">("out");

	useEffect(() => {
		if (!visible) return;
		if (!photos.length) {
			const ids = widget.current?.closest<HTMLElement>("[data-roll-photos]")?.dataset.rollPhotos;
			setPhotos(pickPhotos(gallery, [], ids ? JSON.parse(ids) : []));
			return;
		}
		if (shouldReduceMotion || next.length) return;

		setNext(
			pickPhotos(gallery, photos).map((photo) => {
				const image = new Image();
				image.src = photo.src;
				return { photo, image };
			}),
		);
	}, [gallery, photos, visible, shouldReduceMotion, next]);

	useEffect(() => {
		if (!visible || shouldReduceMotion || hover !== "out" || !next.length) return;

		// Keep the spring controls separate from the regular hover variants so even
		// a partially gathered stack can stop and resume at the same position.
		function movePrints(gather: boolean) {
			const cards = widget.current?.children;
			if (!cards) return;
			const animations = polaroids.map((polaroid, index) =>
				animate(
					cards[index],
					gather
						? { x: -47 + index * 2, y: 67 + index * 2, rotate: 5 + index, scale: 0.63 }
						: { ...polaroid.rest, scale: 0.9 },
					{
						type: "spring",
						visualDuration: gather ? 0.19 : 0.25,
						bounce: gather ? 0.36 : 0.42,
						delay: (gather ? index : polaroids.length - 1 - index) * staggerSeconds,
					},
				),
			);
			shuffle.current = animations;
			if (!gather) {
				Promise.all(animations).then(() => {
					if (shuffle.current === animations) shuffle.current = [];
				});
			}
		}

		const start = performance.now();
		let fired = false;
		const timer = window.setTimeout(() => {
			fired = true;
			if (widget.current?.closest("[data-opening-roll]")) return;
			if (stacked) {
				remaining.current = shuffleInterval - gatherDuration;
				setPhotos(next.map(({ photo }) => photo));
				setNext([]);
				setStacked(false);
				movePrints(false);
			} else if (
				document.hidden ||
				next.some(({ image }) => !image.complete || !image.naturalWidth)
			) {
				remaining.current = shuffleInterval - gatherDuration;
				setNext([]);
			} else {
				remaining.current = gatherDuration;
				movePrints(true);
				setStacked(true);
			}
		}, remaining.current);
		return () => {
			window.clearTimeout(timer);
			if (!fired) remaining.current = Math.max(0, remaining.current - (performance.now() - start));
		};
	}, [visible, shouldReduceMotion, hover, next, stacked]);

	function onHoverChange(over: boolean) {
		for (const animation of shuffle.current) {
			if (over) animation.pause();
			else animation.play();
		}
		setHover(!over ? "out" : shuffle.current.length ? "paused" : "hover");
	}

	return (
		<motion.div
			ref={widget}
			className="relative h-[11.75rem] w-[9.5rem] shrink-0 cursor-pointer -rotate-8"
			initial="rest"
			animate={hover === "hover" && !shouldReduceMotion ? "hover" : "rest"}
			onHoverStart={() => onHoverChange(true)}
			onHoverEnd={() => onHoverChange(false)}
			variants={widgetVariants}
			aria-label="Photo Roll"
		>
			{polaroids.map((polaroid, index) => (
				<motion.div
					key={polaroid.id}
					data-polaroid
					className="widget-polaroid-shadow absolute top-0 right-0 h-[6rem] w-[4.95rem] origin-top-right rounded-[2px] bg-white p-1 scale-110"
					variants={{
						rest: { ...polaroid.rest, scale: 0.9 },
						hover: { ...polaroid.hover, scale: 1 },
					}}
					transition={
						shouldReduceMotion
							? { duration: 0 }
							: {
									type: "spring",
									visualDuration: 0.25,
									bounce: 0.42,
									delay: (polaroids.length - 1 - index) * staggerSeconds,
								}
					}
					aria-hidden={index === 0 ? undefined : true}
				>
					{photos[index]?.location ? (
						<LocationTape tone={polaroid.tape} label={photos[index].location} />
					) : null}
					<div
						data-photo-crop
						className="h-[4.35rem] w-full overflow-hidden rounded-[1px] bg-stone-100"
					>
						{photos[index] ? (
							<img
								data-snap={photos[index].id}
								src={photos[index].src}
								alt=""
								width={240}
								height={240}
								className="h-full w-full rounded-[1px] object-cover"
								draggable={false}
							/>
						) : (
							<img
								src={gallery[index].src}
								alt=""
								loading="lazy"
								className="hidden h-full w-full object-cover [@media(scripting:none)]:block"
							/>
						)}
					</div>
				</motion.div>
			))}
		</motion.div>
	);
}
