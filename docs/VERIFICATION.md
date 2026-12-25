# Verification Report — Surface & Light Lab

Run on 2026-12-25 against branch `main`, production build served locally at `http://127.0.0.1:4173` with SPA fallback and driven by headless Google Chrome (`/usr/bin/google-chrome`) through `playwright-core`. The machine-readable log is in [`verification-report.json`](./verification-report.json).

## Summary

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | 0 errors (exit 0) |
| Unit tests | `npm test` | 1 file, 35 / 35 tests passed |
| Production build | `npm run build` | Succeeded — `dist/index.html` 2.57 kB, CSS 38.27 kB (gzip 8.20 kB), JS 361.54 kB (gzip 113.22 kB) |
| Browser verification | `node scripts/verify.mjs` | 27 / 27 checks passed (exit 0) |
| Config | `vercel.json` parsed | Valid JSON, keeps SPA rewrites for `/`, `/zh`, `/zh/` |

## 1. TypeScript

```
$ npx tsc --noEmit
tsc exit=0
```

`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters` and `noFallthroughCasesInSwitch` are all enabled in `tsconfig.json`.

## 2. Unit tests (`npm test` / Vitest)

```
Test Files  1 passed (1)
     Tests  35 passed (35)
```

Coverage highlights (`tests/core.test.ts`):

