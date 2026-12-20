import {
	animate,
	type MotionValue,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import { useEffect, useId, useRef } from "react";
import halftone from "@/assets/widgets/halftone-photo.webp";
import lettering from "@/assets/widgets/postit-me.svg";

// The fixed strip overlaps the paper by one SVG unit to hide anti-aliasing at the seam.
const tape = "M67.906 3.34L2.227 22.379L7.005 38.674L72.295 18.243Z";
const hingeLeft = "M6.727 37.714";
const hingeRight = "72.015 17.283Z";
const flat = `${hingeLeft}L24.491 99.191Q56 90.45 88.727 81.377L90.227 79.714Q81.12 48.5 ${hingeRight}`;
const curled = `${hingeLeft}L22.5 93.5Q62 88 82 56L83 54Q78 38 ${hingeRight}`;

function flutter(lift: MotionValue<number>, peak: number, duration: number) {
	const rise = 0.23 + Math.random() * 0.12;
	const rebound = peak * (0.38 + Math.random() * 0.34);
	animate(lift, [lift.get(), peak, peak * 0.18, rebound, 0, rebound * 0.2, 0], {
		duration,
		times: [0, rise, rise + 0.19, rise + 0.35, 0.82, 0.91, 1],
		ease: "easeInOut",
	});
}

function PostIt({ lift }: { lift: MotionValue<number> }) {
	const highlight = useId();
	const loosePaper = useId();
	const outline = useTransform(lift, [0, 1], [flat, curled]);
	const shadow = useTransform(lift, [0, 1], ["blur(2.2px)", "blur(5px)"]);
	const sheen = useTransform(lift, [0, 1], [0, 0.48]);
	const ink = useTransform(lift, [0, 1], ["skewY(0deg) scaleY(1)", "skewY(-5deg) scaleY(0.88)"]);

	return (
		<svg
			width="97"
			height="105"
			viewBox="0 0 97 105"
			className="absolute -right-6 -bottom-12 -rotate-8 scale-[0.62] overflow-visible sm:scale-[0.7]"
			role="img"
			aria-label="Post-it note saying Me!"
		>
			<defs>
				{/* Extend the hinge line past both edges to clip the blurred shadow too. */}
				<clipPath id={loosePaper}>
					<path d="M-20 46.078L120 2.267V125H-20Z" />
				</clipPath>
				<linearGradient id={highlight} x1="0" y1="0" x2="0.45" y2="1">
					<stop offset="0.68" stopColor="white" stopOpacity="0" />
					<stop offset="1" stopColor="white" />
				</linearGradient>
			</defs>
			<path
				d={tape}
				fill="#504122"
				opacity="0.18"
				transform="translate(2 1)"
				filter="blur(2.2px)"
			/>
			<path d={tape} fill="#F4DC60" />
			<g clipPath={`url(#${loosePaper})`}>
				<motion.path
					d={flat}
					fill="#504122"
					opacity="0.18"
					transform="translate(2 1)"
					style={{ filter: shadow }}
				/>
				<motion.path d={outline} fill="#FFE668" />
				<motion.path d={outline} fill={`url(#${highlight})`} style={{ opacity: sheen }} />
				<motion.image
					href={lettering.src}
					width={lettering.width}
					height={lettering.height}
					style={{ transform: ink, originX: 0.4, originY: 0.26 }}
				/>
			</g>
		</svg>
	);
}

export default function PhotoFrameWidget() {
	const frame = useRef<HTMLDivElement>(null);
	const visible = useInView(frame);
	const reduceMotion = useReducedMotion();
	const lift = useMotionValue(0);
	const tilt = useMotionValue(0);
	const zoom = useMotionValue(1);
	const reflection = useTransform(() => `rotate(${-tilt.get()}deg) scale(${1 / zoom.get()})`);

	useEffect(() => {
		if (!visible || reduceMotion) return;
		function breeze() {
			if (!lift.isAnimating()) {
				flutter(lift, 0.7 + Math.random() * 0.25, 0.76 + Math.random() * 0.2);
			}
			timer = window.setTimeout(breeze, 1000 + Math.random() * 1400);
		}
		let timer = window.setTimeout(breeze, 600 + Math.random() * 1000);
		return () => {
			window.clearTimeout(timer);
			lift.stop();
			lift.set(0);
		};
	}, [visible, reduceMotion, lift]);

	return (
		<motion.div
			ref={frame}
			data-photo-frame
			onHoverStart={() => {
				if (!reduceMotion) flutter(lift, 1, 0.8);
			}}
			className="relative h-36 w-40 shrink-0 pt-2 scale-105 sm:h-auto sm:w-auto"
			style={{ rotate: tilt, scale: zoom }}
			transition={{ type: "spring", visualDuration: 0.25, bounce: 0.5 }}
			whileHover={{ scale: 1.1, rotate: 8 }}
		>
			<div className="widget-surface widget-print widget-frame widget-shadow relative -rotate-3 h-34 w-40 [--widget-scale:1.05]">
				<div className="relative size-full widget-art">
					<img
						src={halftone.src}
						alt="Shreyas in a scuba dive suit, smiling"
						width={halftone.width}
						height={halftone.height}
						loading="eager"
						className="size-full object-cover"
						draggable={false}
					/>
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_-1px_1px_#49372724]"
					>
						{/* Counter the hover transform around the frame's pivot, half its top padding above center. */}
						<motion.div
							className="absolute -inset-1/4 origin-[center_calc(50%-0.25rem)]"
							style={{
								transform: reflection,
								background:
									"linear-gradient(125deg, #ffffff0a 22%, #ffffff42 34.67%, #ffffff0d 44%, transparent 52.67%, #39281914 83.33%)",
							}}
						/>
					</div>
				</div>
			</div>
			<PostIt lift={lift} />
		</motion.div>
	);
}
