import { cn } from "cn";
import type { FormEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api, money, whatsappLink } from "../lib";
import { QueryLink, useQuery } from "../navigation";
import type { GarageRequest, Product, ProductStatus } from "../types";
import {
	Arrow,
	BoxIcon,
	buttonClasses,
	checkboxClasses,
	ErrorMessage,
	emptyClasses,
	fieldClasses,
	labelClasses,
	linkClasses,
	Photo,
	photoClasses,
	placeholderClasses,
	textButtonClasses,
} from "./ui";

const toolbarClasses =
	"flex items-center justify-between gap-6 py-6 max-[601px]:items-start [&_p]:max-w-lg";
const tabClasses =
	"inline-flex min-h-10 items-center gap-2.5 rounded-full border border-tertiary px-4 py-2 text-13 hover:border-primary hover:bg-warm-100 aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-beige aria-[current=page]:hover:bg-primary max-[601px]:px-2.5 max-[601px]:py-1.5 max-[601px]:text-xs [&_span]:text-11 [&_span]:tabular-nums [&_span]:opacity-70";

export default function Admin() {
	const [authenticated, setAuthenticated] = useState<boolean | null>(null);
	const [products, setProducts] = useState<Product[]>([]);
	const [requests, setRequests] = useState<GarageRequest[]>([]);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);
	const { params, navigate } = useQuery();
	const view = params.get("view") === "requests" ? "requests" : "listings";
	const edit = params.get("edit");
	const page = view === "requests" ? Number(params.get("page") ?? 1) : 1;
	const [newCount, setNewCount] = useState(0);
	const [hasMore, setHasMore] = useState(false);
	const loadId = useRef(0);
	const editing = products.find((p) => p.id === edit);
	const handleError = useCallback((e: unknown) => {
		if (e instanceof ApiError && e.status === 401) setAuthenticated(false);
		setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
	}, []);
	const load = useCallback(async () => {
		const id = ++loadId.current;
		setLoading(true);
		setError("");
		try {
			const [p, r] = await Promise.all([
				api<{ products: Product[]; newCount: number }>("/api/garage/admin/products"),
				view === "requests"
					? api<{ requests: GarageRequest[]; hasMore: boolean }>(
							`/api/garage/admin/requests?page=${page}`,
						)
					: null,
			]);
			if (id !== loadId.current) return;
			setProducts(p.products);
			setNewCount(p.newCount);
			setRequests(r?.requests ?? []);
			setHasMore(r?.hasMore ?? false);
		} catch (e) {
			if (id === loadId.current) handleError(e);
		} finally {
			if (id === loadId.current) setLoading(false);
		}
	}, [handleError, view, page]);
	useEffect(() => {
		api<{ authenticated: boolean }>("/api/garage/session")
			.then((result) => setAuthenticated(result.authenticated))
			.catch(handleError);
	}, [handleError]);
	useEffect(() => {
		if (authenticated) void load();
	}, [authenticated, load]);
	async function logout() {
		try {
			await api("/api/garage/logout", { method: "POST" });
			loadId.current++;
			setAuthenticated(false);
			setProducts([]);
			setRequests([]);
		} catch (e) {
			handleError(e);
		}
	}
	return (
		<>
			<header className="flex items-center gap-6 border-b border-tertiary py-7 max-[601px]:justify-between max-[601px]:gap-4 max-[601px]:py-5">
				<a href="/garage" className="text-3xl leading-none font-[650] max-[601px]:text-2xl">
					garage<span className="text-secondary">.</span>
				</a>
				<span className="flex-1 text-xs/normal text-secondary">Admin</span>
				<a href="/garage" className={cn(linkClasses, "text-13 leading-[1.6]")}>
					View garage <span aria-hidden="true">↗</span>
				</a>
			</header>
			<div className="pb-20">
				{authenticated === null ? (
					<div className={emptyClasses}>
						<p>Checking your session…</p>
						<ErrorMessage message={error} />
						{error ? (
							<button
								type="button"
								className={buttonClasses}
								onClick={() => window.location.reload()}
							>
								Try again
							</button>
						) : null}
					</div>
				) : !authenticated ? (
					<Login onLogin={() => setAuthenticated(true)} />
				) : (
					<>
						<div className="flex items-center justify-between gap-6 pt-16 pb-10 max-[601px]:pt-10 max-[601px]:pb-8">
							<div>
								<p className="text-13 text-secondary">Just for you</p>
								<h1 className="text-5xl/normal font-[450] max-[601px]:text-40">Your garage.</h1>
							</div>
							<button type="button" className={textButtonClasses} onClick={logout}>
								Sign out
							</button>
						</div>
						<nav
							className="flex flex-wrap items-center gap-2 border-b border-tertiary pb-6 max-[601px]:pb-5"
							aria-label="Admin sections"
						>
							<QueryLink
								navigate={navigate}
								href="/garage/admin"
								className={tabClasses}
								aria-current={view === "listings" ? "page" : undefined}
							>
								Listings <span>{products.length}</span>
							</QueryLink>
							<QueryLink
								navigate={navigate}
								href="/garage/admin?view=requests"
								className={tabClasses}
								aria-current={view === "requests" ? "page" : undefined}
							>
								Requests <span>{newCount} new</span>
							</QueryLink>
						</nav>
						<ErrorMessage message={error} />
						{loading ? (
							<p className={emptyClasses} role="status">
								Loading your garage…
							</p>
						) : error ? (
							<button type="button" className={buttonClasses} onClick={load}>
								Reload your garage
							</button>
						) : edit === "new" || editing ? (
							<ProductEditor
								key={edit}
								product={editing}
								categories={[...new Set(products.map((p) => p.category))]}
								cancel={() => navigate("/garage/admin")}
								saved={async () => {
									navigate("/garage/admin");
									await load();
								}}
								sessionExpired={() => setAuthenticated(false)}
							/>
						) : view === "listings" ? (
							<>
								<div className={toolbarClasses}>
									<p className="text-13 leading-[1.6] text-secondary">
										Only available listings appear in the garage.
									</p>
									<QueryLink
										navigate={navigate}
										href="/garage/admin?edit=new"
										className={cn(
											buttonClasses,
											"max-[601px]:gap-2 max-[601px]:p-3 max-[601px]:text-xs max-[601px]:whitespace-nowrap",
										)}
									>
										New listing <span aria-hidden="true">+</span>
									</QueryLink>
								</div>
								{products.length ? (
									<div className="border-t border-tertiary">
										{products.map((p) => (
											<article
												key={p.id}
												className="flex items-center gap-6 border-b border-tertiary py-6 max-[601px]:gap-4"
											>
												<Photo product={p} thumbnail className="w-20 max-[601px]:w-14" />
												<div className="min-w-0 flex-1">
													<p className="text-13 leading-[1.6] text-secondary">
														{p.category} / {p.brand}
													</p>
													<h2 className="my-1 wrap-anywhere text-17 font-medium">{p.title}</h2>
													<p className="text-13 leading-[1.6]">
														{money(p.pricePaise)}{" "}
														<span className="text-secondary">· {p.status}</span>
													</p>
												</div>
												<QueryLink
													navigate={navigate}
													href={`/garage/admin?edit=${p.id}`}
													className={cn(linkClasses, "max-[601px]:gap-1 max-[601px]:text-xs")}
												>
													Edit <span className="sr-only">{p.title}</span>
													<Arrow />
												</QueryLink>
											</article>
										))}
									</div>
								) : (
									<div className={emptyClasses}>
										<BoxIcon className="size-10" />
										<h2>Make a little room.</h2>
										<p>List your first thing. Its category will appear automatically.</p>
										<QueryLink
											navigate={navigate}
											href="/garage/admin?edit=new"
											className={buttonClasses}
										>
											Create your first listing <Arrow />
										</QueryLink>
									</div>
								)}
							</>
						) : (
							<>
								<div className={toolbarClasses}>
									<p className="text-13 leading-[1.6] text-secondary">
										Requests don’t reserve items. Confirm availability before arranging a handover.
									</p>
									<button type="button" className={textButtonClasses} onClick={load}>
										Refresh
									</button>
								</div>
								{(page > 1 || hasMore) && (
									<nav className={toolbarClasses} aria-label="Request pages">
										{page > 1 && (
											<QueryLink
												navigate={navigate}
												className={linkClasses}
												href={`/garage/admin?view=requests&page=${page - 1}`}
											>
												Previous
											</QueryLink>
										)}
										{hasMore && (
											<QueryLink
												navigate={navigate}
												className={linkClasses}
												href={`/garage/admin?view=requests&page=${page + 1}`}
											>
												Next
											</QueryLink>
										)}
									</nav>
								)}
								{requests.length ? (
									<div className="grid gap-6 min-[901px]:grid-cols-2">
										{requests.map((request) => (
											<RequestCard
												key={request.id}
												request={request}
												updated={load}
												sessionExpired={() => setAuthenticated(false)}
											/>
										))}
									</div>
								) : (
									<div className={emptyClasses}>
										<BoxIcon className="size-10" />
										<h2>No boxes waiting yet.</h2>
										<p>Requests will appear here when someone sends their box.</p>
										<a href="/garage" className={linkClasses}>
											View your garage <Arrow />
										</a>
									</div>
								)}
							</>
						)}
					</>
				)}
			</div>
		</>
	);
}

