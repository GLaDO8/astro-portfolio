import { cn } from "cn";
import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { money } from "../lib";
import { QueryLink } from "../navigation";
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
export function photoUrl(key: string) {
	return import.meta.env.DEV ? `/api/garage/images/${key}` : `/garage/photos/${key}`;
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
					src={photoUrl(product.imageKey)}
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
export const gridClasses =
	"mx-auto grid grid-cols-2 gap-x-3.5 gap-y-8 min-[601px]:gap-x-6 min-[601px]:gap-y-10 min-[901px]:w-4/5 min-[901px]:grid-cols-3 min-[901px]:gap-x-5.5 min-[901px]:gap-y-12";

export const cardActionClasses =
	"absolute right-2 bottom-2 grid size-11 place-items-center rounded-lg opacity-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 max-[601px]:opacity-100 [@media(hover:none)]:opacity-100";
export function ProductCard({
	product,
	navigate,
	href,
	eager,
	edit = false,
	children,
}: {
	product: Product;
	navigate: (href: string) => void;
	href: string;
	eager: boolean;
	edit?: boolean;
	children?: ReactNode;
}) {
	return (
		<article className="min-w-0">
			<div className="group relative rounded-lg hover:outline hover:outline-secondary hover:outline-offset-3">
				<QueryLink
					navigate={navigate}
					href={href}
					aria-haspopup="dialog"
					className="block rounded-lg"
					aria-label={`${edit ? "Edit" : "View"} ${product.title}`}
				>
					<Photo product={product} eager={eager} />
					{product.status === "unavailable" && (
						<span className="absolute top-3 left-3 rounded-sm bg-beige px-2 py-1 text-xs shadow-sm">
							Not available
						</span>
					)}
					{edit && (
						<span className={cardActionClasses} aria-hidden="true">
							<svg
								aria-hidden="true"
								className="size-9 rounded-lg bg-beige p-2 shadow-sm"
								viewBox="0 0 24 24"
								stroke="currentColor"
								strokeWidth="1.6"
								strokeLinejoin="round"
								fill="none"
							>
								<path d="M15 5l4 4M3 21l5-1L21 7a2.83 2.83 0 0 0-4-4L4 16z" />
							</svg>
						</span>
					)}
				</QueryLink>
				{children}
			</div>
			<div className="mt-4 flex items-baseline justify-between gap-3 text-17 leading-[1.4] max-[601px]:mt-3 max-[601px]:gap-2 max-[601px]:text-15">
				<h2 className="wrap-anywhere font-medium hover:underline hover:underline-offset-3">
					<QueryLink navigate={navigate} href={href} aria-haspopup="dialog">
						{product.title}
					</QueryLink>
				</h2>
				<span className="font-normal whitespace-nowrap text-secondary tabular-nums">
					{money(product.pricePaise)}
				</span>
			</div>
		</article>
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
