# Shreyas's Personal Website
This is Shreyas Gupta's Personal website for sharing his writings, design case studies, experiments, and creative work alongside utilities like like garage sale and more. Prefer simple, focused implementations appropriate for a personal site.

## Stack and navigation
Astro (static), React, Tailwind CSS v4 (Vite plugin), Markdoc, Motion,
Biome, and TypeScript. See `package.json` and `pnpm-lock.yaml`
for dependency versions.

- `src/layouts/Document.astro` — shared document/app shell, global setup,
  and route-transition lifecycle.
- `src/layouts/Page.astro` — standard interior-page layout and content grid.
- `src/components/Navbar.astro` — shared navigation and route-change syncing.
- `src/styles/global.css` — global styles and shared `@theme` tokens.

## Project conventions
- Use `pnpm`.
- Keep planning artifacts in `plans/`; do not create or symlink root
  `plan.md`, even if general planning guidance requests it.
- Keep dev-only UI and helpers under `src/dev/`.
- Use `cn()` from the `cn` package for conditional or concatenated classes
  (`import { cn } from "cn"`); do not add a local wrapper.

## Design
- Read `DESIGN.md` before creating or modifying UI.
- Always start with Tailwind utilities in `class` or `className`. Use Tailwind
  variants for responsive layouts, interaction states, and nested selectors.
- Do not create one-off stylesheets or component `<style>` blocks. Reuse
  components for repeated patterns. If utilities cannot express a rule, scope
  it in `src/styles/global.css` and use Tailwind syntax where possible.
- Prefer Tailwind's spacing/sizing scale over arbitrary values.
  Round Figma/Paper measurements to the nearest scale value.
- Add semantic `@theme` tokens only for styles reused across components.
  One-off arbitrary colors are acceptable; promote them when reused.
- Prefer Motion for complex animations.

## Verification
- Skip verification scripts for read-only tasks.
- For narrow changes, start with `pnpm verify:changed`. Run additional tests for uncovered behavior.
- For Markdoc, content or routing changes, use `pnpm verify:content`, which includes an Astro build.
- Use `pnpm build:astro` unless image preprocessing is needed.
- Avoid repeating successful checks without a reason.

## UI changes
- Inspect the rendered DOM before structural styling changes or layout debugging. Astro and React boundaries can obscure the actual DOM structure.
- Diagnose layout issues using computed styles, element geometry, ancestor constraints and the CSS cascade as relevant.
- Prefer the built-in browser for visual inspection and interaction. `agent-browser` when more precise inspection or repeatable testing is needed.
- Verify affected layouts and interactions after changes. Report anything that could not be verified.
