# Site designs

Open the repository-root `elyx.json`. Designs here cover the Astro site, including `/garage`; the React islands live in `src/` and stay there.

The React previews use compiled Tailwind CSS. With the site's existing dependencies available, run `pnpm elyx:css` before previewing from a fresh checkout and again after CSS or utility classes change. The build writes the ignored `src/elyx/dist/preview.css` without building the site or running its data-loading routes.

The adapters in `src/elyx/` use local images or synthetic examples, not live GitHub, music, marketplace, or health data.
