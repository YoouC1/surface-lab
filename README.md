# Surface & Light Lab · 界面光影与层级实验室

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![AWS Amplify Gen 3](https://img.shields.io/badge/AWS%20Amplify-Gen%203%20Live-FF9900?logo=amazonaws&logoColor=white)](https://preview-p7ul--surface-lab.amplify.app)
[![Region: ap-southeast-2](https://img.shields.io/badge/Region-ap--southeast--2-232F3E.svg)](docs/aws-amplify-proof/amplify-deployment-proof.txt)
[![Free Tier: $0.00/mo](https://img.shields.io/badge/AWS%20Cost-%240.00%2Fmo%20Free%20Tier-16a34a.svg)](docs/aws-amplify-proof/cost-breakdown.md)

> **Live Demo (AWS Amplify Gen 3):** [English](https://preview-p7ul--surface-lab.amplify.app) · [中文](https://preview-p7ul--surface-lab.amplify.app/zh/)  
> **Jump to:** **English** · [中文说明](#中文说明)
>
> An interactive, bilingual design-engineering essay about how interfaces create depth — light, shadow, elevation, dark-mode surfaces, coloured shadows, backdrop blur and glass refraction — with **8 live, tactile labs**, an **export suite**, and a full-stack **Cloud Surface Preset Gallery** powered by **AWS Amplify Gen 3 (Managed Postgres + PostgREST Data API + Row Level Security)**.

![Surface & Light Lab — Cloud Surface Preset Gallery live on AWS Amplify Gen 3](docs/screenshots/live_amplify_cloud_gallery.png)

## What it is

A touchable book about light. The essay is set in monochrome OKLCH paper surfaces, with a fixed chapter TOC, EN / 中文 routing without reload, a flash-free light/dark theme, and **one bright-red accent reserved exclusively for live technical annotations** (light vectors, measurement guides, readouts, contrast calls).

Every lab carries its state into the next, into the shareable URL, into the export workbench, and into the **AWS Amplify Gen 3 Cloud Surface Preset Gallery** where designers can publish, browse, upvote, and deep-link (`?preset=<slug>`) full 8-lab recipes.

## AWS Amplify Gen 3 Full-Stack Architecture

Deployed in **`ap-southeast-2` (Sydney)** on the **AWS Amplify Gen 3 Basic Plan (Free Tier, $0.00/mo)** using the official **AWS Agent Toolkit `aws-amplify` v3 skill**:

```text
┌──────────────────────────────────────────────────────────────────────────┐
│  Browser (Vite 7 + React 19 + TypeScript + Tailwind CSS v4)             │
│  • 8 real-time optical/shadow/refraction labs (60 fps client-side)      │
│  • @aws-amplifygen3/backend-client-js (createClient + publishable key)  │
│  • Graceful offline/localStorage fallback when backend env is unset     │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ HTTPS (SPA + PostgREST Data API)
┌───────────────────────────────▼──────────────────────────────────────────┐
│  AWS Amplify Gen 3 (ap-southeast-2 · Managed WAF · SCOPED IAM Role)     │
│  ├── Web Hosting & Global CDN (dist/, spa_fallback: "/index.html")      │
│  └── Managed Postgres Backend (maxBackendCapacityUnits: 1, Free Tier)   │
│      ├── migrations/20261225140000_create_surface_presets.sql           │
│      │   • public.surface_presets (UUID PK, slug, state_query, JSONB)   │
│      │   • Row Level Security (RLS) enabled + explicit column grants    │
│      │     (anon/authenticated UPDATE restricted solely to likes_count) │
│      └── migrations/20261225140100_seed_curated_presets.sql             │
│          • Idempotent editorial starter recipes                         │
└──────────────────────────────────────────────────────────────────────────┘
```

### AWS Agent Toolkit & Amplify Skill Usage Proof

All deployment, schema migration, RLS security lint, and live E2E verification artifacts are preserved in [`docs/aws-amplify-proof/`](docs/aws-amplify-proof/):

- [`docs/aws-amplify-proof/agent-toolkit-skills.txt`](docs/aws-amplify-proof/agent-toolkit-skills.txt) — `aws agent-toolkit list-installed-skills` output, `aws-amplify` v3 skill metadata, and references consulted.
- [`docs/aws-amplify-proof/amplify-deployment-proof.txt`](docs/aws-amplify-proof/amplify-deployment-proof.txt) — sanitized `aws sts get-caller-identity`, `aws amplifygen3 deploy`, migration list, `db lint`, HTTP 200 headers, and headless Chrome live Postgres E2E round-trip results.
- [`docs/aws-amplify-proof/cost-breakdown.md`](docs/aws-amplify-proof/cost-breakdown.md) — complete Free Tier resource inventory and projected **$0.00/month** cost breakdown.

## The eight labs + Cloud Preset Gallery

| # | Lab | What you can do |
| --- | --- | --- |
| 1 | **Light Source & Shadow Anatomy** | Drag a light orb (pointer or arrow keys) around a card; split the shadow into contact + ambient layers; read angle, direction and px offsets live. |
| 2 | **Single-Layer vs Multi-Layer Shadows** | Compare a naive one-layer blur with a 4-layer exponential stack; isolate layers, read each layer's offset / blur / spread / opacity, and switch to an exploded view. |
| 3 | **Elevation Scale 0–5** | Six ranked levels applied to Card, Dropdown, Popover, Modal and Toast, with Apple / Linear / Stripe / Notion-inspired presets («inspired by», our own values). |
| 4 | **Dark-Mode Depth & Rim Light** | See black shadows vanish on dark surfaces; dial OKLCH lightness steps, 1px top rim light, inner hairline and optional shadow, side by side with light mode. |
| 5 | **Coloured OKLCH Shadows** | Compare pure black vs OKLCH-tinted shadows across white, warm paper, brand-tinted and dark backdrops; derive hue from the backdrop. |
| 6 | **Backdrop Blur & Scrim Readability** | Drag a glass panel over stripes, checker, gradient or a procedurally drawn photo scene; live WCAG 2.x and APCA Lc readouts on the sampled composited colour. |
| 7 | **Glass & Refraction Optics** | Frosted Glass vs Liquid Glass built on a real canvas-generated SDF lens displacement map (`feImage` → three-pass RGB chromatic dispersion `feDisplacementMap` → blur → `feSpecularLighting`), with a "Show displacement map" switch, specular border, grain, and runtime-checked frosted fallback. |
| 8 | **Unified Component Stage** | A miniature app — sidebar, cards, command palette, modal, toast — in Light and Dark, running on your preset, elevation scale, tint, rim light and glass settings. |
| 9 | **Cloud Surface Preset Gallery** | Publish your tuned 8-lab recipe to AWS Amplify Gen 3 Managed Postgres, browse by Newest or Most Upvoted, upvote via RLS column grants, load into all labs, or share `?preset=<slug>` links. |

## Export suite

Everything reflects the **live** lab state:

- **Copy CSS** — surfaces, multi-layer light/dark elevation custom properties, glass variables, usage example.
- **Copy Tailwind v4** — an `@theme` block with `--color-surface-*`, `--shadow-elevation-1…5` and usage.
- **Copy / Download Design Tokens JSON** — W3C DTCG format with light + dark sets and `$type: "shadow"`.
- **Copy SVG refraction filter** — the `<svg><filter>` snippet, CSS usage, grain overlay and `@supports` fallback.
- **Copy shareable preset URL** — the whole app state encoded with stable, versioned keys (`v=1`) and restored exactly on `/` and `/zh/`.
- **Export PNG Specimen Card** — a 1600×900 canvas-rendered share card with specimen, red annotations, parameters and CJK support.

## Screenshots

| Live AWS Amplify · EN Light (Cloud Gallery) | Live AWS Amplify · 中文 Dark (Cloud Gallery) |
| --- | --- |
| ![Live Amplify EN](docs/screenshots/live_amplify_cloud_gallery.png) | ![Live Amplify ZH Dark](docs/screenshots/live_amplify_zh_dark_desktop.png) |

| English · light | English · dark |
| --- | --- |
| ![EN light](docs/screenshots/en_light_desktop.png) | ![EN dark](docs/screenshots/en_dark_desktop.png) |
| **中文 · light** | **中文 · dark** |
| ![ZH light](docs/screenshots/zh_light_desktop.png) | ![ZH dark](docs/screenshots/zh_dark_desktop.png) |

| Mobile (390 px) | PNG specimen card |
| --- | --- |
| ![Mobile](docs/screenshots/zh_dark_mobile.png) | ![Specimen card](docs/screenshots/specimen-card_zh.png) |

More captures (full-page, 360 px drawer) are in [`docs/screenshots/`](docs/screenshots/).

## Visual craft (Phase 1)

- Each lab is a **specimen plate** (monograph tray + inner stage) with a figure caption (`Fig. 01 — …`) and a discreet reset, not a dashboard card.
- Live red marks come from one drafting vocabulary: Swiss dimension lines with extension lines, leaders with target dots, and a single hairline label style that stays in the plate margin.
- Dark-mode specimens step up to `oklch(0.30 0.004 270)` on a `0.20` stage with a 1px top rim and inner hairline (≥ 1.25:1 contrast, audited).
- Lab 7 builds a real **SDF lens displacement map** on a canvas (`feImage` → three `feDisplacementMap` passes for chromatic dispersion → blur → `feSpecularLighting`), with a "Show displacement map" switch and the Chromium-only gating + frosted fallback kept intact.
- Typography: 680px measure, 17px/1.75 prose with `text-wrap: pretty`, `hanging-punctuation`, and CJK `font-feature-settings: "halt"`; code previews wrap instead of clipping.
- Automated geometry + optics audit: `npm run audit:geometry` (54 checks across 8 viewport/theme/language combos).

## Engineering depth (Phase 2)

- **One-click contrasts:** every lab has a quiet before/after toggle that flips the *same* specimen to the naive recipe (why a shadow is two layers, why black shadows vanish on dark, why blur alone doesn't make text readable, why liquid glass bends at the rim) — state stays local, share-URL keys unchanged.
- **Measured, not slogans:** a frame-timing probe in Lab 2 compares animating `box-shadow` with cross-fading a pre-painted shadow layer (labelled “measured in this browser”); Lab 6 prints the backdrop read-area arithmetic (`w + 6·blur` × `h + 6·blur`, Chromium ≈ 3× radius per side, Will Chan 2026); Lab 4 carries production teardowns (Atlassian, Persona); Lab 6/7 honour `prefers-reduced-transparency`.
- **Export = screen:** the SVG export now embeds the same SDF lens map (pure-TS PNG encoder, canonical 160×100), three-pass chromatic dispersion and specular rim that Lab 7 renders. `npm run audit:phase2` gates contrasts, dark shadow band, lens structure, prose truth, token-safe code and share-key stability.

## Tech stack

- **AWS Amplify Gen 3** (`amplify.jsonc`, `aws amplifygen3`, `@aws-amplifygen3/backend-client-js`) — Hosting + Managed Postgres + PostgREST Data API + Row Level Security.
- **Vite 7** + **React 19** + **TypeScript (strict)** — `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`.
- **Tailwind CSS v4** via `@tailwindcss/vite`, CSS-first tokens (`@theme inline`) on top of OKLCH custom properties.
- **Vitest** + jsdom + Testing Library for unit tests (58 passing tests).
- **playwright-core** driving headless Google Chrome for end-to-end verification against both local builds and the live Amplify URL.

### Project layout

```text
amplify.jsonc  AWS Amplify Gen 3 app, SPA fallback, and Free Tier Postgres config
migrations/    Ordered SQL migrations (table, indexes, RLS policies, curated seed)
src/
  core/        colour (sRGB ↔ OKLab ↔ OKLCH, WCAG, APCA), shadow math, URL state, export generators, store
  i18n/        typed en / zh dictionaries + context
  components/  sidebar, controls, code block, toast, icons
  labs/        Lab1Light … Lab8Stage, ExportWorkbench, CloudPresetGallery
  lib/         amplifyBackend (Gen 3 SDK + offline fallback), clipboard, PNG card renderer, element-size hook
tests/         Vitest unit tests (core math + Cloud Preset Gallery)
scripts/       verify.mjs — headless Chrome verification + screenshots
docs/          aws-amplify-proof/, VERIFICATION.md, verification-report.json, screenshots/
```

## Local development & AWS Amplify deployment

```bash
npm install
npm run dev                                     # Vite dev server (graceful local fallback)
npx tsc --noEmit && npm test                    # Type check + 58 unit tests
npm run build                                   # Production bundle -> dist/
aws amplifygen3 deploy --region ap-southeast-2  # Deploy web + Postgres migrations
```

Routes: English at `/`, Chinese at `/zh/` (also accepts `/zh`). SPA fallback is configured via `"spa_fallback": "/index.html"` in `amplify.jsonc`.

## License

[MIT](LICENSE)

---

## 中文说明

> **线上地址（AWS Amplify Gen 3）：** [中文版](https://preview-p7ul--surface-lab.amplify.app/zh/) · [English](https://preview-p7ul--surface-lab.amplify.app)
>
> 一篇可以动手的交互式设计工程长文：讲界面如何营造深度——光、阴影、层级、暗色表面、彩色阴影、背景模糊与玻璃折射——内含 **8 个实时实验室**、**导出工作台**，以及基于 **AWS Amplify Gen 3（托管 Postgres + PostgREST Data API + 行级安全 RLS）** 的**云端光影配方库**。

![云端光影配方库 — AWS Amplify Gen 3 深色模式实机截图](docs/screenshots/live_amplify_zh_dark_desktop.png)

### 特色

- **全栈 AWS Amplify Gen 3 云端配方库**：使用 `aws amplifygen3` 与 `@aws-amplifygen3/backend-client-js` 接入托管 Postgres（`ap-southeast-2`），通过 SQL 迁移创建 `public.surface_presets` 并启用行级安全（RLS）与列级更新授权（匿名仅可更新 `likes_count`），支持发布、排序、赞同、一键加载与 `?preset=<slug>` 深度分享，并具备优雅的离线本地回退能力。
- **双语即时切换**：英文位于 `/`，中文位于 `/zh/`（`amplify.jsonc` 已配置 `spa_fallback`）。切换语言不刷新页面，完整保留全部实验室状态与主题。
- **单一红色强调**：所有表面采用 OKLCH 单色纸感配色，亮红只用于实时技术标注——光线向量、测量辅助线、数值读数与对比度判定。
- **8 个实验室 + 导出套件**：光源与阴影、多层阴影、层级刻度 0–5、暗色深度与边缘光、OKLCH 彩色阴影、模糊与遮罩（WCAG + APCA）、折射光学、组件舞台，支持导出 CSS、Tailwind v4、W3C DTCG JSON、SVG 滤镜、版本化 URL 与 1600×900 PNG 标本卡。
- **AWS Free Tier 零成本设计**：严格限制在 Basic 免费计划（`maxBackendCapacityUnits: 1`、`backupRetentionDays: 1`、无付费实例），详见 [`docs/aws-amplify-proof/cost-breakdown.md`](docs/aws-amplify-proof/cost-breakdown.md)。

### 本地运行与验证

```bash
npm install
npm run dev              # 本地开发
npx tsc --noEmit         # 严格 TypeScript 检查
npm test                 # 58 个单元测试
npm run build            # 构建 dist/
```

### 许可

[MIT](LICENSE)

---

*Style presets labelled Apple / Linear / Stripe / Notion are inspired by well-known products; all values, visuals and copy are our own approximations.*
