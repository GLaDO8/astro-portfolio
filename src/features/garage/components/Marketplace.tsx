import { cn } from "cn";
import type { FormEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, money, readBox } from "../lib";
import { QueryLink, useQuery } from "../navigation";
import type { BoxItem, Product } from "../types";
import {
	Arrow,
	BoxIcon,
	buttonClasses,
	checkboxClasses,
	ErrorMessage,
	emptyClasses,
	errorClasses,
	fieldClasses,
	labelClasses,
	linkClasses,
	Modal,
	Photo,
	photoClasses,
	textButtonClasses,
} from "./ui";

const gridClasses =
	"mx-auto grid grid-cols-2 gap-x-3.5 gap-y-8 min-[601px]:gap-x-6 min-[601px]:gap-y-10 min-[901px]:w-4/5 min-[901px]:grid-cols-3 min-[901px]:gap-x-5.5 min-[901px]:gap-y-12";

export default function Marketplace() {
	const [products, setProducts] = useState<Product[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [savedBox, setBox] = useState<BoxItem[] | null>(null);
	const [boxTarget, setBoxTarget] = useState<Element | null>(null);
	const boxFront = boxTarget?.querySelector("[data-garage-front]");
	const box = savedBox ?? [];
	const [notice, setNotice] = useState("");
	const { params, navigate } = useQuery("replace");
	const product = products.find((p) => p.id === params.get("item"));
	const showBox = params.get("box") === "open";
	const boxProducts = box.flatMap((item) => {
		const found = products.find((p) => p.id === item.id);
		return found ? [found] : [];
	});
	const load = useCallback(async () => {
		setError("");
		setLoading(true);
		try {
			const result = await api<{ products: Product[] }>("/api/garage/products");
			setProducts(result.products);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not load the garage. Try again.");
		} finally {
			setLoading(false);
		}
	}, []);
	useEffect(() => {
		setBoxTarget(document.querySelector("[data-garage-logo]"));
		setBox(readBox());
		void load();
	}, [load]);
	useEffect(() => {
		if (savedBox === null) return;
		try {
			localStorage.setItem("garage.box.v1", JSON.stringify(savedBox));
		} catch {
			/* The box still works when storage is unavailable. */
		}
	}, [savedBox]);
	const href = (changes: Record<string, string | null>) => {
		const next = new URLSearchParams(params);
		for (const [key, value] of Object.entries(changes)) {
			if (value === null) next.delete(key);
			else next.set(key, value);
		}
		return next.size ? `/garage?${next}` : "/garage";
	};
	const add = (p: Product) => {
		if (box.some((v) => v.id === p.id)) return;
		if (box.length >= 30) {
			setNotice("Your box is full. Send this request before starting another.");
			return;
		}
		setBox((items) => [...(items ?? []), { id: p.id, title: p.title }]);
		setNotice(`${p.title} added to your box.`);
	};
	const remove = (id: string) => {
		const item = box.find((p) => p.id === id);
		setBox((items) => (items ?? []).filter((p) => p.id !== id));
		if (item) setNotice(`${item.title} removed from your box.`);
	};
	const close = () => navigate(href({ item: null, box: null }));

	return (
		<>
			{boxTarget &&
				createPortal(
					<QueryLink
						navigate={navigate}
						href={href({ box: "open", item: null })}
						className="absolute inset-0 rounded-lg"
						aria-label={`Open your box, ${box.length} ${box.length === 1 ? "item" : "items"}`}
						aria-haspopup="dialog"
						title="Open your box"
					/>,
					boxTarget,
				)}
			{boxFront &&
				createPortal(
					<g
						transform="translate(116 27) rotate(-13) scale(.6)"
						display={box.length ? undefined : "none"}
					>
						<circle r="38" fill="white" />
						<circle r="34" className="fill-red-600" />
						<circle r="30" fill="none" stroke="white" strokeWidth="1.5" />
						<text
							className={cn("fill-white font-bold", box.length < 10 ? "text-5xl" : "text-4xl")}
							textAnchor="middle"
							dy="0.35em"
						>
							{box.length}
						</text>
					</g>,
					boxFront,
				)}
			<div>
				{error ? (
					<div className={emptyClasses}>
						<ErrorMessage message={error} />
						<button type="button" className={buttonClasses} onClick={load}>
							Try again
						</button>
					</div>
				) : loading ? (
					<div className={gridClasses} role="status" aria-label="Loading products" aria-busy="true">
						{[0, 1, 2].map((key) => (
							<div key={key} className={photoClasses} />
						))}
					</div>
				) : products.length ? (
					<div className={gridClasses}>
						{products.map((p, index) => {
							const added = box.some((v) => v.id === p.id);
							return (
								<article className="min-w-0" key={p.id}>
									<QueryLink
										navigate={navigate}
										href={href({ item: p.id, box: null })}
										className="group relative block rounded-lg hover:outline hover:outline-secondary hover:outline-offset-3"
										aria-label={`View ${p.title}`}
									>
										<Photo product={p} eager={index < 3} />
										<span className="absolute right-3 bottom-3 rounded-full bg-beige p-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 max-[601px]:hidden">
											<Arrow />
										</span>
									</QueryLink>
									<div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 max-[601px]:mt-3 max-[601px]:gap-x-2">
										<h2 className="wrap-anywhere text-17 font-medium leading-[1.4] max-[601px]:text-15 hover:underline hover:underline-offset-3">
											<QueryLink navigate={navigate} href={href({ item: p.id, box: null })}>
												{p.title}
											</QueryLink>
										</h2>
										<span className="text-sm/normal font-medium whitespace-nowrap tabular-nums">
											{money(p.pricePaise)}
										</span>
										<button
											type="button"
											className={cn(
												"col-start-2 row-span-2 row-start-1 grid size-11 place-items-center self-center",
												added && "text-secondary",
											)}
											aria-label={added ? `Remove ${p.title} from box` : `Add ${p.title} to box`}
											onClick={() => (added ? remove(p.id) : add(p))}
										>
											<svg
												aria-hidden="true"
												className="size-5"
												viewBox="0 0 20 20"
												stroke="currentColor"
												strokeWidth="1.75"
											>
												<path d="M3 10h14" />
												{!added && <path d="M10 3v14" />}
											</svg>
										</button>
									</div>
								</article>
							);
						})}
					</div>
				) : (
					<div className={emptyClasses}>
						<BoxIcon className="size-10" />
						<h2>A little space for what’s next.</h2>
						<p>The garage is empty for now. Check back for the next clear-out.</p>
						<a className={linkClasses} href="/">
							Visit shrey.fyi <Arrow />
						</a>
					</div>
				)}
			</div>
			<p className="sr-only" role="status" aria-live="polite">
				{notice}
			</p>
			{product && !showBox ? (
				<Modal title="A closer look" close={close}>
					<div className="grid grid-cols-2 gap-8 p-6 max-[601px]:grid-cols-1 max-[601px]:gap-6 max-[601px]:p-4">
						<Photo
							product={product}
							eager
							className="max-[601px]:aspect-[1.2] max-[601px]:max-h-[40dvh] max-[601px]:w-full"
						/>
						<div className="flex min-w-0 flex-col items-start gap-4">
							<h2 className="wrap-anywhere text-3xl leading-[1.2] font-[450] max-[601px]:text-2xl">
								{product.title}
							</h2>
							<p className="text-xl/normal tabular-nums">{money(product.pricePaise)}</p>
							<p className="wrap-anywhere text-sm/normal whitespace-pre-line">
								{product.description}
							</p>
							<a
								className={cn(linkClasses, "mb-4 text-13")}
								href={product.originalUrl}
								target="_blank"
								rel="noopener noreferrer"
							>
								View original product <span aria-hidden="true">↗</span>
							</a>
							<button
								type="button"
								className={cn(buttonClasses, "mt-auto w-full max-[601px]:mt-2")}
								onClick={() => {
									add(product);
									navigate(href({ item: null, box: "open" }));
								}}
							>
								{box.some((v) => v.id === product.id) ? "View your box" : "Add to your box"}
								<BoxIcon />
							</button>
						</div>
					</div>
				</Modal>
			) : null}
			{!loading && params.has("item") && !product && !showBox ? (
				<Modal title="This thing has moved on" close={close}>
					<div className={emptyClasses}>
						<p>This listing is no longer available.</p>
						<button type="button" className={buttonClasses} onClick={close}>
							Back to the garage
						</button>
					</div>
				</Modal>
			) : null}
			{showBox ? (
				<Modal title={`Your box (${box.length})`} close={close} mobileSheet>
					<RequestBox
						box={box}
						products={boxProducts}
						loading={loading}
						loadError={error}
						remove={remove}
						close={close}
						clear={() => setBox([])}
						refresh={load}
					/>
				</Modal>
			) : null}
		</>
	);
}

function RequestBox({
	box,
	products,
	loading,
	loadError,
	remove,
	close,
	clear,
	refresh,
}: {
	box: BoxItem[];
	products: Product[];
	loading: boolean;
	loadError: string;
	remove: (id: string) => void;
	close: () => void;
	clear: () => void;
	refresh: () => Promise<void>;
}) {
	const [bangalore, setBangalore] = useState(true);
	const [sending, setSending] = useState(false);
	const [error, setError] = useState("");
	const [sent, setSent] = useState("");
	const requestId = useRef(crypto.randomUUID());
	const total = products.reduce((sum, p) => sum + p.pricePaise, 0);
	const unavailable = box.filter((item) => !products.some((p) => p.id === item.id));
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		const data = new FormData(form);
		const email = String(data.get("email") ?? "").trim();
		const whatsapp = String(data.get("whatsapp") ?? "").trim();
		if (!email && !whatsapp) {
			const input = form.elements.namedItem("whatsapp") as HTMLInputElement;
			input.setCustomValidity("Add your WhatsApp number or email address.");
			input.reportValidity();
			return;
		}
		setSending(true);
		setError("");
		try {
			const result = await api<{ id: string }>("/api/garage/requests", {
				method: "POST",
				body: JSON.stringify({
					id: requestId.current,
					name: data.get("name"),
					email,
					whatsapp,
					bangalore,
					city: data.get("city") ?? "",
					notes: data.get("notes"),
					company: data.get("company"),
					productIds: products.map((p) => p.id),
				}),
			});
			setSent(result.id);
			clear();
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not send your request. Try again.");
		} finally {
			setSending(false);
		}
	}
	if (sent)
		return (
			<div
				role="status"
				className="flex flex-col gap-5 px-8 py-16 text-sm/normal max-[601px]:px-6 max-[601px]:py-12"
			>
				<span
					className="mb-4 grid size-12 place-items-center rounded-full border border-secondary text-xl"
					aria-hidden="true"
				>
					✓
				</span>
				<p className="text-13 text-secondary">Box request received</p>
				<h3 className="text-32 font-[450]">Thanks. I’ll be in touch.</h3>
				<p>
					I’ll confirm what’s available and work out the handover with you using the details you
					shared.
				</p>
				<p className="text-13 leading-[1.6] text-secondary">Your reference: {sent.slice(0, 8)}</p>
				<button type="button" className={buttonClasses} onClick={close}>
					Back to the garage <Arrow />
				</button>
			</div>
		);
	if (loading)
		return (
			<p className={emptyClasses} role="status">
				Checking your box…
			</p>
		);
	if (loadError)
		return (
			<div className={emptyClasses}>
				<p>We couldn’t check availability.</p>
				<button type="button" className={buttonClasses} onClick={refresh}>
					Try again
				</button>
			</div>
		);
	if (!box.length)
		return (
			<div className={emptyClasses}>
				<BoxIcon className="size-12" />
				<h3>Room for something good.</h3>
				<p>Add a few things you like, then send me a request.</p>
				<button type="button" className={buttonClasses} onClick={close}>
					Explore the garage <Arrow />
				</button>
			</div>
		);
	return (
		<div className="grid gap-6 px-4 py-5 md:grid-cols-2 md:gap-8 md:p-6">
			<div>
				<ul className="space-y-5">
					{box.map((item) => {
						const product = products.find((p) => p.id === item.id);
						return (
							<li key={item.id} className="flex gap-4">
								{product ? (
									<Photo product={product} thumbnail className="size-20 max-[601px]:size-16" />
								) : (
									<div className="grid size-20 shrink-0 place-items-center rounded-lg bg-tertiary max-[601px]:size-16">
										<BoxIcon />
									</div>
								)}
								<div>
									<h3 className="wrap-anywhere text-sm/normal font-medium">{item.title}</h3>
									<p className="text-13 leading-[1.6] text-secondary">
										{product ? money(product.pricePaise) : "No longer available"}
									</p>
									<button
										type="button"
										className={cn(textButtonClasses, "text-13 leading-[1.6]")}
										onClick={() => remove(item.id)}
									>
										Remove<span className="sr-only"> {item.title}</span>
									</button>
								</div>
							</li>
						);
					})}
				</ul>
				{unavailable.length ? (
					<p className={cn(errorClasses, "mt-4")}>
						Remove unavailable things before sending your request.
					</p>
				) : null}
				<div className="flex justify-between pt-5 text-15 tabular-nums">
					<span>Box total</span>
					<strong>{money(total)}</strong>
				</div>
			</div>
			{products.length ? (
				<form
					className="flex flex-col gap-4"
					onSubmit={submit}
					onInput={(event) => {
						const form = event.currentTarget;
						(form.elements.namedItem("whatsapp") as HTMLInputElement).setCustomValidity("");
					}}
				>
					<p className="text-13 leading-[1.6] text-secondary">
						Leave your name and at least one way to reach you.
					</p>
					<label className={labelClasses}>
						Your name
						<input
							className={fieldClasses}
							name="name"
							autoComplete="name"
							required
							maxLength={120}
							placeholder="e.g. Aditi…"
						/>
					</label>
					<label className={labelClasses}>
						WhatsApp number
						<input
							className={fieldClasses}
							name="whatsapp"
							type="tel"
							inputMode="tel"
							autoComplete="tel"
							maxLength={30}
							placeholder="98765 43210…"
						/>
					</label>
					<label className={labelClasses}>
						Email address
						<input
							className={fieldClasses}
							name="email"
							type="email"
							autoComplete="email"
							spellCheck={false}
							maxLength={254}
							placeholder="you@example.com…"
						/>
					</label>
					<label className={labelClasses}>
						Additional notes (optional)
						<textarea className={fieldClasses} name="notes" rows={3} maxLength={1000} />
					</label>
					<label className={checkboxClasses}>
						<input
							name="bangalore"
							type="checkbox"
							checked={bangalore}
							onChange={(e) => setBangalore(e.target.checked)}
						/>
						I’m in Bangalore
					</label>
					{!bangalore ? (
						<label className={labelClasses}>
							Your city
							<input
								className={fieldClasses}
								name="city"
								required
								autoComplete="address-level2"
								maxLength={100}
								placeholder="e.g. Mumbai…"
							/>
						</label>
					) : null}
					<div className="sr-only" aria-hidden="true">
						<label className={labelClasses}>
							Company
							<input name="company" tabIndex={-1} autoComplete="off" />
						</label>
					</div>
					<ErrorMessage message={error} />
					{error ? (
						<button
							type="button"
							className={cn(textButtonClasses, "text-13 leading-[1.6]")}
							onClick={refresh}
						>
							Refresh availability
						</button>
					) : null}
					<button
						type="submit"
						className={cn(buttonClasses, "w-full")}
						disabled={sending || unavailable.length > 0}
					>
						{sending ? "Sending your request…" : "Send box request"}
						<Arrow />
					</button>
				</form>
			) : (
				<button type="button" className={cn(buttonClasses, "w-full self-end")} onClick={close}>
					Back to the garage
				</button>
			)}
		</div>
	);
}
