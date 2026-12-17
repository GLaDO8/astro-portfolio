import "@fontsource/covered-by-your-grace";
import { cn } from "cn";

type Props = { label: string; tone: "yellow" | "lime" };

export default function LocationTape({ label, tone }: Props) {
	const yellow = tone === "yellow";
	const width = Math.min(76, Math.max(60, label.length * 5 + 10));

	return (
		<span
			aria-hidden="true"
			className={cn(
				"pointer-events-none absolute bottom-2 left-1/2 z-10 flex h-4.5 -translate-x-1/2 items-center justify-center overflow-visible select-none",
				yellow ? "-rotate-4" : "-rotate-2",
			)}
			style={{ width }}
		>
			<span
				className="absolute inset-0"
				style={{
					background: yellow
						? "linear-gradient(#ffd65d 87%, #fbcf4a)"
						: "linear-gradient(#e3f460 87%, #dbeb60)",
					clipPath: "polygon(1% 0,100% 3%,99% 98%,0 100%)",
				}}
			/>
			<span
				className="relative shrink-0 whitespace-nowrap text-xs font-normal text-primary/85"
				style={{ fontFamily: '"Covered By Your Grace", cursive' }}
			>
				{label}
			</span>
		</span>
	);
}
