# CAPY_BRIEF — Surface & Light Lab (界面光影与层级实验室)

Build **Surface & Light Lab**, a bilingual (English / 中文), immersive, interactive long-form essay about how interfaces create depth — light, shadow, elevation, dark-mode surfaces, coloured shadows, backdrop blur and glass refraction — with **8 embedded, tactile, 60fps labs** and a **take-away export suite** that turns what the reader learns into production-ready CSS, Tailwind v4 tokens, design-token JSON, SVG filters, shareable links and PNG specimen cards.

The experience should feel like a beautifully typeset design-engineering book you can touch: generous whitespace, monochrome paper surfaces, and **one bright red** used only for live technical annotations (measurement guides, light vectors, readouts). Think of the craft level of the best interactive design essays on the web (e.g. the typography notes at cuvii.dev) — but on our own topic, with our own copy, our own visuals, and export features those essays do not have. **Do not copy text, images, code or assets from any other site.**

---

## 0. Ground rules

- Project directory: `/workspace/surface-lab` (git repo, branch `main`, initial scaffold commit already made).
- Read `AGENTS.md` for engineering standards. They are mandatory.
- Stack: Vite + React + TypeScript (strict) + Tailwind CSS v4 + Vitest. npm.
- Zero TypeScript errors, zero build errors, zero console/page errors.
- Do **not** start or use `mihomo` or any proxy. Do not kill processes you did not start.
- Do **not** push to GitHub and do not deploy. Leave clean local commits on `main`; publishing and deployment are handled afterwards by the coordinator.
- Work autonomously end to end. Finish with a verification report (`docs/VERIFICATION.md`).

Suggested phases (commit after each):

1. `chore: scaffold Vite + React + TS + Tailwind v4 + Vitest`
2. `feat: design tokens, theme, layout shell, sidebar TOC, i18n routing`
3. `feat: shadow/elevation/colour math core + unit tests`
4. `feat: labs 1–4`
5. `feat: labs 5–8`
6. `feat: export suite (CSS, Tailwind, JSON tokens, SVG, share URL, PNG)`
7. `feat: Chinese copy, hreflang, language switch preserving state`
8. `test: browser verification, fixes, polish`
9. `docs: bilingual README and verification report`

---

## 1. Visual aesthetic & layout

### Layout
- **Fixed left sidebar** (~240–272px on desktop) containing:
  - Product mark: "Surface & Light Lab" / "界面光影与层级实验室".
  - **Chapter table of contents** (Intro, Labs 1–8, Export, References) with a subtle active pill that follows scroll position (IntersectionObserver scroll-spy), smooth-scroll on click, and keyboard focus states.
  - **EN / 中文** language switcher.
  - **Light / Dark** theme toggle (persist in `localStorage`, respect `prefers-color-scheme` on first visit, no flash of wrong theme — inline boot script in `index.html`).
  - **"Export Workbench"** jump link.
- **Centered scrollable essay column**: prose `max-w-[740px]`; interactive specimen frames may break out to `max-w-[920px]`, centered on the same axis. Generous vertical rhythm between sections.
- Below ~1024px: sidebar becomes a sticky top bar with a drawer/menu for the TOC; specimen frames go full width with padding; controls stack under the specimen.

### Colour & surfaces
- Define all surfaces in **OKLCH** as CSS custom properties, e.g.:
  - Light: page `oklch(0.985 0.002 90)`, paper `oklch(1 0 0)`, subtle `oklch(0.965 0.003 90)`, hairline `oklch(0.90 0.003 90)`, text `oklch(0.20 0.005 90)`, muted text `oklch(0.50 0.005 90)`.
  - Dark: page `oklch(0.16 0.004 270)`, paper `oklch(0.20 0.004 270)`, raised steps increasing in lightness, hairline `oklch(0.30 0.004 270)`, text `oklch(0.93 0.003 270)`.