function Login({ onLogin }: { onLogin: () => void }) {
	const [error, setError] = useState("");
	const [sending, setSending] = useState(false);
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		setSending(true);
		setError("");
		try {
			await api("/api/garage/login", {
				method: "POST",
				body: JSON.stringify({ password: new FormData(form).get("password") }),
			});
			form.reset();
			onLogin();
		} catch (e) {
			setError(e instanceof Error ? e.message : "Sign in failed. Try again.");
		} finally {
			setSending(false);
		}
	}
	return (
		<section className="mx-auto my-20 flex max-w-sm flex-col items-start gap-4">
			<BoxIcon className="size-8" />
			<p className="text-13 text-secondary">Admin</p>
			<h1 className="text-40 font-[450]">Hello, Shreyas.</h1>
			<p className="text-secondary">Sign in to list things and look through requests.</p>
			<form className="my-4 grid w-full gap-5" onSubmit={submit}>
				<input
					type="text"
					name="username"
					autoComplete="username"
					value="Shreyas"
					readOnly
					hidden
				/>
				<label className={labelClasses}>
					Password
					<input
						className={fieldClasses}
						name="password"
						type="password"
						autoComplete="current-password"
						required
						maxLength={256}
					/>
				</label>
				<ErrorMessage message={error} />
				<button type="submit" className={cn(buttonClasses, "w-full")} disabled={sending}>
					{sending ? "Signing in…" : "Sign in"}
					<Arrow />
				</button>
			</form>
			<a href="/garage" className={cn(linkClasses, "text-13 leading-[1.6]")}>
				Back to the garage
			</a>
		</section>
	);
}

