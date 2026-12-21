import { cn } from "cn";
import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import type { Product } from "../types";

export const garageClasses = cn(
	"garage col-span-full font-sans text-primary [&_p]:text-pretty [&_:is(h1,h2,h3)]:text-balance [&_svg]:shrink-0",
	"[&_:is(button,a,input,textarea,select)]:touch-manipulation [&_button]:cursor-pointer [&_button:active]:opacity-80",
	"[&_button:disabled]:cursor-wait [&_button:disabled]:opacity-55",
	"[&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-secondary",
);
export const buttonClasses =
	"inline-flex min-h-12 items-center justify-center gap-6 rounded-sm border border-primary bg-primary px-5 py-3.5 text-sm/normal font-medium text-beige hover:bg-warm-800 active:opacity-80";
export const linkClasses =
	"inline-flex items-center gap-2 underline-offset-4 hover:text-primary hover:underline";
export const textButtonClasses = "py-1 underline-offset-4 hover:text-primary hover:underline";
export const emptyClasses =
	"flex flex-col items-center justify-center gap-4 px-6 py-20 text-center text-secondary [&_p]:max-w-104 [&_:is(h2,h3)]:text-2xl/normal [&_:is(h2,h3)]:font-[450] [&_:is(h2,h3)]:text-primary";
export const labelClasses = "flex flex-col gap-2 text-13";
export const fieldClasses =
	"min-h-12 w-full rounded-sm border border-tertiary p-3 text-primary placeholder:text-secondary/70 hover:border-secondary disabled:bg-garage-surface max-[601px]:text-base/normal";
export const checkboxClasses =
	"flex min-h-11 cursor-pointer items-center gap-3 text-13 [&_input]:size-4.5 [&_input]:shrink-0 [&_input]:accent-primary";
export const errorClasses =
	"rounded-sm border border-secondary bg-warm-100 px-4 py-3 text-13 leading-[1.6] text-primary";
export const photoClasses = "aspect-square overflow-hidden rounded-lg bg-garage-surface";
export const placeholderClasses =
	"flex h-full flex-col items-center justify-center gap-4 text-center text-xs/normal text-secondary";

export function BoxIcon({ className }: { className?: string }) {
	return (
		<svg
			className={cn("size-5", className)}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.4"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d="m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5M12 12v10M7.5 4.5l9 5" />
		</svg>
	);
}
export function Arrow({ className }: { className?: string }) {
	return (
		<svg
			className={cn("size-4", className)}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			aria-hidden="true"
		>
			<path d="M5 12h14m-6-6 6 6-6 6" />
		</svg>
	);
}
export function ErrorMessage({ message }: { message: string }) {
	const ref = useRef<HTMLParagraphElement>(null);
	useEffect(() => {
		if (message) ref.current?.focus();
	}, [message]);
	return message ? (
		<p ref={ref} tabIndex={-1} role="alert" className={errorClasses}>
			{message}
		</p>
	) : null;
}
export function Photo({
	product,
	className,
	eager = false,
	thumbnail = false,
}: {
	product: Pick<Product, "imageKey" | "title">;
	className?: string;
	eager?: boolean;
	thumbnail?: boolean;
}) {
	return (
		<div className={cn(photoClasses, thumbnail && "shrink-0", className)}>
			{product.imageKey ? (
				<img
					className="size-full object-cover"
					src={`/api/garage/images/${product.imageKey}`}
					alt={product.title}
					width={800}
					height={800}
					loading={eager ? "eager" : "lazy"}
				/>
			) : (
				<div className={cn(placeholderClasses, thumbnail ? "p-2" : "p-6")}>
					<BoxIcon className={thumbnail ? "size-6" : "size-12"} />
					{!thumbnail && <span>Photo coming soon</span>}
				</div>
			)}
		</div>
	);
}
export function Modal({
	children,
	title,
	close,
	mobileSheet = false,
}: {
	children: ReactNode;
	title: string;
	close: () => void;
	mobileSheet?: boolean;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	useEffect(() => {
		const dialog = ref.current;
		dialog?.showModal();
		return () => dialog?.close();
	}, []);
	return (
		<dialog
			ref={ref}
			aria-labelledby={titleId}
			className={cn(
				"m-auto max-h-[calc(100dvh-3rem)] w-[calc(100%-2rem)] max-w-4xl overscroll-contain rounded-xl border border-tertiary bg-beige p-0 text-primary backdrop:bg-primary/40",
				mobileSheet
					? "max-md:mb-0 max-md:max-h-[92dvh] max-md:w-full max-md:max-w-full max-md:rounded-t-2xl max-md:rounded-b-none max-md:border-0 max-md:pb-[env(safe-area-inset-bottom)]"
					: "max-[601px]:max-h-[calc(100dvh-1rem)] max-[601px]:w-[calc(100%-1rem)]",
			)}
			onCancel={(event) => {
				event.preventDefault();
				close();
			}}
		>
			<div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-tertiary bg-beige px-6 py-4 max-[601px]:px-4 max-[601px]:py-3">
				<h2 className="text-sm/normal font-medium" id={titleId}>
					{title}
				</h2>
				<button
					type="button"
					className="grid size-10 place-items-center rounded text-2xl hover:bg-tertiary"
					onClick={close}
					aria-label="Close"
				>
					<span aria-hidden="true">×</span>
				</button>
			</div>
			{children}
		</dialog>
	);
}
