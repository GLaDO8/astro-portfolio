import { getCollection, getCollectionsMetadata } from "astro:content";

const paths = { writing: "/writings", "case-study": "/work" };

export async function getPublications(kind?: keyof typeof paths) {
	const collections = await getCollectionsMetadata();
	const publications = [];
	for (const { name, type, descriptors } of collections) {
		const category = descriptors.publication;
		if (type !== "build-time" || (category !== "writing" && category !== "case-study")) continue;
		if (kind && category !== kind) continue;

		const entries = await getCollection(name, ({ data }) => !data.draft);
		for (const entry of entries) {
			publications.push({ ...entry, kind: category, href: `${paths[category]}/${entry.id}` });
		}
	}
	return publications.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