- **One accent: bright red** `#e11d48` (≈ `oklch(0.586 0.222 17.6)`), with a slightly lighter variant for dark mode. Use it **exclusively** for live technical annotations:
  - dotted/dashed measurement guides and dimension lines,
  - light-angle vectors and light-source markers,
  - pixel / elevation / angle readouts,
  - contrast callouts,
  - layer-breakdown badges.
  Do **not** use the red for buttons, links, headings or decoration. Active TOC pill and controls stay monochrome.
- Annotation overlays are drawn with SVG (or absolutely positioned elements) on top of specimens, with small monospace/tabular labels.

### Typography
- Latin: a high-quality system/serif-or-sans pairing is fine; prefer a crisp sans for UI and an editorial feel for prose. Use system font stacks or self-hosted fonts only (no runtime dependency on blocked font CDNs).
- Chinese: `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", sans-serif`.
- Tabular numerals for all numeric readouts. Code blocks in a monospace stack with a copy button.

---

## 2. True bilingual support

- Routes: **English at `/`**, **Chinese at `/zh/`** (also accept `/zh`). `vercel.json` already rewrites these to `index.html`.
- `<html lang>` updates (`en` / `zh-CN`); `document.title` and meta description localised.
- `hreflang` alternates in `<head>`: `en`, `zh-CN`, `x-default` → `/`. Update canonical on route change.
- **Instant in-page language switcher**: switching language changes the URL (via History API, no reload) and **preserves every interactive parameter** (all lab states, theme, scroll position / current chapter).
- All copy — headings, prose, control labels, tooltips, preset names, export labels, toasts, aria-labels — lives in typed dictionaries (`src/i18n/en.ts`, `src/i18n/zh.ts`) with a shared type so a missing key is a TypeScript error.
- Chinese copy must be **natural, idiomatic design-engineering Chinese**, not literal translation. Examples of tone: "阴影不是装饰，而是光的证据。", "层级越高，阴影越散、越淡、越远。", "在深色界面上，黑色阴影几乎看不见——高度要靠表面变亮来表达。"
- Numbers/units formatted consistently; Chinese uses full-width punctuation where appropriate.

---

## 3. Core math (pure, tested modules in `src/core/`)

Implement framework-free, deterministic functions:

- `lightToShadow({ angleDeg, height, distance, softness, intensity })` → offsets, blur, spread for contact and ambient layers. Light angle is the direction **from** the object **to** the light; shadow offset points away from the light.
- `multiLayerShadow({ elevation, layers = 4, hue?, chroma?, ... })` → array of layers with exponentially increasing offset/blur (e.g. blur ≈ base × 2^i) and decreasing opacity, plus a serializer to `box-shadow` CSS.
- `elevationScale(level 0–5, mode 'light' | 'dark', preset)` → shadow layers + surface tokens per level.
- `darkSurface(level)` → OKLCH lightness step, rim-light alpha, hairline alpha.
- Colour helpers: hex ↔ OKLCH conversion (implement sRGB ↔ OKLab yourself, with correct gamma; or use a tiny well-known library), gamut clamping by reducing chroma.
- Contrast: **WCAG 2.x** relative-luminance contrast ratio, and **APCA** (APCA-W3 0.1.9 constants) Lc value, computed over the *composited* colour behind text (backdrop colour × scrim × blur approximation — document the approximation).
- URL state: `encodeState(state)` / `decodeState(query)` with validation, clamping, defaults and versioning (`v=1`); unknown/invalid values fall back to defaults without throwing.
- Export generators: CSS, Tailwind v4 `@theme`, tokens JSON (W3C Design Tokens format `$type: "shadow"`), SVG filter snippet.

Unit tests (Vitest) must cover: light direction → shadow direction for 0/90/180/270°, monotonic growth of blur with elevation, layer counts, dark-mode surface lightness increasing with level, OKLCH round-trips within tolerance, WCAG ratios for known pairs (black/white = 21:1), APCA sanity (black on white ≈ +106), URL encode→decode round-trip for every lab, and graceful handling of malformed query strings.

