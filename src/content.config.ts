import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const publication = z.object({
	title: z.string(),
	description: z.string(),
	date: z.date(),
	draft: z.boolean().default(false),
});

const notes = defineCollection({
	descriptors: { publication: "writing" },
	loader: glob({ pattern: "**/*.mdoc", base: "./src/content/notes" }),
	schema: publication,
});

const caseStudies = defineCollection({
	descriptors: { publication: "case-study" },
	loader: glob({
		pattern: ["hot-text.mdoc", "labelling.mdoc", "one-more-whistle.mdoc"],
		base: "./src/content/case-studies",
	}),
	schema: publication.extend({
		projectType: z.string().optional(),
		theme: z.string().optional(),
		heroImage: z.string().optional(),
		heroImageAlt: z.string().optional(),
	}),
});

export const collections = { notes, caseStudies };
