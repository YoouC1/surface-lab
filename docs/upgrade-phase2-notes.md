# Phase 2 — Engineering Depth & Subtractive Contrasts (Notes)

Date: 2026-12-25 · Branch: `main` · Base: `ad1e06b` · Scope: WP0–WP5 of `upgrade-phase2-engineering-depth.md`. Phase 3 (`?recipe=` hydration, Amplify redeploy) was not started.

## Research log (AnySearch, before implementing)

Each frontier technique was researched with the configured AnySearch MCP endpoint before it was implemented.

| Technique / WP | Query | Primary source(s) and the sentence that shaped the implementation |
| --- | --- | --- |
| Paint cost, animation recipe (WP3.1–3.2) | "animate box-shadow performance paint opacity pseudo element Tobias Ahlin" | [Tobias Ahlin — How to animate box-shadow with silky smooth performance](https://tobiasahlin.com/blog/how-to-animate-box-shadow/) — animate the opacity of a pre-painted shadow pseudo-element, never `box-shadow` itself. [Josh W. Comeau — Designing Beautiful Shadows in CSS](https://www.joshwcomeau.com/css/designing-shadows/) — layered shadows cost proportionally more raster work (his caveat: mainly older, inexpensive phones). [web.dev — Simplify paint complexity](https://web.dev/articles/simplify-paint-complexity-and-reduce-paint-areas) — only `transform` and `opacity` avoid paint. |
| Backdrop-filter cost (WP3.3) | "backdrop-filter blur cost pixels read capture area scroll container" | [Will Chan — Backdrop Blur Belongs in the Chrome, Never in the Scroll Container](https://www.willchan.me/blog/css-for-systems-that-are-slow-to-paint) — blur is priced by pixels *read*; Chromium grows the capture by ≈ 3× the blur radius per side (author's approximation). [MDN — backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter) — a parent with `opacity < 1`, `filter`, `mask` or its own `backdrop-filter` becomes a backdrop root and clips the effect. |
| Reduced transparency (WP3.5) | "prefers-reduced-transparency CSS media feature glass fallback" | [MDN — prefers-reduced-transparency](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency) · [Chrome for Developers — CSS prefers-reduced-transparency](https://developer.chrome.com/blog/css-prefers-reduced-transparency) — detect the OS preference and fall back to an opaque surface. |
| Production elevation teardowns (WP3.4) | (carried over from Phase 1 research) | [Atlassian Design — Elevation](https://atlassian.design/foundations/elevation) — dark elevations rely on lighter surfaces because shadows are hard to see. [Persona Design System — Elevation](https://pds.withpersona.com/foundations/elevation/) — tokens are stacks of 2–3 layers and one step changes shadow colour. |
| SDF lens export (WP4) | (Phase 1 research) | [kube.io — Liquid Glass in the Browser](https://kube.io/blog/liquid-glass-css-svg) · [defx.de — liquid glass](https://defx.de/notes/liquid-glass/) · [MDN — feDisplacementMap](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feDisplacementMap). |

No millisecond numbers are invented: the Lab 2 probe prints only what it measures in the visitor's browser (frame deltas from `requestAnimationFrame`, sample count shown), and every other number on the page is either computed from the current state or attributed to its cited source.

## WP0 — verified leftovers closed

- **D1 prose/export/reference truth.** Lab 7's second paragraph (EN + ZH) now describes the rounded-rect SDF displacement map (R/G = x/y displacement, B = bevel height), three-pass chromatic dispersion and a specular rim. Export copy and the Filter Effects reference note no longer say turbulence drives the refraction. Turbulence remains only for grain.
- **D2 status placement.** The live status moved inside the liquid panel's caption column and now names it (“Liquid panel · SDF displacement map active…” / “液态面板 · SDF 置换贴图已生效…”), with an engine-aware fallback string.
- **D4 token-safe code.** `.codeblock pre` and the export pane use `white-space: pre` with a thin visible horizontal scrollbar, so values such as `oklch(0.18 0.06 250)` or `rgba(0, 0, 0, 0.084)` are never split; the Phase 2 audit walks DOM ranges to confirm zero broken value tokens.
- **D5 dark Lab 2.** In dark theme each Lab 2 specimen stage gets a lighter shadow matte (`oklch(0.62 0.004 270)`) behind the card so the cast shadow is readable; the card still keeps its `oklch(0.30)` fill + rim and passes the 1.25:1 fill-vs-stage gate. Measured shadow band contrast vs matte at 1440 dark: naive **4.54:1**, layered **4.73:1** (was ≈ 1.02:1 vs stage in Phase 1).
- D6 (sticky-bar capture artifact) was intentionally not “fixed”.

## WP1–WP2 — one shared subtractive contrast per lab

`ContrastRow` (built on `ContrastToggle` in `src/components/ui.tsx`) is one quiet mono text button showing the current state (`after` / `before` in the plate language) plus one `AnnoLabel` naming what changed. Local React state only — **no share-URL keys were added**; `STATE_VERSION` is still `'1'` and the 36 keys are byte-identical. Every specimen carries `data-contrast="before|after"` and every control `data-contrast-toggle`.

| Lab | Before (one click) | After (default) |
| --- | --- | --- |
| 1 Light | One generic blurred shadow at the same offset | Contact + ambient layers, both driven by the light |
| 2 Layers | Physical card collapses to the naive one-layer shadow | Four-layer exponential stack (side-by-side stays) |
| 3 Elevation | One hand-picked shadow + fixed surface for every level; extent annotation hidden | Named L0–L5 recipe with the anchored extent dimension |
| 4 Dark depth | Inverted light-mode black shadow, no lightness step, no rim or hairline | Lightness step + 1px top rim + hairline |
| 5 Colour | Pure black shadow on the tinted specimen | OKLCH tint from the backdrop |
| 6 Blur & scrim | Scrim forced to 0%, blur unchanged (readouts recompute) | Current scrim |
| 7 Refraction | Liquid panel rendered as frosted only | SDF lens + chromatic dispersion + specular rim |
| 8 Stage | Every surface gets an unrelated shadow (mixed offset, blur, opacity) | One named elevation scale, one light direction |

## WP3 — measurable engineering depth (inside existing plates)

- **Lab 2 — paint probe & animation recipe.** A quiet `PaintProbe` animates `box-shadow` for 25 frames and then cross-fades the opacity of a pre-painted shadow layer for 25 frames, printing both frame depths labelled “measured in this browser · 25 frames each”. Next to it: the Ahlin recipe snippet (pseudo-element + `opacity` transition, never `box-shadow`) and the Comeau 5-layer caveat attributed to him and to older phones.
- **Lab 6 — cost of blur.** A red annotation prints the sampled-region arithmetic for the current panel: `reads ≈ (w + 6·blur) × (h + 6·blur)` px, labelled as Chromium's ≈ 3× radius per side approximation (Will Chan, 2026), with one sentence on backdrop roots (MDN).
- **Lab 4 — production teardown.** One annotated sentence on Atlassian's lighter dark surfaces and Persona's stacked tokens / colour-step material change.
- **Lab 6 / Lab 7 — reduced transparency.** `useMediaQuery('(prefers-reduced-transparency: reduce)')` switches the glass panel / both Lab 7 panels to an opaque specimen surface (no backdrop blur) and states that in the caption.
- **References** extended (EN + ZH notes) with Will Chan, MDN backdrop-filter, Tobias Ahlin, Josh Comeau, web.dev paint, Atlassian, Persona, MDN prefers-reduced-transparency and MDN feDisplacementMap.

## WP4 — export matches the on-screen lens

- New pure module `src/core/lens.ts`: `computeLensMap` (rounded-rect SDF, convex bevel, R/G displacement around 0.5, B height) and a dependency-free PNG encoder (stored deflate blocks + CRC32/Adler32), so the map is a deterministic `data:image/png;base64,…` in both the browser and Vitest/jsdom — no canvas required.
- Lab 7 now consumes `buildLensMapDataUrl` (same generator), and `generateSvgFilter` emits the identical graph: embedded `feImage` (documented canonical size **160×100**, stretched by `preserveAspectRatio="none"`), three `feDisplacementMap` passes at scale × 1.08 / 1.00 / 0.92, per-channel `feColorMatrix`, `feBlend` screen recombination, blur, and `feSpecularLighting` lit from the map's blue channel. The exported id stays `sl-liquid-refraction`; `sl-glass-grain` is the only filter that uses `feTurbulence`.
- `tests/core.test.ts` updated: the SVG test now requires `feImage`, three `feDisplacementMap`, `feSpecularLighting` and forbids `feTurbulence` inside the refraction filter (grain allowed in the grain filter); two new tests cover the lens map PNG header/dimensions, determinism and neutral-centre/rim-bevelled pixels. 39 → 41 tests.

## Verification (all green on this commit)

| Gate | Result |
| --- | --- |
| `npx tsc --noEmit` | 0 errors |
| `npm test` | 41 / 41 pass (2 files) |
| `npm run build` | succeeds, no chunk-size warning |
| `npm run verify:browser` | 27 / 27 |
| `npm run audit:geometry` | 54 / 54 (Phase 1 gates intact, now with the contrast rows in place) |
| `npm run audit:phase2` | 38 / 38 → `docs/phase2-audit-report.json` |

`audit:phase2` checks, across EN light 1440, ZH dark 1440 and EN light 390: one `[data-contrast-toggle]` per lab, default `after`, click → `before` (pixel diff > 2 on the specimen crop **or** a computed-style recipe change), second click → `after` with the crop restored (diff < 1), `location.search` untouched; dark Lab 2 shadow band ≥ 1.15:1 on the matte; live filter & SVG export each contain `feImage` + 3 `feDisplacementMap` + `feSpecularLighting` with zero turbulence in the refraction filter; status under the liquid panel; prose truth in both languages; zero split value tokens in the export CSS pane; the 36 share-URL keys unchanged.

## Screenshots

`docs/screenshots/phase2/` (40 images): every lab in the **after** and **before** state in light and dark at 1440 (`lab-1_light_after.png` … `lab-8_dark_before.png`), `en_light_1440_top.png`, and mobile contrast pairs for Labs 1, 6 and 7 at 390 (`lab-1_light_390_after.png` / `_before.png`, …). Phase 1 screenshots were left untouched.

| Section | After (default) | Before (one click) |
| --- | --- | --- |
| Lab 1 · light | `phase2/lab-1_light_after.png` | `phase2/lab-1_light_before.png` |
| Lab 2 · dark (matte) | `phase2/lab-2_dark_after.png` | `phase2/lab-2_dark_before.png` |
| Lab 4 · dark | `phase2/lab-4_dark_after.png` | `phase2/lab-4_dark_before.png` |
| Lab 7 · dark | `phase2/lab-7_dark_after.png` | `phase2/lab-7_dark_before.png` |
| Lab 8 · light | `phase2/lab-8_light_after.png` | `phase2/lab-8_light_before.png` |

## Not done / limits (honest list)

- Paint probe numbers are device- and load-dependent; on a fast desktop both recipes sit at the display refresh (≈ 16.7 ms/frame), so the probe may show no gap there. It prints only what it measured, with the frame count; it is a teaching probe, not a benchmark.
- The exported lens map is embedded at a canonical 160×100 resolution (≈ a few KB as a PNG data URL); very large panels should regenerate it at panel size — the export comment says so.
- The Lab 8 mini-app uses the frosted blur for its glass surfaces, not the SDF lens (unchanged from Phase 1; the lens claim applies to Lab 7 and the SVG export).
- `prefers-reduced-transparency` is honoured in Lab 6 and Lab 7 only; the sticky mobile bar keeps its 96% page colour background.
- Phase 3 items (`?recipe=` share hydration, Amplify redeploy) were explicitly out of scope and are untouched.
