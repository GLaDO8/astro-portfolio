import {
	AnimatePresence,
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import { type Ref, useCallback, useEffect, useId, useRef, useState } from "react";
// Cardboard 004 (CC0), https://ambientcg.com/view?id=Cardboard004
import cardboard from "@/assets/widgets/cardboard.webp";
import fragile from "@/assets/widgets/garage/fragile.svg?url";
import smiley from "@/assets/widgets/garage/smiley.svg?url";
import superSale from "@/assets/widgets/garage/super-sale.svg?url";

const rim = {
	frontLeft: [23, 73],
	frontRight: [153, 86],
	backRight: [196, 52],
	backLeft: [66, 39],
} as const;

type Point = readonly [number, number];

const sparkles = [
	{ x: 29, y: -22, size: 9, delay: 0.12 },
	{ x: 136, y: -58, size: 11, delay: 0.2 },
	{ x: 185, y: -10, size: 8, delay: 0.32 },
	{ x: 83, y: -45, size: 6, delay: 0.48 },
	{ x: 161, y: -28, size: 5, delay: 0.67 },
	{ x: 56, y: -8, size: 7, delay: 0.84 },
	{ x: 111, y: -34, size: 9, delay: 1 },
];

function BoxGlow() {
	const beam = useId();
	const light = useId();
	return (
		<motion.g
			initial={{ opacity: 0 }}
			animate={{ opacity: 1, transition: { delay: 0.07, duration: 0.16 } }}
			exit={{ opacity: 0, transition: { duration: 0.08 } }}
		>
			<defs>
				<linearGradient id={beam} x1="0" y1="1" x2="0" y2="0">
					<stop stopColor="#fffbd7" />
					<stop offset=".22" stopColor="#fbe4ed" />
					<stop offset=".5" stopColor="#a653ff" stopOpacity=".44" />
					<stop offset=".69" stopColor="#a653ff" stopOpacity=".18" />
					<stop offset=".85" stopColor="#a653ff" stopOpacity=".04" />
					<stop offset="1" stopColor="#9440ff" stopOpacity="0" />
				</linearGradient>
				<radialGradient id={light}>
					<stop stopColor="#fffefa" />
					<stop offset=".52" stopColor="#fff2c5" />
					<stop offset="1" stopColor="#e8aa62" stopOpacity=".87" />
				</radialGradient>
			</defs>
			<path d="M23 73 66 39 196 52 153 86Z" fill={`url(#${light})`} />
			<path d="M52 76 -16 -76H236L153 86Z" fill={`url(#${beam})`} filter="blur(5px)" />
			{sparkles.map(({ x, y, size, delay }) => (
				<motion.path
					key={x}
					d="M0 -1Q.1 -.1 .85 0Q.1 .1 0 1Q-.1 .1 -.85 0Q-.1 -.1 0 -1"
					fill={size > 7 ? "#fffaff" : "#ac55ff"}
					initial={{ x: 110 + (x - 110) * 0.35, y: 66, scale: 0 }}
					animate={{ x, y, scale: [0, size, size * 0.7, 0] }}
					transition={{ duration: 1.18, delay, ease: "easeOut", repeat: Infinity }}
				/>
			))}
		</motion.g>
	);
}

// Project a rotating flap into the same drawing as its white backing.
function useFlap(a: Point, b: Point, inward: Point, angle: MotionValue<number>) {
	const [left, right] = a[0] < b[0] ? [a, b] : [b, a];
	const projection = useTransform(angle, (degrees) => {
		const radians = (degrees * Math.PI) / 180;
		const dx = inward[0] * Math.sin(radians) - 2.6 * Math.cos(radians);
		const dy = inward[1] * Math.sin(radians) - 50 * Math.cos(radians);
		// The projected flap reverses winding when its untaped inner face turns toward us.
		const innerFace = (b[0] - a[0]) * dy >= (b[1] - a[1]) * dx;
		const edge = ([x, y]: Point, length: number) => `${x + length * dx},${y + length * dy}`;
		const corners = (start: number) =>
			`${edge(a, start)} ${edge(b, start)} ${edge(b, 1)} ${edge(a, 1)}`;
		// A flap spans the front's 152 units and folds across half the 112-unit side.
		const across = (right[0] - left[0]) / 152;
		const slope = (right[1] - left[1]) / 152;
		return {
			points: corners(0),
			tape: innerFace ? "" : corners(0.72),
			grain: `matrix(${across},${slope},${dx / 56},${dy / 56},${left[0]},${left[1]})`,
		};
	});
	return {
		points: useTransform(projection, (v) => v.points),
		tape: useTransform(projection, (v) => v.tape),
		grain: useTransform(projection, (v) => v.grain),
	};
}

export default function GarageWidget() {
	const reduced = useReducedMotion();
	const [open, setOpen] = useState(false);
	const box = useRef<SVGSVGElement>(null);
	const visible = useInView(box);
	const float = useRef<AnimationPlaybackControls | null>(null);
	const shake = useRef<AnimationPlaybackControls | null>(null);
	const angle = useMotionValue(90);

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
				const rotate = [0];
				const beats = [0];
				let direction = Math.random() < 0.5 ? -1 : 1;
				for (let i = 0; i < knocks; i++) {
					rotate.push(-direction * (1 + Math.random() * 4));
					beats.push(beats[i] + 0.04 + Math.random() * 0.045);
					direction *= -1;
				}
				// Let the last knock rebound once before the box settles.
				const duration = beats[knocks] + 0.16;
				rotate.push(-rotate[knocks] * 0.3, 0);
				beats.push(duration - 0.1, duration);
				shake.current = animate(
					carton,
					{ rotate },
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

	const fold = useCallback(
		(link: HTMLAnchorElement, leaving = false) => {
			if (reduced || (!leaving && link.hasAttribute("data-opening-garage"))) return;
			const opening = !leaving && link.matches(":hover, :focus-visible");
			setOpen(opening);
			if (opening || leaving) {
				float.current?.pause();
				shake.current?.complete();
			} else {
				float.current?.play();
			}
			// Both flaps hit their stop together, then recoil just a few degrees.
			const target = opening ? -86 : 90;
			const start = angle.get();
			if (start === target && !angle.isAnimating()) return;
			animate(angle, [start, target + (target - start) * 0.025, target], {
				duration: 0.22,
				times: [0, 0.74, 1],
				ease: [[0.32, 0.05, 0.42, 1], "easeOut"],
			});
		},
		[angle, reduced],
	);

	useEffect(() => {
		const carton = box.current?.parentElement;
		const link = carton?.closest("a");
		if (!carton || !link || reduced || !("startViewTransition" in document)) return;

		const prepare = (event: DocumentEventMap["astro:before-preparation"]) => {
			if (event.sourceElement !== link) return;
			// Close the box while Astro fetches the marketplace.
			link.dataset.openingGarage = "";
			fold(link, true);
			event.signal.addEventListener(
				"abort",
				() => {
					delete link.dataset.openingGarage;
					carton.style.removeProperty("view-transition-name");
					fold(link);
				},
				{ once: true },
			);
			const load = event.loader;
			event.loader = async () => {
				await load();
				if (event.signal.aborted || event.defaultPrevented) return;
				const main = event.newDocument.querySelector<HTMLElement>("[data-shell-content]");
				if (!main?.querySelector("[data-garage-logo]")) return;
				// A cached page can arrive before the hover animation finishes.
				angle.jump(90);
				main.dataset.pageState = "entered";
				carton.style.viewTransitionName = "garage-box";
				main.dataset.openingGarage = "";
				document.addEventListener(
					"astro:before-swap",
					(swap) => {
						swap.viewTransition.finished.then(() => {
							delete main.dataset.openingGarage;
						});
					},
					{ once: true, signal: event.signal },
				);
			};
		};
		document.addEventListener("astro:before-preparation", prepare);
		return () => document.removeEventListener("astro:before-preparation", prepare);
	}, [angle, fold, reduced]);

	return (
		<a
			href="/garage"
			className="garage-link block no-underline"
			onPointerEnter={(event) => fold(event.currentTarget)}
			onPointerLeave={(event) => fold(event.currentTarget)}
			onFocus={(event) => fold(event.currentTarget)}
			onBlur={(event) => fold(event.currentTarget)}
		>
			<span className="sr-only">Open garage sale</span>
			<div
				data-home-widget
				className="pointer-events-none relative size-56 select-none"
				aria-hidden="true"
			>
				<motion.div
					className="relative size-full"
					animate={{ scale: open ? 1.1 : 1, rotate: open ? 8 : 0 }}
					transition={{ type: "spring", visualDuration: 0.25, bounce: 0.5 }}
				>
					<GarageBox boxRef={box} angle={angle} open={open && visible} />
				</motion.div>
			</div>
		</a>
	);
}

/** The marketplace renders the same carton at rest, with both flaps taped shut. */
export function GarageBox({
	boxRef,
	angle,
	open = false,
}: {
	boxRef?: Ref<SVGSVGElement>;
	angle?: MotionValue<number>;
	open?: boolean;
}) {
	const closed = useMotionValue(90);
	const corrugation = useId();
	const flapTexture = useId();
	const { frontLeft, frontRight, backRight, backLeft } = rim;
	const flapAngle = angle ?? closed;
	const front = useFlap(frontLeft, frontRight, [21.5, -17], flapAngle);
	const back = useFlap(backRight, backLeft, [-21.5, 17], flapAngle);
	return (
		<svg
			ref={boxRef}
			aria-hidden="true"
			viewBox="0 0 224 224"
			className="relative size-full origin-[50%_80%] overflow-visible"
		>
			<defs>
				<linearGradient
					id={corrugation}
					gradientUnits="userSpaceOnUse"
					x2="4.6"
					spreadMethod="repeat"
				>
					<stop stopColor="#713d18" stopOpacity=".035" />
					<stop offset=".5" stopColor="#ffe9b0" stopOpacity=".028" />
					<stop offset="1" stopColor="#713d18" stopOpacity=".035" />
				</linearGradient>
				<g id={flapTexture}>
					<rect width="152" height="56" fill={`url(#${corrugation})`} />
					<image
						href={cardboard.src}
						width="152"
						height="56"
						preserveAspectRatio="xMidYMid slice"
						opacity=".18"
					/>
				</g>
			</defs>
			<g
				className="widget-surface widget-shadow"
				fill="white"
				stroke="white"
				strokeWidth="12"
				strokeLinejoin="round"
			>
				<path d="M23 73 66 39 196 52 201 151 158 185 28 172Z" />
				<motion.polygon points={front.points} />
				<motion.polygon points={back.points} />
			</g>
			<path d="M23 73 66 39 196 52 153 86Z" fill="#87552c" />
			<path d="M23 73 66 39 68 78Z" fill="#754622" />
			<g transform="matrix(.384 -.304 .045 .884 153 86)">
				<rect width="112" height="112" fill="#be8c51" />
				<rect width="112" height="112" fill={`url(#${corrugation})`} />
				<image href={cardboard.src} width="112" height="112" opacity=".22" />
				<path d="M40 0H72V38L67 36 64 39 60 37 43 40 40 38Z" fill="#ffe4b4" />
				<path
					transform="translate(60 64) scale(1.5)"
					d="M1 20h22v2H1zM1 8l5-8 5 8H8v10H4V8zm12 0 5-8 5 8h-3v10h-4V8z"
				/>
			</g>
			<g data-garage-front="" transform="matrix(.855 .0855 .045 .884 23 73)">
				<rect width="152" height="112" fill="#eac78a" />
				<rect width="152" height="112" fill={`url(#${corrugation})`} />
				<image
					href={cardboard.src}
					width="152"
					height="112"
					preserveAspectRatio="xMidYMid slice"
					opacity=".18"
				/>
				<image href={superSale} x="6" y="4" width="64" height="64" transform="rotate(-5 38 36)" />
				<image
					href={fragile}
					x="14"
					y="71"
					width="55"
					height="35.5"
					transform="rotate(6 41.5 88.75)"
				/>
				<image href={smiley} x="94" y="54" width="38" height="38" transform="rotate(13 113 73)" />
			</g>
			<motion.polygon points={back.points} fill="#f0d59a" />
			<motion.g style={{ transform: back.grain, transformOrigin: "0 0" }}>
				<use href={`#${flapTexture}`} />
			</motion.g>
			<motion.polygon points={back.tape} fill="#f9eac3" />
			<AnimatePresence>{open && <BoxGlow />}</AnimatePresence>
			<motion.polygon points={front.points} fill="#f0d59a" />
			<motion.g style={{ transform: front.grain, transformOrigin: "0 0" }}>
				<use href={`#${flapTexture}`} />
			</motion.g>
			<motion.polygon points={front.tape} fill="#f9eac3" />
		</svg>
	);
}
