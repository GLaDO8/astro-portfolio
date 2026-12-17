import { cn } from "cn";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

const widgetVariants = {
	rest: {},
	stack: {},
	hover: {},
};

const shuffleInterval = 6000;
const gatherDuration = 440;
const staggerSeconds = 0.06;
const showTape = false;
const baseTapeClassName = "pointer-events-none absolute z-10 select-none";
const secondPolaroidTapeClassName = "-bottom-5 left-0 rotate-16 scale-110";
const thirdPolaroidTapeClassName = "-bottom-2 right-1 -rotate-12 scale-110";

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
		tape: {
			src: "/tape-2.svg",
			className: secondPolaroidTapeClassName,
		},
	},
	{
		id: "front",
		rest: { x: 10, y: 110, rotate: 26 },
		hover: { x: 30, y: 80, rotate: 32 },
		tape: {
			src: "/tape.svg",
			className: thirdPolaroidTapeClassName,
		},
	},
];

function pickPhotos(gallery: string[], current: string[]) {
	const pool = gallery.filter((src) => !current.includes(src));
	return polaroids.map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
}

export default function SnapsWidget({ gallery }: { gallery: string[] }) {
	const widget = useRef<HTMLDivElement>(null);
	const visible = useInView(widget);
	const shouldReduceMotion = useReducedMotion();
	const [photos, setPhotos] = useState<string[]>([]);
	const [stacked, setStacked] = useState(false);
	const [hovered, setHovered] = useState(false);

	useEffect(() => {
		if (!visible) return;
		if (!photos.length) {
			setPhotos(pickPhotos(gallery, []));
			return;
		}
		if (shouldReduceMotion) return;

		// Keep the current prints in place if a thumbnail is slow or fails to load.
		function prepare() {
			return pickPhotos(gallery, photos).map((src) => {
				const image = new Image();
				image.src = src;
				return { src, image };
			});
		}

		let next = prepare();
		let release: number;
		const gather = window.setInterval(() => {
			if (document.hidden || next.some(({ image }) => !image.complete)) return;
			if (next.some(({ image }) => !image.naturalWidth)) {
				next = prepare();
				return;
			}

			setStacked(true);
			release = window.setTimeout(() => {
				setPhotos(next.map(({ src }) => src));
				setStacked(false);
			}, gatherDuration);
		}, shuffleInterval - gatherDuration);

		return () => {
			window.clearInterval(gather);
			window.clearTimeout(release);
			setStacked(false);
		};
	}, [gallery, photos, visible, shouldReduceMotion]);

	return (
		<motion.div
			ref={widget}
			className="relative h-[11.75rem] w-[9.5rem] shrink-0 cursor-pointer -rotate-8"
			initial="rest"
			animate={stacked ? "stack" : hovered && !shouldReduceMotion ? "hover" : "rest"}
			onHoverStart={() => setHovered(true)}
			onHoverEnd={() => setHovered(false)}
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
						stack: {
							x: -47 + index * 2,
							y: 67 + index * 2,
							rotate: 5 + index,
							scale: 0.63,
							transition: {
								type: "spring",
								visualDuration: 0.19,
								bounce: 0.36,
								delay: index * staggerSeconds,
							},
						},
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
					{showTape && polaroid.tape ? (
						<img
							src={polaroid.tape.src}
							alt=""
							aria-hidden="true"
							className={cn(baseTapeClassName, polaroid.tape.className)}
							draggable={false}
						/>
					) : null}
					<div className="h-[4.35rem] w-full overflow-hidden rounded-[1px] bg-stone-100">
						{photos[index] ? (
							<img
								src={photos[index]}
								alt=""
								width={240}
								height={240}
								className="h-full w-full rounded-[1px] object-cover"
								draggable={false}
							/>
						) : (
							<noscript>
								<img src={gallery[index]} alt="" className="h-full w-full object-cover" />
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