function ProductEditor({
	product,
	categories,
	cancel,
	saved,
	sessionExpired,
}: {
	product?: Product;
	categories: string[];
	cancel: () => void;
	saved: () => Promise<void>;
	sessionExpired: () => void;
}) {
	const [free, setFree] = useState(product ? product.pricePaise === 0 : false);
	const [imageKey, setImageKey] = useState(product?.imageKey ?? null);
	const [file, setFile] = useState<File | null>(null);
	const [filePreview, setFilePreview] = useState("");
	const [error, setError] = useState("");
	const [sending, setSending] = useState(false);
	useEffect(() => {
		if (!file) {
			setFilePreview("");
			return;
		}
		const url = URL.createObjectURL(file);
		setFilePreview(url);
		return () => URL.revokeObjectURL(url);
	}, [file]);
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const price = String(data.get("price") ?? "");
		if (!free && !/^\d+(\.\d{1,2})?$/.test(price)) {
			setError("Enter a price with up to 2 decimal places, or choose free.");
			return;
		}
		setSending(true);
		setError("");
		try {
			let key = imageKey;
			if (file) {
				const result = await api<{ key: string }>("/api/garage/admin/photos", {
					method: "POST",
					body: file,
				});
				key = result.key;
				setImageKey(key);
				setFile(null);
			}
			await api(
				product ? `/api/garage/admin/products/${product.id}` : "/api/garage/admin/products",
				{
					method: product ? "PUT" : "POST",
					body: JSON.stringify({
						title: data.get("title"),
						description: data.get("description"),
						category: data.get("category"),
						brand: data.get("brand"),
						originalUrl: data.get("originalUrl"),
						pricePaise: free ? 0 : Math.round(Number(price) * 100),
						imageKey: key,
						status: data.get("status") as ProductStatus,
					}),
				},
			);
			await saved();
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) sessionExpired();
			setError(e instanceof Error ? e.message : "Could not save your listing. Try again.");
		} finally {
			setSending(false);
		}
	}
	return (
		<section className="pt-8">
			<div className="mb-8 flex justify-between gap-6 max-[601px]:flex-col max-[601px]:items-start max-[601px]:gap-2">
				<h2 className="text-2xl/normal font-[450]">
					{product ? "Edit this thing" : "Something to pass on"}
				</h2>
				<button type="button" className={textButtonClasses} onClick={cancel}>
					Back to listings
				</button>
			</div>
			<form onSubmit={submit}>
				<div className="grid gap-8 min-[601px]:grid-cols-[1fr_1.4fr] min-[901px]:grid-cols-[1fr_1.5fr] min-[901px]:gap-12">
					<div className="flex min-w-0 flex-col gap-4">
						<div className={cn(photoClasses, "max-[601px]:max-w-80")}>
							{filePreview || imageKey ? (
								<img
									className="size-full object-cover"
									src={filePreview || `/api/garage/images/${imageKey}`}
									alt="Listing preview"
									width={800}
									height={800}
								/>
							) : (
								<div className={cn(placeholderClasses, "p-6")}>
									<BoxIcon className="size-12" />
									<span>A photo makes all the difference.</span>
								</div>
							)}
						</div>
						<label className={labelClasses}>
							Product photo
							<input
								className={cn(
									fieldClasses,
									"max-w-full text-xs/normal file:mr-2 file:cursor-pointer file:rounded file:border file:border-secondary file:px-2 file:py-1",
								)}
								type="file"
								name="photo"
								accept="image/jpeg,image/png,image/webp"
								onChange={(e) => {
									const next = e.target.files?.[0] ?? null;
									if (
										next &&
										(next.size > 4 * 1024 * 1024 ||
											!["image/jpeg", "image/png", "image/webp"].includes(next.type))
									) {
										setError("Choose a JPG, PNG, or WebP photo under 4 MB.");
										e.target.value = "";
										return;
									}
									setFile(next);
									setError("");
								}}
							/>
						</label>
						<p className="text-13 leading-[1.6] text-secondary">
							JPG, PNG, or WebP up to 4 MB. Uploaded photos have public links, including drafts.
						</p>
						{imageKey || file ? (
							<button
								type="button"
								className={cn(textButtonClasses, "text-13 leading-[1.6]")}
								onClick={() => {
									setImageKey(null);
									setFile(null);
								}}
							>
								Remove photo
							</button>
						) : null}
					</div>
					<div className="flex flex-col gap-5">
						<label className={labelClasses}>
							Product name
							<input
								className={fieldClasses}
								name="title"
								defaultValue={product?.title}
								required
								maxLength={120}
								autoComplete="off"
								placeholder="e.g. V60 coffee dripper…"
							/>
						</label>
						<label className={labelClasses}>
							Description
							<textarea
								className={fieldClasses}
								name="description"
								defaultValue={product?.description}
								required
								maxLength={4000}
								rows={5}
								placeholder="Condition, what’s included, and anything worth knowing…"
							/>
						</label>
						<div className="grid gap-4 min-[901px]:grid-cols-2 min-[901px]:gap-5">
							<label className={labelClasses}>
								Category
								<input
									className={fieldClasses}
									name="category"
									defaultValue={product?.category}
									required
									maxLength={50}
									list="categories"
									autoComplete="off"
									placeholder="e.g. Coffee…"
								/>
								<datalist id="categories">
									{categories.map((c) => (
										<option value={c} key={c} />
									))}
								</datalist>
							</label>
							<label className={labelClasses}>
								Original brand
								<input
									className={fieldClasses}
									name="brand"
									defaultValue={product?.brand}
									required
									maxLength={80}
									autoComplete="off"
									placeholder="e.g. Hario…"
								/>
							</label>
						</div>
						<label className={labelClasses}>
							Original product link
							<input
								className={fieldClasses}
								name="originalUrl"
								type="url"
								defaultValue={product?.originalUrl}
								required
								pattern="https://.*"
								maxLength={2000}
								autoComplete="off"
								placeholder="https://…"
							/>
						</label>
						<div className="grid gap-4 min-[901px]:grid-cols-2 min-[901px]:gap-5">
							<label className={labelClasses}>
								Price (₹)
								<input
									className={fieldClasses}
									name="price"
									type="number"
									min="0.01"
									max="10000000"
									step="0.01"
									inputMode="decimal"
									disabled={free}
									required={!free}
									defaultValue={product ? product.pricePaise / 100 : ""}
									placeholder="0…"
								/>
							</label>
							<label className={cn(checkboxClasses, "self-end pb-0.5")}>
								<input
									name="free"
									type="checkbox"
									checked={free}
									onChange={(e) => setFree(e.target.checked)}
								/>
								Give it away for free
							</label>
						</div>
						<label className={labelClasses}>
							Availability
							<select
								className={cn(fieldClasses, "bg-beige")}
								name="status"
								defaultValue={product?.status ?? "draft"}
							>
								<option value="draft">Draft — only visible to you</option>
								<option value="available">Available — show in the garage</option>
								<option value="reserved">Reserved — hide from the garage</option>
								<option value="gone">Gone — hide from the garage</option>
							</select>
						</label>
					</div>
				</div>
				<ErrorMessage message={error} />
				<div className="flex justify-end gap-8 py-8">
					<button type="button" className={textButtonClasses} onClick={cancel}>
						Cancel
					</button>
					<button type="submit" className={buttonClasses} disabled={sending}>
						{sending ? "Saving your listing…" : "Save listing"}
						<Arrow />
					</button>
				</div>
			</form>
		</section>
	);
}

