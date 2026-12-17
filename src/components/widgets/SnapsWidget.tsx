import {
	type AnimationPlaybackControls,
	animate,
	motion,
	useInView,
	useReducedMotion,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import LocationTape from "./LocationTape";

const widgetVariants = {
	rest: {},
	hover: {},
};

const shuffleInterval = 6000;
const gatherDuration = 440;
const staggerSeconds = 0.06;

type Photo = { src: string; location: string };

const polaroids = [
	{
		id: "back",
		rest: { x: 10, y: 35, rotate: 19 },
		hover: { x: 30, y: 0, rotate: 25 },
		tape: null,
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

function pickPhotos(gallery: Photo[], current: Photo[]) {
	const pool = gallery.filter((photo) => !current.includes(photo));
	return polaroids.map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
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
			setPhotos(pickPhotos(gallery, []));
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
					className="absolute top-0 right-0 h-[6rem] w-[4.95rem] origin-top-right rounded-[2px] bg-white p-1 shadow-[0_4px_12px_rgba(0,0,0,0.2),0_0_4px_rgba(122,122,122,0.2)] scale-110"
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
					{polaroid.tape && photos[index]?.location ? (
						<LocationTape tone={polaroid.tape} label={photos[index].location} />
					) : null}
					<div className="h-[4.35rem] w-full overflow-hidden rounded-[1px] bg-stone-100">
						{photos[index] ? (
							<img
								src={photos[index].src}
								alt=""
								width={240}
								height={240}
								className="h-full w-full rounded-[1px] object-cover"
								draggable={false}
							/>
						) : (
							<noscript>
								<img src={gallery[index].src} alt="" className="h-full w-full object-cover" />
							</noscript>
						)}
					</div>
					{index === 2 ? (
						<p className="absolute -bottom-8 right-2 font-sans text-sm font-semibold">Photo roll</p>
					) : null}
				</motion.div>
			))}
		</motion.div>
	);
}