---

## 4. The 8 embedded interactive labs

Every lab: tactile controls (sliders with drag + keyboard arrows, toggles, segmented controls, drag handles), **presets** including **Apple / Linear / Stripe / Notion**-inspired styles (label them as "inspired by" style presets; values are our own approximations), **live red technical overlays**, a live code readout, reset button, and full keyboard/screen-reader accessibility. All labs share one global state store so the Export Workbench and share URL reflect the current settings.

1. **Light Source & Shadow Anatomy (光源与阴影解剖)**
   - A specimen card on a surface; a **draggable 2D light orb** around it (pointer + arrow keys), plus sliders for **angle**, **height/elevation**, **softness**, **intensity**.
   - Decompose the shadow into **contact shadow** (tight, dark, close) and **ambient shadow** (wide, soft, far), each toggleable.
   - Red dotted geometry: vector from card to light, angle arc with degree readout, shadow direction arrow, offset dimension lines with px labels.

2. **Single-Layer vs Multi-Layer Shadows (单层阴影 vs 多层阴影)**
   - Side-by-side: naive 1-layer shadow vs physically-plausible 4-layer exponential shadow, same perceived elevation.
   - **Live layer inspector**: hover/click a layer badge to isolate that layer; red badges list each layer's `offset / blur / spread / opacity`; a stacked "exploded" view showing layers separately.
   - Elevation slider drives both.

3. **Elevation Scale 0–5 (层级刻度 0–5)**
   - Levels 0–5 applied to real components: **Card, Dropdown, Popover, Modal, Toast**.
   - Product presets (Apple / Linear / Stripe / Notion inspired) change the scale's character (crisp vs soft vs tinted).
   - Red annotations show each level's elevation number and shadow extent.

4. **Dark-Mode Depth & Rim Light (暗色模式的深度与边缘高光)**
   - Demonstrates that black shadows nearly vanish on dark surfaces.
   - Controls: surface **lightness stepping** per level (OKLCH L), **1px top highlight rim** intensity, **inner hairline stroke**, optional shadow.
   - Side-by-side light vs dark; red callouts point at the rim light and show surface L values.

5. **Coloured OKLCH Shadows (OKLCH 彩色阴影)**
   - Compare pure black shadows vs **hue-tinted OKLCH shadows** (hue + chroma controls, optional "derive hue from background").
   - Backdrops: **white, warm paper, brand-tinted, dark**.
   - Red labels show the shadow colour in OKLCH.

6. **Backdrop Blur & Scrim Readability (背景模糊与遮罩可读性)**
   - A **draggable glass panel** with sample text over selectable backdrops: high-contrast stripes/checker, colourful gradient, and a photographic-style image (generate procedurally or bundle a permissively licensed/own image).
   - Controls: **blur radius**, **saturate**, **scrim opacity**, scrim colour (light/dark).
   - **Live WCAG contrast ratio and APCA Lc readout** for the text over the composited background, with pass/fail callouts in red annotations. Show the sampled region.

7. **Glass & Refraction Optics (毛玻璃与折射光学)**
   - Side-by-side **Frosted Glass** vs **Liquid Glass**.
   - Liquid glass uses an SVG filter: `feTurbulence`/`feImage` displacement map → `feDisplacementMap` → optional `feGaussianBlur`, with a **refraction/displacement scale slider**, edge lensing, **specular border** highlight, **grain** overlay (SVG noise).
   - **Graceful fallback**: feature-detect `backdrop-filter: url(#…)` support (Chromium supports SVG backdrop filters; Safari/Firefox largely do not) and fall back to frosted blur + specular border; show a small note when fallback is active. Never render broken/blank glass.

