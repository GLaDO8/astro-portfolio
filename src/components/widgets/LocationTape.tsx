import "@fontsource/covered-by-your-grace";
import { cn } from "cn";

const tapes = {
	yellow: { rotation: "-rotate-4", background: "linear-gradient(#ffd65d 87%, #fbcf4a)" },
	lime: { rotation: "-rotate-2", background: "linear-gradient(#e3f460 87%, #dbeb60)" },
	pink: { rotation: "-rotate-3", background: "linear-gradient(#ff9ec8 87%, #f88bb9)" },
};

type Props = { label: string; tone: keyof typeof tapes };

export default function LocationTape({ label, tone }: Props) {
	const { rotation, background } = tapes[tone];
	const width = Math.min(76, Math.max(60, label.length * 5 + 10));

	return (
		<span
			aria-hidden="true"
			className={cn(
				"pointer-events-none absolute bottom-2 left-1/2 z-10 flex h-4.5 -translate-x-1/2 items-center justify-center overflow-visible select-none",
				rotation,
			)}
			style={{ width }}
		>
			<span
				className="absolute inset-0"
				style={{
					background,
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
