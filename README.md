# Shreyas's Personal Website (v2)

This is the source for `shrey.fyi`, my static personal website.

## Tech Stack
I am using a simple stack with **Astro and React** for content collections and interactive islands, **tailwind and motion** for styling and animations, and **markdoc** for content authoring.

## Project Structure

```txt
src/
  pages/              Astro routes for home, notes, work, snaps, experiments, etc.
  layouts/            Shared document, page, and special-case layouts.
  components/         Astro and React UI components.
  components/mdoc/    Custom Markdoc renderers and tags.
  components/widgets/ Homepage and site widgets.
  content/            MDOC notes and case studies.
  assets/             Local images, fonts, Lottie/media assets, and 3D files.
  styles/             Global CSS and Tailwind theme tokens.
  lib/                Shared helpers for content, images, nav state, and utilities.
  dev/                Development-only overlays and tooling UI.

public/               Static public assets.
scripts/              Verification and image optimization scripts.
tests/                Node test files.
plans/                Repo-local planning notes.
```

Key config files:

- `astro.config.mjs` configures Astro, React, Markdoc, sitemap, local fonts, Tailwind, and static output.
- `markdoc.config.ts` defines custom MDOC nodes and tags such as figures, sidenotes, accordions, image pairs, marquees, code blocks, refs, and Lottie embeds.
- `src/content.config.ts` defines the `notes` and `caseStudies` content collections.

## Running Locally

Use `pnpm`; the repo pins `pnpm@10.33.0` in `package.json`.

```sh
pnpm install
pnpm dev
```

Astro serves the site at `http://localhost:4321` by default.
Open [Glide](http://localhost:4321/__glide/) on the same dev server to edit the site visually.
Glide saves edits directly to source files.

Useful commands:

```sh
pnpm run build          # build the site without rewriting source images
pnpm run build:astro    # same build, used by content verification
pnpm images             # explicitly convert source images and rewrite references
pnpm run preview        # preview the production build locally
pnpm run verify:changed # focused verification for narrow changes
pnpm run verify:content # content, Markdoc, and routing verification
pnpm run check          # Biome checks
```

### Publishing images

Keep draft artwork outside `public/` and the published folders listed in
`src/lib/imageAssets.ts`. Add a folder to that list when publishing its article.
Run `pnpm verify:content` to check the built pages, social images and excluded originals.

`pnpm images` replaces source images when a smaller WebP is available. It updates
references before removing the original. Save a copy of any original you need to keep.
Resolve same-name WebP conflicts before running the command.