8. **Unified Component Stage & Export Workbench (组件舞台与导出工作台)**
   - A live **mini-app UI**: sidebar, cards, command palette, modal, toast — shown in **Light and Dark** (side-by-side or toggle).
   - Applies the chosen elevation scale, shadow tint, dark-mode rim, and glass settings globally.
   - Hosts the **Export Suite** (section 5).

---

## 5. Take-away Export Suite

All exports reflect the **current live state**. Each action gives clear feedback (copied ✓ toast, localised).

- **Copy CSS**: `box-shadow` (multi-layer), `backdrop-filter` / `-webkit-backdrop-filter`, and CSS custom properties for surfaces/elevation.
- **Copy Tailwind v4**: `@theme` variables (e.g. `--shadow-elevation-1 … --shadow-elevation-5`, `--color-surface-*`) plus example utility usage.
- **Copy / Download Design Tokens JSON**: light + dark sets, W3C Design Tokens Community Group format.
- **Copy SVG refraction filter snippet**: the `<svg><filter>` definition + CSS usage + fallback.
- **Copy shareable preset URL**: full state encoded in URL query params (compact, stable key names, versioned), restored exactly on load for both `/` and `/zh/`.
- **Export PNG Specimen Card**: render on `<canvas>` at high resolution (e.g. 1600×900 or 2× scale) a share-ready card showing the specimen, key parameters, red annotations and the product name/URL; download as PNG. Must work in light and dark, and render CJK text correctly in Chinese mode.

Use `navigator.clipboard.writeText` with a fallback (`document.execCommand('copy')`) and handle failures without throwing to the console.

---

## 6. Content outline (write original copy in both languages)

- Intro: why depth matters; light as the source of truth for shadows.
- One chapter per lab (short, precise prose + the embedded lab + a "takeaway" note).
- Export chapter.
- References: link to primary sources (e.g. CSS Backgrounds/Filter Effects specs, WCAG, APCA, OKLCH in CSS Color 4, Material elevation guidance) — links only, no copied text.

---

## 7. Performance & robustness

- Target 60fps during drags: update via `requestAnimationFrame`, use CSS variables for live values where possible, avoid re-rendering the whole essay on every pointer move.
- Lazy-mount heavy labs when near viewport if helpful.
- No external network requests at runtime (fonts, images, analytics) so nothing can fail or leak.
- Works in latest Chrome, Safari, Firefox; mobile touch dragging works (`touch-action` set appropriately on drag handles).

---

## 8. Quality & verification gate (must all pass)

Run and record outputs in `docs/VERIFICATION.md`:

1. `npx tsc --noEmit` — 0 errors.
2. `npm run build` — succeeds.
3. `npm test` — all Vitest tests pass.
4. Serve the production build (`npm run preview` or a static server with SPA fallback) and verify with headless Google Chrome (`/usr/bin/google-chrome`; Playwright may be installed as a dev dependency) :
   - `/`, `/zh`, `/zh/` render correctly with the right `lang`.
   - 0 console errors/warnings, 0 page errors, 0 failed requests.
   - Language switch preserves lab state; theme toggle works; share URL restores state after reload.
   - Each export button produces non-empty, valid output; PNG export downloads a non-empty image.
   - Desktop (1440px) and mobile (390px) screenshots of `/` and `/zh/` in light and dark — inspect them visually and fix any layout, overflow, contrast or annotation problems.
   - Save screenshots under `docs/screenshots/`.
5. `vercel.json` remains valid JSON and keeps SPA rewrites for `/`, `/zh`, `/zh/`.

## 9. Finish

- Write a polished **bilingual `README.md`**: what it is, features (8 labs, export suite), screenshots, tech stack, local development, testing, deployment notes (Vercel, static SPA), license (MIT).
- Ensure no absolute local paths (`/workspace`, `/home/box`) or secrets appear in committed files.
- Final commit on `main`. Report: commit SHAs, verification results, known limitations.
