import { useEffect, useRef, useState } from "react";
import LocationTape from "@/components/widgets/helper/LocationTape";

type Place = { city: string; country: string };
type Photo = Place & { file: string; date: string; preview: string; original: string };
type Drafts = Record<string, Place>;
const draftKey = "photo-roll-locations-v1";
const fields = ["city", "country"] as const;

export default function LocationEditor({ photos }: { photos: Photo[] }) {
	const [drafts, setDrafts] = useState<Drafts>({});
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState("");
	const [selected, setSelected] = useState<Photo>();
	const zoom = useRef<HTMLDialogElement>(null);
	const review = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		const saved = localStorage.getItem(draftKey);
		if (saved) setDrafts(JSON.parse(saved));
	}, []);

	const rows = photos.map((photo) => ({ ...photo, ...drafts[photo.file] }));
	const changes = rows.flatMap(({ file, city, country }, index) => {
		const original = photos[index];
		if (city.trim() === original.city && country.trim() === original.country) return [];
		return [{ file, city: city.trim(), country: country.trim() }];
	});
	const count = rows.filter(({ city, country }) => city.trim() || country.trim()).length;

	function edit(file: string, { city, country }: Place) {
		const next = { ...drafts, [file]: { city, country } };
		setDrafts(next);
		localStorage.setItem(draftKey, JSON.stringify(next));
		setMessage("");
	}

	async function save() {
		setSaving(true);
		setMessage("");
		try {
			const response = await fetch(window.location.pathname, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(changes),
			});
			if (!response.ok || !(await response.json()).ok) throw new Error();
			localStorage.removeItem(draftKey);
			window.location.reload();
		} catch {
			setMessage(
				"Could not write the photos. Your drafts are still saved in this browser. Check the dev server log.",
			);
			setSaving(false);
		}
	}

	return (
		<main className="mx-auto max-w-7xl px-4 pb-16 sm:px-8">
			<header className="flex flex-wrap items-center justify-between gap-5 pt-10 pb-6">
				<div>
					<h1 className="text-4xl font-bold tracking-tight">Photo locations</h1>
					<p className="mt-2">Enter a city, a country, or both. The tape uses the city first.</p>
					<p className="text-sm text-warm-600">
						Click a photo to enlarge it. Drafts are saved in this browser.
					</p>
				</div>
				<div className="flex items-center gap-3 text-xs font-semibold text-warm-600">
					<div className="grid gap-3">
						<span>Original</span>
						<span>Live type</span>
					</div>
					{(["Stockholm", "Copenhagen"] as const).map((label, index) => (
						<div key={label} className="relative h-16 w-24">
							<img
								src={index ? "/tape-2.svg" : "/tape.svg"}
								alt={label}
								className="absolute top-3 left-1/2 w-24 -translate-x-1/2 -translate-y-1/2"
								style={{ rotate: index ? "20deg" : "-10deg" }}
							/>
							<div
								className="absolute top-9 left-1/2 h-5 w-16 -translate-x-1/2 scale-125"
								style={{ transform: index ? "translateY(8px) rotate(4deg)" : "rotate(2deg)" }}
							>
								<LocationTape label={label} tone={index ? "yellow" : "lime"} />
							</div>
						</div>
					))}
				</div>
			</header>
			<div className="sticky top-0 z-20 mb-6 flex items-center justify-between gap-4 border-y border-warm-200 bg-beige py-3">
				<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<strong>
						{count} of {photos.length} labelled
					</strong>
					<progress
						aria-label="Labelled photos"
						className="h-2 w-28 accent-primary"
						value={count}
						max={photos.length}
					/>
					<span className="text-sm text-warm-600">
						{changes.length
							? `${changes.length} draft change${changes.length === 1 ? "" : "s"}`
							: "No pending changes"}
					</span>
				</div>
				<button
					type="button"
					disabled={!changes.length}
					onClick={() => review.current?.showModal()}
					className="shrink-0 cursor-pointer rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-default disabled:opacity-45"
				>
					Review changes
				</button>
			</div>
			{fields.map((field) => (
				<datalist key={field} id={field}>
					{[...new Set(rows.map((row) => row[field].trim()).filter(Boolean))].map((value) => (
						<option value={value} key={value} />
					))}
				</datalist>
			))}
			<div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{rows.map((photo, index) => {
					const label = photo.city.trim() || photo.country.trim();
					const previous = rows[index - 1];
					return (
						<section key={photo.file}>
							<button
								type="button"
								className="relative block w-full cursor-zoom-in rounded-sm bg-white p-2 pb-9 shadow-sm"
								onClick={() => {
									setSelected(photo);
									zoom.current?.showModal();
								}}
							>
								<img
									alt={`Enlarge ${photo.file}`}
									src={photo.preview}
									className="h-48 w-full object-contain"
									loading="lazy"
								/>
								{label && (
									<div className="absolute bottom-2 left-1/2 h-5 w-20 -translate-x-1/2 scale-150">
										<LocationTape label={label} tone={index % 2 ? "lime" : "yellow"} />
									</div>
								)}
							</button>
							<div className="my-3 flex flex-wrap items-center justify-between gap-1 text-xs text-warm-600">
								<span>{photo.file.replace(".webp", "")}</span>
								<span>{photo.date}</span>
							</div>
							<div className="flex gap-2">
								{fields.map((field) => (
									<label key={field} className="min-w-0 flex-1 text-xs font-semibold capitalize">
										{field}
										<input
											value={photo[field]}
											list={field}
											autoComplete="off"
											maxLength={80}
											aria-label={`${field} for ${photo.file}`}
											className="mt-1 w-full rounded-lg border border-warm-200 bg-white px-2 py-2 text-base font-normal outline-offset-2"
											onChange={(event) =>
												edit(photo.file, { ...photo, [field]: event.target.value })
											}
										/>
									</label>
								))}
							</div>
							{previous && (previous.city || previous.country) && (
								<button
									type="button"
									className="mt-2 cursor-pointer text-xs font-medium text-warm-600 hover:underline"
									onClick={() => edit(photo.file, previous)}
								>
									Use previous · {[previous.city, previous.country].filter(Boolean).join(", ")}
								</button>
							)}
						</section>
					);
				})}
			</div>
			<dialog
				ref={zoom}
				aria-label="Full photo"
				className="m-auto max-w-[95vw] bg-transparent backdrop:bg-black/80"
			>
				<button
					type="button"
					className="block cursor-zoom-out"
					onClick={() => zoom.current?.close()}
				>
					{selected && (
						<img
							src={selected.original}
							alt={`Close ${selected.file}`}
							className="max-h-[88vh] object-contain"
						/>
					)}
				</button>
			</dialog>
			<dialog
				ref={review}
				aria-label="Review changes"
				onCancel={(event) => {
					if (saving) event.preventDefault();
				}}
				className="m-auto w-lg max-w-[94vw] rounded-xl bg-white p-6 text-primary backdrop:bg-black/50"
			>
				<h2 className="text-2xl font-bold">Review changes</h2>
				<p className="mt-2 text-sm">
					This updates EXIF and XMP in the gallery WebPs and keeps local backups. It leaves GPS
					coordinates untouched. Saved labels will appear on the homepage.
				</p>
				<div className="my-4 max-h-[45vh] overflow-auto">
					{changes.map(({ file, city, country }) => (
						<div
							className="flex justify-between gap-3 border-b border-warm-100 py-2 text-sm"
							key={file}
						>
							<span>{file}</span>
							<strong>{[city, country].filter(Boolean).join(", ") || "Remove location"}</strong>
						</div>
					))}
				</div>
				{message && (
					<p role="alert" className="mb-3 text-red-800">
						{message}
					</p>
				)}
				<div className="flex justify-end gap-4 text-sm font-semibold">
					<button
						type="button"
						disabled={saving}
						className="cursor-pointer"
						onClick={() => review.current?.close()}
					>
						Back
					</button>
					<button
						type="button"
						disabled={saving}
						onClick={save}
						className="cursor-pointer rounded-full bg-primary px-4 py-2 text-white"
					>
						{saving
							? "Writing…"
							: `Write to ${changes.length} photo${changes.length === 1 ? "" : "s"}`}
					</button>
				</div>
			</dialog>
		</main>
	);
}
