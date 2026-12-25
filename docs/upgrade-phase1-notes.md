# Phase 1 — Visual Craft Upgrade Notes

Date: 2026-12-25 · Branch: `main` · Scope: WP1–WP7 of `upgrade-phase1-visual-craft.md`.

## Research log (AnySearch, before implementing)

Every frontier technique below was checked against current sources with the `search` tool on the configured AnySearch MCP endpoint before it was implemented. Queries and the sources that shaped the implementation:

| Technique | Query | Sources used |
| --- | --- | --- |
| Lens refraction with SDF displacement map + chromatic dispersion + `feSpecularLighting` | "SVG feDisplacementMap feImage displacement map liquid glass refraction chromatic dispersion feSpecularLighting backdrop-filter" | [kube.io — Liquid Glass in the Browser](https://kube.io/blog/liquid-glass-css-svg) (Snell refraction, convex/squircle height profiles, vector-field displacement map, normalization), [W3C SVG WG issue #1142](https://github.com/w3c/svgwg/issues/1142) (backdrop displacement map sizing), [defx.de — liquid glass notes](https://defx.de/notes/liquid-glass/) (cited in the brief; B-channel height + specular) |
| `text-wrap: pretty`, CJK punctuation trimming | "CSS text-wrap pretty CJK font-feature-settings halt hanging-punctuation browser support 2026" | [MDN text-wrap](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-wrap), [Chrome for Developers — text-wrap: balance](https://developer.chrome.com/docs/css-ui/css-text-wrap-balance), [Carmen Ansio — Editorial typography in CSS](https://www.carmenansio.com/articles/editorial-typography-css/) |
| Dark-mode elevation (tone + rim + hairline) | "dark mode elevation rim light inset 1px highlight surface lightness contrast OKLCH" | [Sean Geng — Dark mode elevation](https://seangeng.com/writing/dark-mode-elevation), [Atmos — dark mode glossary](https://atmos.style/glossary/dark-mode), [brainy.ink — dark mode color systems](https://brainy.ink/paper/dark-mode-color-systems) |
| OKLCH / `color-mix(in oklch, …)` surfaces and hairlines | (covered by CSS Color 4 reference in the brief) | [MDN color-mix](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix), [CSS Color Module Level 4](https://www.w3.org/TR/css-color-4/) |

Take-aways applied from the research:

- `backdrop-filter: url(#…)` is Chromium-only and `CSS.supports()` only proves the syntax parses (Firefox parses `url()` and then drops the whole filter). Lab 7 now gates on the engine (`navigator.userAgentData.brands` / UA) and keeps the frosted fallback.
- The lens map is a rounded-rect SDF with a convex bevel profile, normalised so R/G encode x/y displacement around a 0.5 neutral and B encodes bevel height. Displacement samples *inward* (convex lens). The map is generated on a canvas sized to the panel and rebuilt on resize via ResizeObserver.
- Chromatic dispersion is three `feDisplacementMap` passes (scale × 1.08 / 1.00 / 0.92), per-channel `feColorMatrix` isolation, recombined with `feBlend mode="screen"`, then blurred and combined with `feSpecularLighting` driven by the map's height channel.

## Work packages as implemented

**WP1 — Drafting annotation system**
- New `src/components/annotations.tsx`: `DimLine` (1px line, 4px perpendicular end ticks, extension lines, `data-measure-from/to` + `data-ref-from` attributes for the audit), `Leader` (1px leader + 2.2px target dot), `AnnoLabel`, `ExtensionLine`.
- Annotation CSS unified: one mono-10px label style, hairline box with 3px radius, plate-toned knockout. `.anno-chip` pills no longer appear inside figures.
- Hero: L0 / L2 / L4 tags share the exact same class, border, size and top offset; the elevation guide is a real horizontal `DimLine` with extension lines dropping from each card's bottom edge and the label centred on the line (no stretched `preserveAspectRatio="none"` SVG).
- Lab 1: labels live in fixed corner slots (light · top-left, θ · top-right, shadow direction · bottom-right, contact/ambient offsets · bottom-left); below 480px only the light marker stays inside the stage and all readouts move to a wrapped caption row beneath it. The light vector now has an arrowhead and the ambient offset has a `DimLine`.
- Lab 3: the dimension line is anchored to the measured card bottom (`getBoundingClientRect` relative to the stage) and runs to the shadow boundary, with extension lines; the level chips that duplicated the slider were removed.
- Lab 4: the squiggle was replaced by a `Leader` that ends on the L5 tile's top rim (measured from refs); the duplicate red L value inside the tile was removed.
- Lab 7: the lens label moved below the panel in normal flow; the status note wraps.
- Lab 8: L-badges sit inside the card corner with a 6px inset.

**WP2 — Specimen plates instead of dashboard frames**
- `.lab-frame` is now a plate: outer tray `oklch(0.955 0.003 90)` / dark `oklch(0.19 0.004 270)`, 16px radius, hairline border, no drop shadow. Page is `oklch(0.972 0.003 90)` / `oklch(0.15 0.004 270)`.
- The "● LIVE LAB / title … Reset" header bar is gone. Each plate ends with a figure caption (`Fig. 01 — …`) and a discreet underlined Reset at the right; captions are localised in EN and ZH.
- Graph-paper grids replaced by a 24px dot grid at ~20% ink.
- Export workbench is one appendix plate: left format index (01 CSS · 02 Tailwind v4 · 03 DTCG JSON · 04 SVG filter · 05 URL · 06 PNG) and one large code pane.
- Cloud gallery cards are specimen plates whose thumbnail uses `multiLayerShadow` from the recipe's own elevation/hue/blur; captions are a single truncated line `No. 01 · author · #slug · theme` with a title tooltip, and titles wrap with `text-wrap: balance`.

**WP3 — Dark-mode specimen legibility**
- `.specimen-surface` resolves to `oklch(0.30 0.004 270)` in dark mode against the `oklch(0.20 0.004 270)` stage, with a 1px top rim (`inset 0 1px 0 oklch(1 0 0 / .08)`) and inner hairline (`inset 0 0 0 1px oklch(1 0 0 / .04)`).
- Lab 1/2/3/4/5/8 specimens carry `data-specimen`; the geometry audit computes OKLCH→sRGB→WCAG contrast against the stage and gates at ≥ 1.25:1.

**WP4 — Typography & optical margins**
- Prose column 680px, body 17px / 1.75, `text-wrap: pretty`, `hanging-punctuation: first last`, `font-optical-sizing: auto`; Chinese prose 1.9 line-height with `font-feature-settings: "halt"` punctuation trimming.
- Lab 8 title shortened to "Unified Component Stage" / "统一组件舞台".

**WP5 — Mobile**
- The hero specimen is visible at 390px (compact card positions, same dimension line).
- Lab 1 readouts move to a caption row below 480px.
- Sticky mobile bar background raised to 96% page colour.

**WP6 — Code blocks**
- `.codeblock pre` and the export pane wrap long lines (`white-space: pre-wrap; overflow-wrap: anywhere`), so nothing is clipped mid-token.

**WP7 — Lab 07 visual truth**
- Real lens displacement map built from a rounded-rect SDF on a canvas sized to the panel (`buildLensMap`), fed to `<feImage>` → three `feDisplacementMap` passes → chromatic dispersion → blur → `feSpecularLighting` rim.
- A higher-frequency backdrop (14px grid, code-like bars, circles, dashed arcs) makes the bending visible.
- "Show displacement map" switch displays the generated R/G/B map on the liquid panel and a legend.

## Verification

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | 0 errors |
| `npm test` | 39 / 39 tests pass (2 files) |
| `npm run build` | succeeds, backend/react split into chunks, no size warning |
| `npm run verify:browser` | 27 / 27 checks pass (updated for the tabbed export suite) |
| `npm run audit:geometry` | 54 / 54 geometry checks pass → `docs/phase1-geometry-report.json` |
| `scripts/capture-phase1.mjs` | 56 screenshots written to `docs/screenshots/phase1/` |

The geometry audit covers 1440 (EN light, ZH dark, EN dark, ZH light), 768 (EN, ZH) and 390 (EN light, ZH dark): zero label overlaps, clipping, viewport overflow, label-over-text collisions; every dimension line endpoint matches its data attributes and measured edge; hero tags identical and visible; dark specimen contrast ≥ 1.25:1; Lab 7 filter structure and a pixel-level liquid-vs-frosted difference check (mean abs diff 12.2 at 1440).

## Before / after (screenshots)

| Section | Before | After |
| --- | --- | --- |
| Intro / hero | `docs/screenshots/en_light_desktop.png` (pre-Phase 1), L0 bare text, hero hidden at 390px | `docs/screenshots/phase1/en_light_1440_intro.png`, `en_light_390_intro.png`, `zh_dark_1440_intro.png` |
| Lab 1 | `docs/screenshots/en_light_desktop_full.png` (pre) — overlapping labels on mobile | `docs/screenshots/phase1/en_light_1440_lab-1.png`, `en_light_390_lab-1.png` |
| Lab 2 dark | pre-Phase 1 near-black cards | `docs/screenshots/phase1/zh_dark_1440_lab-2.png` |
| Lab 3 | detached dotted ruler | `docs/screenshots/phase1/en_light_1440_lab-3.png` |
| Lab 4 | squiggle callout, duplicate L value | `docs/screenshots/phase1/en_dark_1440_lab-4.png` |
| Lab 7 | noise-based wobble | `docs/screenshots/phase1/en_light_1440_lab-7.png`, `zh_dark_1440_lab-7.png` |
| Export | six cards, clipped previews | `docs/screenshots/phase1/zh_light_1440_export.png`, `en_light_390_export.png` |
| Cloud gallery | marketplace cards | `docs/screenshots/phase1/en_light_1440_cloud-gallery.png` |

## Not changed (no regressions)

- Share-URL format (`v=1`, same keys), all export generators and their tests, the Amplify Gen 3 Postgres backend (`amplify.jsonc`, `migrations/`, `src/lib/amplifyBackend.ts`, `CloudPresetGallery` publish/load/upvote flow) and `tests/cloudGallery.test.ts` are untouched except for the gallery's presentation layer.
