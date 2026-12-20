import { cn } from "cn";
import {
	type AnimationPlaybackControls,
	animate,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import { useEffect, useRef } from "react";
import callipers from "@/assets/widgets/callipers.webp";
import mat from "@/assets/widgets/cutting-mat.svg?url";
import hammer from "@/assets/widgets/hammer.webp";
import pencil from "@/assets/widgets/pencil.webp";
import rpi from "@/assets/widgets/rpi.webp";
import sdcard from "@/assets/widgets/sdcard.webp";
import x100v from "@/assets/widgets/x100v.webp";

const toolTransition = {
	type: "spring",
	visualDuration: 0.25,
	bounce: 0.5,
} as const;

const tools = [
	{
		src: pencil,
		className: "left-8 top-29 z-20 w-23",
		shadow: "0.6px 1.5px 1px rgb(0 0 0 / 55%)",
		rest: { x: 0, y: 0, rotate: 50 },
		hover: { x: -24, y: -12, rotate: 42 },
	},
	{
		src: callipers,
		className: "left-12 top-21 z-30 w-32",
		shadow: "1px 2.5px 1.6px rgb(0 0 0 / 58%)",
		rest: { x: 0, y: 0, rotate: 75 },
		hover: { x: -8, y: -36, rotate: 80 },
	},
	{
		src: hammer,
		className: "left-26 top-20 z-20 w-31",
		shadow: "1.8px 4.5px 2.4px rgb(0 0 0 / 64%)",
		rest: { x: 0, y: 0, rotate: 109 },
		hover: { x: 24, y: -20, rotate: 95 },
	},
	{
		src: sdcard,
		className: "left-48 top-29 z-30 w-5",
		shadow: "0.25px 0.6px 0.45px rgb(0 0 0 / 48%)",
		rest: { x: 0, y: 0, rotate: 8 },
		hover: { x: 16, y: -8, rotate: 2 },
	},
	{
		src: rpi,
		className: "left-17 top-41 z-30 w-16",
		shadow: "1.4px 3.5px 2px rgb(0 0 0 / 62%)",
		rest: { x: 0, y: 0, rotate: -8 },
		hover: { x: -10, y: -8, rotate: -16 },
	},
	{
		src: x100v,
		className: "left-34 top-41 z-30 w-23",
		shadow: "2px 5px 3px rgb(0 0 0 / 65%)",
		rest: { x: 0, y: 0, rotate: -6 },
		hover: { x: 6, y: 5, rotate: 5 },
	},
] as const;

export default function SetupWidget({
	board = rpi.src,
	card = sdcard.src,
}: {
	board?: string;
	card?: string;
}) {
	const shouldReduceMotion = useReducedMotion();
	const widget = useRef<HTMLDivElement>(null);
	const visible = useInView(widget);
	const roll = useMotionValue(0);
	const light = useMotionValue(0);
	const idle = useRef<AnimationPlaybackControls | null>(null);
	const hovering = useRef(false);

	useEffect(() => {
		if (!visible || shouldReduceMotion) return;

		function syncPlayback() {
			if (document.hidden || hovering.current) idle.current?.pause();
			else idle.current?.play();
		}

		function schedule() {
			const delay = 1 + Math.random() * 2;
			if (Math.random() < 0.25) {
				// Roll across the pencil's local axis until it taps the calipers.
				idle.current = animate(roll, [0, -18, 1.5, -0.5, 0], {
					delay,
					duration: 1.08,
					times: [0, 0.37, 0.78, 0.92, 1],
					ease: ["easeIn", "easeOut", "easeInOut", "easeOut"],
					onComplete: schedule,
				});
			} else {
				idle.current = animate(light, [0, 1, 1, 0, 0, 0.9, 0.9, 0], {
					delay,
					duration: 0.72 + Math.random() * 0.24,
					times: [0, 0.04, 0.17, 0.24, 0.42, 0.47, 0.8, 1],
					onComplete: schedule,
				});
			}
			syncPlayback();
		}

		schedule();
		document.addEventListener("visibilitychange", syncPlayback);
		return () => {
			document.removeEventListener("visibilitychange", syncPlayback);
			idle.current?.stop();
			idle.current = null;
			roll.set(0);
			light.set(0);
		};
	}, [visible, shouldReduceMotion, roll, light]);

	return (
		<motion.div
			ref={widget}
			className="widget-surface relative h-70 w-64 shrink-0 cursor-pointer [--widget-scale:0.73] [zoom:var(--widget-scale)]"
			initial="rest"
			animate="rest"
			whileHover={shouldReduceMotion ? undefined : "hover"}
			onHoverStart={() => {
				hovering.current = true;
				idle.current?.pause();
			}}
			onHoverEnd={() => {
				hovering.current = false;
				if (!document.hidden) idle.current?.play();
			}}
			transition={toolTransition}
			aria-hidden="true"
		>
			<motion.div
				className="absolute left-6 top-8 z-10 w-52 origin-center -rotate-7"
				variants={{
					rest: { scale: 1 },
					hover: { scale: 1.1, rotate: 8 },
				}}
				transition={toolTransition}
			>
				<div className="widget-frame widget-shadow">
					<img
						src={mat}
						alt=""
						width={208}
						height={208}
						className="widget-art h-auto w-full"
						draggable={false}
					/>
				</div>
			</motion.div>

			{/* Keep the light direction fixed while the tools rotate. */}
			{tools.map((tool) => (
				<div
					key={tool.src.src}
					className={cn("pointer-events-none absolute select-none", tool.className)}
					style={{
						filter: `drop-shadow(0 0.6px 0.85px rgb(0 0 0 / 82%)) drop-shadow(${tool.shadow})`,
					}}
				>
					<motion.div
						variants={{ rest: tool.rest, hover: tool.hover }}
						transition={toolTransition}
						className="relative"
					>
						<motion.img
							src={tool.src === sdcard ? card : tool.src === rpi ? board : tool.src.src}
							alt=""
							width={tool.src.width}
							height={tool.src.height}
							className="w-full"
							style={tool.src === pencil ? { y: roll } : undefined}
							draggable={false}
						/>
						{tool.src === rpi && (
							<motion.span
								aria-hidden="true"
								className="absolute top-[70%] left-[5.4%] size-0.75 -translate-1/2 rounded-full bg-lime-100 shadow-[0_0_2px_1px_#72ff48,0_0_7px_3px_#35ff5499]"
								style={{ opacity: light }}
							/>
						)}
					</motion.div>
				</div>
			))}
		</motion.div>
	);
}
