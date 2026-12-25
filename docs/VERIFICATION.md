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
