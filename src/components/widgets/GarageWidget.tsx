import { cn } from "cn";
import {
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import { useEffect, useRef } from "react";
// Cardboard 004 (CC0), https://ambientcg.com/view?id=Cardboard004
import cardboard from "@/assets/widgets/cardboard.webp";

const rim = {
	frontLeft: [23, 73],
	frontRight: [153, 86],
	backRight: [196, 52],
	backLeft: [66, 39],
} as const;

type Point = readonly [number, number];

// Project a rotating flap into the same drawing as its white backing.
function useFlap(a: Point, b: Point, inward: Point, angle: MotionValue<number>) {
	function corners(degrees: number, start = 0) {
		const radians = (degrees * Math.PI) / 180;
		const dx = inward[0] * Math.sin(radians) - 2.6 * Math.cos(radians);
		const dy = inward[1] * Math.sin(radians) - 50 * Math.cos(radians);
		const edge = ([x, y]: Point, length: number) => `${x + length * dx},${y + length * dy}`;
		return `${edge(a, start)} ${edge(b, start)} ${edge(b, 1)} ${edge(a, 1)}`;
	}
	const points = useTransform(angle, (v) => corners(v));
	const tape = useTransform(angle, (v) => corners(v, 0.72));
	return { points, tape };
}

export default function GarageWidget({ copy = false }: { copy?: boolean }) {
	const reduced = useReducedMotion();
	const box = useRef<SVGSVGElement>(null);
	const visible = useInView(box);
	const float = useRef<AnimationPlaybackControls | null>(null);
	const shake = useRef<AnimationPlaybackControls | null>(null);
	const { frontLeft, frontRight, backRight, backLeft } = rim;
	const angle = useMotionValue(90);
	const front = useFlap(frontLeft, frontRight, [21.5, -17], angle);
	const back = useFlap(backRight, backLeft, [-21.5, 17], angle);

	useEffect(() => {
		const carton = box.current;
		if (!carton || reduced || !visible) return;
		const isOpen = () => carton.closest("a")?.matches(":hover, :focus-visible");
		float.current = animate(
			carton,
			{ y: [0, -8, -1, -5, 0] },
			{
				duration: 7.1,
				times: [0, 0.31, 0.57, 0.76, 1],
				ease: "easeInOut",
				repeat: Infinity,
			},
		);
		if (isOpen()) float.current.pause();

		function rattle() {
			if (carton && !document.hidden && !isOpen()) {
				const knocks = 4 + Math.floor(Math.random() * 5);
				const x = [0];
				const rotate = [0];
				const beats = [0];
				let direction = Math.random() < 0.5 ? -1 : 1;
				for (let i = 0; i < knocks; i++) {
					x.push(direction * (2 + Math.random() * 4));
					rotate.push(-direction * (1 + Math.random() * 4));
					beats.push(beats[i] + 0.04 + Math.random() * 0.045);
					direction *= -1;
				}
				// Let the last knock rebound once before the box settles.
				const duration = beats[knocks] + 0.16;
				x.push(-x[knocks] * 0.3, 0);
				rotate.push(-rotate[knocks] * 0.3, 0);
				beats.push(duration - 0.1, duration);
				shake.current = animate(
					carton,
					{ x, rotate },
					{
						duration,
						times: beats.map((beat) => beat / duration),
						ease: "easeInOut",
					},
				);
			}
			timer = window.setTimeout(rattle, 1600 + Math.random() * 2200);
		}
		let timer = window.setTimeout(rattle, 900 + Math.random() * 800);
		return () => {
			window.clearTimeout(timer);
			float.current?.cancel();
			shake.current?.cancel();
		};
	}, [reduced, visible]);

	function fold(link: HTMLAnchorElement) {
		if (reduced) return;
		const opening = link.matches(":hover, :focus-visible");
		if (opening) {
			float.current?.pause();
			shake.current?.complete();
		} else {
			float.current?.play();
		}
		// Both flaps hit their stop together, then recoil just a few degrees.
		const target = opening ? -86 : 90;
		const start = angle.get();
		animate(angle, [start, target + (target - start) * 0.025, target], {
			duration: 0.22,
			times: [0, 0.74, 1],
			ease: [[0.32, 0.05, 0.42, 1], "easeOut"],
		});
	}

	const copyProps = copy
		? { "aria-hidden": true, tabIndex: -1, "data-home-widget-copy": true }
		: {};
	return (
		<a
			href="/garage"
			aria-label="Open garage sale"
			{...copyProps}
			className={cn("garage-link block shrink-0 no-underline", copy && "md:hidden")}
			onPointerEnter={(event) => fold(event.currentTarget)}
			onPointerLeave={(event) => fold(event.currentTarget)}
			onFocus={(event) => fold(event.currentTarget)}
			onBlur={(event) => fold(event.currentTarget)}
		>
			<div
				data-home-widget
				className="pointer-events-none relative size-56 select-none"
				aria-hidden="true"
			>
				<div className="absolute inset-x-10 top-16 bottom-16 rotate-6 rounded-xl shadow-[0_12px_30px_16px_rgba(42,35,29,0.2),0_0_8px_8px_rgba(122,122,122,0.2)]" />
				<svg
					ref={box}
					aria-hidden="true"
					viewBox="0 0 224 224"
					className="relative size-full origin-center overflow-visible"
				>
					<g fill="white" stroke="white" strokeWidth="12" strokeLinejoin="round">
						<path d="M23 73 66 39 196 52 201 151 158 185 28 172Z" />
						<motion.polygon points={front.points} />
						<motion.polygon points={back.points} />
					</g>
					<path d="M23 73 66 39 196 52 153 86Z" fill="#87552c" />
					<path d="M23 73 66 39 68 78Z" fill="#754622" />
					<g transform="matrix(.384 -.304 .045 .884 153 86)">
						<rect width="112" height="112" fill="#be8c51" />
						<image href={cardboard.src} width="112" height="112" opacity=".22" />
						<path d="M40 0H72V38L67 36 64 39 60 37 43 40 40 38Z" fill="#ffe4b4" />
						<path
							transform="translate(60 64) scale(1.5)"
							d="M1 20h22v2H1zM1 8l5-8 5 8H8v10H4V8zm12 0 5-8 5 8h-3v10h-4V8z"
						/>
					</g>
					<g transform="matrix(.855 .0855 .045 .884 23 73)">
						<rect width="152" height="112" fill="#eac78a" />
						<image
							href={cardboard.src}
							width="152"
							height="112"
							preserveAspectRatio="xMidYMid slice"
							opacity=".18"
						/>
					</g>
					<motion.polygon points={back.points} fill="#f0d59a" />
					<motion.polygon points={back.tape} fill="#f9eac3" />
					<motion.polygon points={front.points} fill="#f0d59a" />
					<motion.polygon points={front.tape} fill="#f9eac3" />
				</svg>
			</div>
		</a>
	);
}
