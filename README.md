# Surface & Light Lab · 界面光影与层级实验室

> **English** · [中文](#中文说明)
>
> An interactive, bilingual design-engineering essay about how interfaces create depth — light, shadow, elevation, dark-mode surfaces, coloured shadows, backdrop blur and glass refraction — with **8 live, tactile labs** and an **export suite** that turns what you tune into production-ready code.

![Surface & Light Lab — desktop, light](docs/screenshots/en_light_desktop.png)

## What it is

A touchable book about light. The essay is set in monochrome OKLCH paper surfaces, with a fixed chapter TOC, EN / 中文 routing without reload, a flash-free light/dark theme, and **one bright-red accent reserved exclusively for live technical annotations** (light vectors, measurement guides, readouts, contrast calls).

Every lab carries its state into the next, into the shareable URL, and into the export workbench.

## The eight labs

| # | Lab | What you can do |
| --- | --- | --- |
| 1 | **Light Source & Shadow Anatomy** | Drag a light orb (pointer or arrow keys) around a card; split the shadow into contact + ambient layers; read angle, direction and px offsets live. |
| 2 | **Single-Layer vs Multi-Layer Shadows** | Compare a naive one-layer blur with a 4-layer exponential stack; isolate layers, read each layer's offset / blur / spread / opacity, and switch to an exploded view. |
| 3 | **Elevation Scale 0–5** | Six ranked levels applied to Card, Dropdown, Popover, Modal and Toast, with Apple / Linear / Stripe / Notion-inspired presets («inspired by», our own values). |
| 4 | **Dark-Mode Depth & Rim Light** | See black shadows vanish on dark surfaces; dial OKLCH lightness steps, 1px top rim light, inner hairline and optional shadow, side by side with light mode. |
| 5 | **Coloured OKLCH Shadows** | Compare pure black vs OKLCH-tinted shadows across white, warm paper, brand-tinted and dark backdrops; derive hue from the backdrop. |
| 6 | **Backdrop Blur & Scrim Readability** | Drag a glass panel over stripes, checker, gradient or a procedurally drawn photo scene; live WCAG 2.x and APCA Lc readouts on the sampled composited colour. |
| 7 | **Glass & Refraction Optics** | Frosted Glass vs Liquid Glass (SVG `feTurbulence` → `feDisplacementMap` → `feGaussianBlur`), with refraction scale, edge lensing, specular border, grain and a runtime-checked fallback. |
| 8 | **Unified Component Stage** | A miniature app — sidebar, cards, command palette, modal, toast — in Light and Dark, running on your preset, elevation scale, tint, rim light and glass settings. |

## Export suite

Everything reflects the **live** lab state:

- **Copy CSS** — surfaces, multi-layer light/dark elevation custom properties, glass variables, usage example.
- **Copy Tailwind v4** — an `@theme` block with `--color-surface-*`, `--shadow-elevation-1…5` and usage.
- **Copy / Download Design Tokens JSON** — W3C DTCG format with light + dark sets and `$type: "shadow"`.
- **Copy SVG refraction filter** — the `<svg><filter>` snippet, CSS usage, grain overlay and `@supports` fallback.
- **Copy shareable preset URL** — the whole app state encoded with stable, versioned keys (`v=1`) and restored exactly on `/` and `/zh/`.
- **Export PNG Specimen Card** — a 1600×900 canvas-rendered share card with specimen, red annotations, parameters and CJK support.

## Screenshots

| English · light | English · dark |
| --- | --- |
| ![EN light](docs/screenshots/en_light_desktop.png) | ![EN dark](docs/screenshots/en_dark_desktop.png) |
| **中文 · light** | **中文 · dark** |
| ![ZH light](docs/screenshots/zh_light_desktop.png) | ![ZH dark](docs/screenshots/zh_dark_desktop.png) |

| Mobile (390 px) | PNG specimen card |
| --- | --- |
| ![Mobile](docs/screenshots/zh_dark_mobile.png) | ![Specimen card](docs/screenshots/specimen-card_zh.png) |

More captures (full-page, 360 px drawer) are in [`docs/screenshots/`](docs/screenshots/).

## Tech stack

- **Vite 7** + **React 19** + **TypeScript (strict)** — `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`.
- **Tailwind CSS v4** via `@tailwindcss/vite`, CSS-first tokens (`@theme inline`) on top of OKLCH custom properties.
- **Vitest** + jsdom + Testing Library for unit tests.
- **playwright-core** driving `/usr/bin/google-chrome` for the browser verification script.
- No runtime network requests: system font stacks, inline SVG, procedural canvas art.

### Project layout

```
src/
  core/        colour (sRGB ↔ OKLab ↔ OKLCH, WCAG, APCA), shadow math, URL state, export generators, store
  i18n/        typed en / zh dictionaries + context
  components/  sidebar, controls, code block, toast, icons
  labs/        Lab1Light … Lab8Stage, ExportWorkbench
  lib/         clipboard, PNG card renderer, element-size hook
tests/         Vitest unit tests for the core
scripts/       verify.mjs — headless Chrome verification + screenshots
docs/          VERIFICATION.md, verification-report.json, screenshots/
```

## Local development

```bash
npm install
npm run dev        # Vite dev server
npm run build      # tsc --noEmit && vite build
npm run preview    # serve the production build on :4173
```

Routes: English at `/`, Chinese at `/zh/` (also accepts `/zh`). The SPA fallback is handled by `vercel.json` in production and by the verification server locally.

## Testing & verification

```bash
npx tsc --noEmit
npm test
npm run build
node scripts/verify.mjs      # uses /usr/bin/google-chrome, writes docs/screenshots/ + docs/verification-report.json
```

The browser script checks `/`, `/zh`, `/zh/` in light and dark at 1440 px and 390 px, verifies zero console / page errors and zero failed requests, exercises the theme toggle, language switch with state preservation, every export button, the PNG download, share-URL restoration and 360 px overflow. Full results and known limitations are in [`docs/VERIFICATION.md`](docs/VERIFICATION.md).

## Deployment notes

- **Vercel** — framework `vite`, build `npm run build`, output `dist`. `vercel.json` already keeps SPA rewrites for `/`, `/zh`, `/zh/` and any non-asset path, with long-lived cache headers for `/assets/*`.
- **Any static host** — serve `dist/` and rewrite unknown paths to `index.html`.
- `index.html` ships placeholder `https://surface-light-lab.vercel.app` URLs for `canonical` and `hreflang`; canonical is corrected at runtime, so update the static tags if you deploy to another domain.

## License

[MIT](LICENSE)

---

## 中文说明

> 一篇可以动手的交互式设计工程长文：讲界面如何营造深度——光、阴影、层级、暗色表面、彩色阴影、背景模糊与玻璃折射——内含 **8 个实时实验室** 与一套 **导出工作台**，把调好的参数直接变成可上线的代码。

![界面光影与层级实验室 — 桌面 · 浅色](docs/screenshots/zh_light_desktop.png)

### 特色

- **双语即时切换**：英文位于 `/`，中文位于 `/zh/`（同时兼容 `/zh`）。切换语言通过 History API 完成，不刷新页面，并完整保留全部实验室状态、主题与当前位置；`lang`、标题、描述、canonical 与 `hreflang` 同步更新。
- **单一红色强调**：所有表面采用 OKLCH 单色纸感配色，亮红只用于实时技术标注——光线向量、测量辅助线、数值读数与对比度判定。
- **8 个实验室**：光源与阴影解剖、单层 vs 多层阴影、层级刻度 0–5、暗色深度与边缘高光、OKLCH 彩色阴影、背景模糊与遮罩可读性（WCAG + APCA 实时读数）、毛玻璃与折射光学（SVG 滤镜 + 优雅降级）、组件舞台。
- **导出套件**：CSS 自定义属性、Tailwind v4 `@theme`、W3C DTCG 设计令牌 JSON、SVG 折射滤镜、可分享且带版本的 URL（`v=1`）、1600×900 PNG 标本卡片（支持中文渲染）。
- **主题**：浅色 / 深色切换，写入 `localStorage`，首次访问尊重 `prefers-color-scheme`，引导脚本在首帧前应用主题，无闪烁。

### 技术栈

Vite 7 · React 19 · TypeScript（strict）· Tailwind CSS v4 · Vitest · playwright-core（无头 Chrome 验证）。核心数学（sRGB ↔ OKLab ↔ OKLCH、WCAG 2.x、APCA-W3 0.1.9、阴影模型、URL 编解码、导出生成器）全部为纯函数并有单元测试。

### 本地运行与验证

```bash
npm install
npm run dev              # 本地开发
npm run build            # tsc --noEmit && vite build
npm test                 # 35 个单元测试
node scripts/verify.mjs  # 浏览器验证，截图写入 docs/screenshots/
```

详细结果与已知限制见 [`docs/VERIFICATION.md`](docs/VERIFICATION.md)。

### 部署

`vercel.json` 已配置 Vite 构建与 `/`、`/zh`、`/zh/` 的 SPA 重写；任意静态托管只需把未知路径回退到 `index.html`。

### 许可

[MIT](LICENSE)

---

*Style presets labelled Apple / Linear / Stripe / Notion are inspired by well-known products; all values, visuals and copy are our own approximations.*
