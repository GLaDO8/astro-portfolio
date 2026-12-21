import { cn } from "cn";
import type { FormEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	Arrow,
	BoxIcon,
	buttonClasses,
	checkboxClasses,
	ErrorMessage,
	emptyClasses,
	fieldClasses,
	gridClasses,
	labelClasses,
	linkClasses,
	Modal,
	ProductCard,
	photoClasses,
	photoUrl,
	placeholderClasses,
	textButtonClasses,
} from "../../features/garage/components/ui";
import { ApiError, api } from "../../features/garage/lib";
import { QueryLink, useQuery } from "../../features/garage/navigation";
import type { Product } from "../../features/garage/types";

export default function Admin() {
	const [authenticated, setAuthenticated] = useState<boolean | null>(null);
	const [products, setProducts] = useState<Product[]>([]);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);
	const { params, navigate } = useQuery("replace");
	const edit = params.get("edit");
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
			const { products } = await api<{ products: Product[] }>("/api/garage/admin/products");
			if (id === loadId.current) setProducts(products);
		} catch (e) {
			if (id === loadId.current) handleError(e);
		} finally {
			if (id === loadId.current) setLoading(false);
		}
	}, [handleError]);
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
		} catch (e) {
			handleError(e);
		}
	}
	return (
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
					<div className="mt-4 mb-10 flex items-center justify-center gap-6 text-sm text-secondary">
						<a href="/garage" className={linkClasses}>
							View garage <span aria-hidden="true">↗</span>
						</a>
						<button type="button" className={textButtonClasses} onClick={logout}>
							Sign out
						</button>
					</div>
					<div className="mx-auto mb-5 flex items-center justify-between min-[901px]:w-4/5">
						<h2 className="text-lg font-medium">
							Listings <span className="ml-1 text-secondary tabular-nums">{products.length}</span>
						</h2>
						<QueryLink
							navigate={navigate}
							href="/garage/admin?edit=new"
							aria-haspopup="dialog"
							className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-beige hover:bg-warm-800 max-sm:px-3"
						>
							<span aria-hidden="true" className="text-lg">
								+
							</span>
							New listing
						</QueryLink>
					</div>
					<ErrorMessage message={error} />
					{loading ? (
						<p className={emptyClasses} role="status">
							Loading your garage…
						</p>
					) : error ? (
						<button type="button" className={buttonClasses} onClick={load}>
							Reload your garage
						</button>
					) : (
						<>
							{products.length ? (
								<div className={gridClasses}>
									{products.map((product, index) => (
										<ProductCard
											key={product.id}
											product={product}
											navigate={navigate}
											href={`/garage/admin?edit=${product.id}`}
											eager={index < 3}
											edit
										/>
									))}
								</div>
							) : (
								<p className={emptyClasses}>No listings yet.</p>
							)}
							{(editing || edit === "new") && (
								<ProductEditor
									key={edit}
									product={editing}
									cancel={() => navigate("/garage/admin")}
									saved={async () => {
										navigate("/garage/admin");
										await load();
									}}
									sessionExpired={() => setAuthenticated(false)}
								/>
							)}
						</>
					)}
				</>
			)}
		</div>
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
		<section className="mx-auto mt-8 flex max-w-sm flex-col items-center gap-3">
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
	cancel,
	saved,
	sessionExpired,
}: {
	product?: Product;
	cancel: () => void;
	saved: () => Promise<void>;
	sessionExpired: () => void;
}) {
	const [confirmDelete, setConfirmDelete] = useState(false);
	const keepButton = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		if (confirmDelete) keepButton.current?.focus();
	}, [confirmDelete]);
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
		if (sending || confirmDelete) return;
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
						brand: data.get("brand"),
						originalUrl: data.get("originalUrl"),
						pricePaise: free ? 0 : Math.round(Number(price) * 100),
						imageKey: key,
						status: data.get("status"),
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
	async function deleteListing() {
		if (!product || !confirmDelete || sending) return;
		setSending(true);
		setError("");
		try {
			await api(`/api/garage/admin/products/${product.id}`, { method: "DELETE" });
			await saved();
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) sessionExpired();
			setError(e instanceof Error ? e.message : "Could not delete this listing. Try again.");
		} finally {
			setSending(false);
		}
	}
	return (
		<Modal title={product ? "Edit listing" : "New listing"} close={cancel} mobileSheet>
			<form className="flex flex-col gap-6 p-4 sm:p-6" onSubmit={submit}>
				<fieldset
					disabled={sending || confirmDelete}
					className="grid min-w-0 gap-6 md:grid-cols-2 md:gap-8"
				>
					<div className="flex min-w-0 flex-col gap-4">
						<div className={cn(photoClasses, "max-md:mx-auto max-md:w-full max-md:max-w-52")}>
							{filePreview || imageKey ? (
								<img
									className="size-full object-cover"
									src={filePreview || (imageKey && photoUrl(imageKey)) || undefined}
									alt="Listing preview"
									width={800}
									height={800}
								/>
							) : (
								<div className={cn(placeholderClasses, "p-6")}>
									<BoxIcon className="size-12" />
									<span>No photo</span>
								</div>
							)}
						</div>

						<div className="flex items-center justify-center gap-6 text-sm">
							<label className="cursor-pointer rounded-sm border border-tertiary px-4 py-2.5 hover:border-secondary has-[:focus-visible]:outline-2">
								{file || imageKey ? "Change photo" : "Add photo"}
								<input
									className="sr-only"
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
										e.currentTarget.value = "";
										setError("");
									}}
								/>
							</label>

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
						<p className="text-center text-xs text-secondary">
							JPG, PNG or WebP up to 4 MB. Photos are public after deployment.
						</p>
					</div>
					<div className="flex min-w-0 flex-col gap-4">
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
								rows={3}
								placeholder="Condition, what’s included, and anything worth knowing…"
							/>
						</label>
						<div className="grid grid-cols-2 gap-3">
							<label className={labelClasses}>
								Availability
								<select
									className={cn(fieldClasses, "bg-beige")}
									name="status"
									defaultValue={product?.status ?? "unavailable"}
								>
									<option value="available">Available</option>
									<option value="unavailable">Not available</option>
								</select>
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
						<div className="grid grid-cols-2 gap-3">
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
								Free
							</label>
						</div>
					</div>
				</fieldset>
				<ErrorMessage message={error} />
				{confirmDelete && product ? (
					<div className="flex flex-wrap items-center justify-end gap-4 text-sm">
						<p className="mr-auto wrap-anywhere" role="alert">
							Delete “{product.title}”? This can’t be undone.
						</p>
						<button
							type="button"
							className={textButtonClasses}
							ref={keepButton}
							onClick={() => setConfirmDelete(false)}
							disabled={sending}
						>
							Keep listing
						</button>
						<button
							type="button"
							className="min-h-12 rounded-sm bg-red-700 px-4 font-medium text-white hover:bg-red-800"
							onClick={deleteListing}
							disabled={sending}
						>
							{sending ? "Deleting…" : "Confirm delete"}
						</button>
					</div>
				) : (
					<div className="flex flex-wrap items-center justify-end gap-4 text-sm sm:gap-6">
						{product && (
							<button
								type="button"
								className="mr-auto py-2 text-red-700 underline-offset-4 hover:underline"
								onClick={() => {
									setError("");
									setConfirmDelete(true);
								}}
								disabled={sending}
							>
								Delete listing
							</button>
						)}
						<button type="button" className={textButtonClasses} onClick={cancel} disabled={sending}>
							Cancel
						</button>
						<button type="submit" className={cn(buttonClasses, "max-sm:px-3")} disabled={sending}>
							{sending ? "Saving…" : "Save listing"}
						</button>
					</div>
				)}
			</form>
		</Modal>
	);
}