- Light direction → shadow direction for 0° / 90° / 180° / 270°, opposite-vector symmetry, higher light stretches and fades the ambient shadow.
- Multi-layer shadows: requested layer counts (4, 6, default), blur grows monotonically with elevation, offset/blur roughly double per layer with falling opacity, tint colour applied.
- Dark-mode surfaces: OKLCH lightness increases with level, rim alpha increases and stays bounded, light-vs-dark shadow opacity, all presets × levels × modes produce 4 layers and CSS.
- Colour: hex → OKLCH → hex round-trips within ±2 per channel, accent red at ≈ 0.586 / 0.222 / 17.6, white L = 1 and black L = 0, gamut mapping by chroma reduction stays valid.
- Contrast: WCAG black/white = 21:1, known pairs (#767676 on white ≈ 4.54:1, blue on white ≈ 8.59:1), APCA black on white = +106, white on black < −100, identical colours → 0, alpha compositing.
- URL state: default round-trip, fully modified state round-trip for all eight labs, leading `?`, malformed/missing/out-of-range values fall back or clamp without throwing, defaults are not mutated.
- Exports: CSS custom properties + light/dark blocks + glass + usage; Tailwind v4 `@theme` with `--shadow-elevation-1…5`; DTCG tokens JSON parses with light/dark sets and `$type: "shadow"`; SVG filter snippet contains `feTurbulence`, `feDisplacementMap`, `feGaussianBlur`, CSS usage and `@supports not` fallback.

## 3. Browser verification (`scripts/verify.mjs`)

The script builds nothing itself: run `npm run build` first, then `npm run verify:browser` (or `node scripts/verify.mjs`). It serves `dist/` on port 4173, runs headless Chrome and writes screenshots to `docs/screenshots/`.

### Render matrix — all passed

Routes `/`, `/zh`, `/zh/` × theme light/dark × viewport 1440×900 and 390×844 (12 combinations):

| Check | Result |
| --- | --- |
| HTTP status 200, all 8 lab sections present | Pass (12/12) |
| `<html lang>` = `en` on `/`, `zh-CN` on `/zh` and `/zh/` | Pass (12/12) |
| `data-theme` matches requested theme (via `localStorage` + boot script) | Pass (12/12) |
| No horizontal overflow (`scrollWidth − innerWidth` ≤ 1 px) | Pass (12/12) |
| 0 console errors/warnings, 0 page errors, 0 failed requests, 0 HTTP ≥ 400 | Pass (12/12) |

Screenshots saved under `docs/screenshots/`:

- `en_light_desktop.png`, `en_dark_desktop.png`, `en_light_mobile.png`, `en_dark_mobile.png`
- `zh_light_desktop.png`, `zh_dark_desktop.png`, `zh_light_mobile.png`, `zh_dark_mobile.png`
- plus full-page captures (`*_full.png`), the 360 px drawer capture (`zh_light_mobile360_drawer.png`) and a rendered PNG specimen card (`specimen-card_zh.png`).

### Functional checks — all passed

| Check | Result |
| --- | --- |
| Theme toggle flips `data-theme`, persists to `localStorage` | Pass |
| Language switch changes URL to `/zh/` without reload, updates `lang`, preserves lab state (angle 210°, level L4) | Pass |
| Export buttons copy non-empty output (CSS, Tailwind v4, JSON, SVG filter, share URL) | Pass — 3645 / 3069 / 11253 / 2310 / 268 chars |
| Share URL restores exact state on `/zh/` and on `/` after navigation | Pass |
| PNG specimen card downloads a non-empty image | Pass — 139 798 bytes |
| Tokens JSON download parses as valid DTCG JSON with elevation set | Pass — 11 265 bytes |
| No console errors / page errors / failed requests during the functional flow | Pass |
| 360 px viewport: no horizontal overflow; mobile drawer opens and closes (Escape) | Pass |
| `vercel.json` valid and rewrites `/`, `/zh`, `/zh/` | Pass |

### Visual review and fixes

Screenshots were inspected after each pass. Issues found and fixed:

1. **Mobile horizontal overflow (40–70 px)** at 390/360 px caused by grid children growing to min-content (`Lab 5`) and a nowrap annotation note (`Lab 7`). Fixed with `min-width: 0` on specimen grid children, `max-width: 100%` on segmented controls, and a wrapping annotation class.
2. **Share URL path** was captured from `/` before switching language. `buildShareUrl` now takes the active language path (`/` or `/zh/`).
3. **Lab 8 split view** squeezed the mini-app window at 1440 px; light/dark stages are now stacked full-width so the stage reads cleanly at every size.
4. **Annotation overlap in Lab 1** (contact/ambient/shadow-direction tags) repositioned; **Lab 4** rim callout moved to the header row and L readouts inside cards; **Lab 5** comparison bar simplified.
5. **PNG specimen card** parameter rows overlapped the glass swatch; row spacing fixed.

## 4. Known limitations

- The APCA Lc implementation uses the published APCA-W3 0.1.9 constants and formula for sRGB inputs; it is not a drop-in replacement for the reference JS package.
- The Lab 6 contrast readout is computed on a canvas-sampled average of the panel region, blended toward the scene average as blur grows. It models blur + saturation + scrim, not the browser's exact per-pixel backdrop blur, so small differences from a screenshot-based measurement are expected.
- SVG filters inside `backdrop-filter` work in Chromium only; Safari and Firefox receive the frosted blur + specular border fallback and a localised note (feature-detected at runtime). Headless Chrome in this run reported the native refraction path as active.
- The PNG specimen card renders with system fonts (`fontconfig` on this Linux machine supplied the CJK glyphs visible in `specimen-card_zh.png`); other machines use their own PingFang / YaHei / Noto Sans SC fallbacks.
- `hreflang` and canonical URLs use the placeholder origin `https://surface-light-lab.vercel.app` in `index.html`; canonical is updated at runtime to the current origin. Update the static `<link>` tags if the deployment domain differs.
- Style presets labelled Apple / Linear / Stripe / Notion are our own approximations, not official design tokens.
- Browser verification was run in headless Google Chrome only (plus jsdom for unit tests); Safari and Firefox were not executed in this environment.

---

## Phase 1 — Visual craft upgrade (2026-12-25)

Phase 1 (WP1–WP7) was re-verified end to end on the commit that follows `6466ee1`:

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | 0 errors |
| Unit tests | `npm test` | 39 / 39 tests pass (2 files) |
| Production build | `npm run build` | succeeds; react and backend chunks split, no chunk-size warning |
| Browser verification | `npm run verify:browser` | 27 / 27 checks pass (export suite exercised via its tab index) |
| Geometry & optics audit | `npm run audit:geometry` | 54 / 54 checks pass — `docs/phase1-geometry-report.json` |
| Phase 1 captures | `node scripts/capture-phase1.mjs` | 56 screenshots in `docs/screenshots/phase1/` |

What the geometry audit asserts across 1440 (EN light, ZH dark, EN dark, ZH light), 768 (EN, ZH) and 390 (EN light, ZH dark):

- 0 label–label overlaps (>1 px²), 0 absolute labels overlapping specimen text (>4 px²), 0 labels clipped by an overflow-hidden ancestor, 0 labels outside the viewport, `scrollWidth === clientWidth`.
- Every `DimLine` endpoint matches its `data-measure-from` / `data-measure-to` attributes and the referenced specimen edge within 2px.
- Hero L0 / L2 / L4 tags share the same class, border, background, font size and vertical offset; the hero specimen is visible at 390×844.
- Dark theme: every opaque `[data-specimen]` surface clears 1.25:1 contrast against its stage.
- Lab 7: liquid panel computed `backdrop-filter` references the lens filter, the filter contains 3 `feDisplacementMap` passes, 1 `feSpecularLighting` and a generated SDF map image (>2 000 chars); frosted and liquid panels differ at the pixel level (mean absolute difference 12.2 at 1440).

Implementation notes, research sources and before/after pairs are in [`upgrade-phase1-notes.md`](./upgrade-phase1-notes.md).

---

## Phase 2 — Engineering depth (2026-12-25)

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | 0 errors |
| Unit tests | `npm test` | 41 / 41 pass (2 files) |
| Production build | `npm run build` | succeeds, no chunk-size warning |
| Browser verification | `npm run verify:browser` | 27 / 27 |
| Geometry & optics audit | `npm run audit:geometry` | 54 / 54 |
| Phase 2 audit | `npm run audit:phase2` | 38 / 38 → `docs/phase2-audit-report.json` |
| Phase 2 captures | `node scripts/capture-phase2.mjs` | 40 screenshots in `docs/screenshots/phase2/` |

`audit:phase2` covers: per-lab before/after contrast (one toggle, `after` default, click → `before` with a pixel diff > 2 on the specimen crop or a recipe style change, second click restores, `location.search` untouched); dark Lab 2 shadow band readable on the matte (≥ 1.15:1); live filter and SVG export both carry `feImage` + 3 `feDisplacementMap` + `feSpecularLighting` and no turbulence in the refraction filter; Lab 7 status sits under the liquid panel and names it; Lab 7 prose no longer describes a noise map; export CSS never splits an `oklch()` / `rgba()` token across lines; share-URL keys remain the original 36 with `v=1`.

Notes, research sources and the honest limits list are in [`upgrade-phase2-notes.md`](./upgrade-phase2-notes.md).