function RequestCard({
	request,
	updated,
	sessionExpired,
}: {
	request: GarageRequest;
	updated: () => Promise<void>;
	sessionExpired: () => void;
}) {
	const [sending, setSending] = useState(false);
	const [error, setError] = useState("");
	async function update(status: string) {
		setSending(true);
		setError("");
		try {
			await api(`/api/garage/admin/requests/${request.id}`, {
				method: "PATCH",
				body: JSON.stringify({ status }),
			});
			await updated();
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) sessionExpired();
			setError(e instanceof Error ? e.message : "Could not update the request. Try again.");
		} finally {
			setSending(false);
		}
	}
	return (
		<article className="min-w-0 rounded-lg border border-tertiary p-6 max-[601px]:p-4 [&_[role=alert]]:mt-4">
			<header className="flex items-start justify-between gap-4 max-[601px]:flex-wrap">
				<div>
					<p className="text-13 leading-[1.6] text-secondary">
						{new Intl.DateTimeFormat("en-IN", {
							dateStyle: "medium",
							timeStyle: "short",
							timeZone: "Asia/Kolkata",
						}).format(new Date(request.createdAt))}{" "}
						IST · #{request.id.slice(0, 8)}
					</p>
					<h2 className="mt-2 wrap-anywhere text-2xl/normal font-medium">{request.name}</h2>
					<p className="text-secondary">{request.city}</p>
				</div>
				<span
					className={cn(
						"rounded border px-2 py-1 text-11 whitespace-nowrap",
						request.status === "new" ? "border-primary bg-primary text-beige" : "border-tertiary",
					)}
				>
					{request.status}
				</span>
			</header>
			<ul className="mt-6">
				{request.items.map((p) => (
					<li
						key={p.id}
						className="flex justify-between gap-6 border-t border-tertiary py-3 text-sm/normal"
					>
						<span className="min-w-0 wrap-anywhere">{p.title}</span>
						<span className="shrink-0 tabular-nums">{money(p.pricePaise)}</span>
					</li>
				))}
			</ul>
			<p className="flex justify-between gap-4 pt-3 pb-6 text-13">
				Requested total{" "}
				<strong>{money(request.items.reduce((sum, p) => sum + p.pricePaise, 0))}</strong>
			</p>
			{request.notes && (
				<div className="mb-5 text-sm">
					<h3 className="font-medium">Additional notes</h3>
					<p className="mt-1 wrap-anywhere whitespace-pre-wrap">{request.notes}</p>
				</div>
			)}
			<div className="flex flex-col gap-2 wrap-anywhere text-13">
				{request.whatsapp ? (
					<a
						href={whatsappLink(request.whatsapp)}
						target="_blank"
						rel="noopener noreferrer"
						className={linkClasses}
					>
						WhatsApp: {request.whatsapp} <span aria-hidden="true">↗</span>
					</a>
				) : null}
				{request.email ? (
					<a href={`mailto:${request.email}`} className={linkClasses}>
						{request.email} <span aria-hidden="true">↗</span>
					</a>
				) : null}
			</div>
			<label className={cn(labelClasses, "mt-6")}>
				Request status
				<select
					className={cn(fieldClasses, "bg-beige")}
					value={request.status}
					onChange={(e) => update(e.target.value)}
					disabled={sending}
				>
					<option value="new">New</option>
					<option value="contacted">Contacted</option>
					<option value="closed">Closed</option>
				</select>
			</label>
			<ErrorMessage message={error} />
		</article>
	);
}
