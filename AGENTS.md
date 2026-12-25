# AGENTS.md — Surface & Light Lab (界面光影与层级实验室)

Read `CAPY_BRIEF.md` first. It is the full build specification. This file lists the non-negotiable engineering standards.

## Stack

- **Vite** (latest stable) + **React 19** + **TypeScript** with `"strict": true` (also enable `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`).
- **Tailwind CSS v4** via `@tailwindcss/vite` (CSS-first `@theme`, no `tailwind.config.js` needed).
- **Vitest** (+ `@testing-library/react`, `jsdom`) for unit tests.
- Routing: a tiny in-house router or `react-router` — either is fine, but `/`, `/zh` and `/zh/` must all render correctly on Vercel (see `vercel.json`).
- No heavy UI kits. Hand-crafted components. Small, well-justified dependencies only (e.g. nothing for icons you can draw as inline SVG).
- Package manager: npm (Node 24, npm 11 on this machine). Commit `package-lock.json`.

## Quality bar — zero errors allowed

- `npx tsc --noEmit` → 0 errors.
- `npm run build` → 0 errors, 0 warnings that indicate real problems.
- `npm test` (vitest) → all green.
- Browser: 0 console errors, 0 console warnings from app code, 0 uncaught exceptions, 0 failed network requests, on both `/` and `/zh/`, in light and dark mode, desktop and mobile widths.
- No `any`, no `@ts-ignore` / `@ts-expect-error` without a written reason, no leftover `console.log`, no TODO stubs, no placeholder "coming soon" labs.
- Never claim a check passed unless you actually ran it. Mark anything unverified as unverified.

## Design-engineering craft (world-class)

- Monochromatic, book-like surfaces in **OKLCH**; one bright-red accent reserved **only** for live technical annotations.
- Typography: comfortable measure, clear hierarchy, tabular numerals for readouts (`font-variant-numeric: tabular-nums`), proper CJK font stack for Chinese.
- Interactions: pointer + keyboard operable, 60fps (animate `transform`/`opacity`, use `requestAnimationFrame`, avoid layout thrash), visible focus rings, `prefers-reduced-motion` respected.
- Accessibility: semantic landmarks, labelled controls, sufficient contrast for body text, ARIA for sliders/switches/tabs.
- Responsive: sidebar collapses into a top bar / drawer below ~1024px; no horizontal overflow at 360px.
- No layout shift when switching language, theme, or presets.

## Git hygiene

- Work on branch `main`. Commit in logical phases with conventional messages (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
- If git asks for an identity, use `ytiomin <ytiomin@users.noreply.github.com>` (set locally for this repo only).
- Never commit `node_modules`, `dist`, `.vercel`, secrets, tokens, or absolute local paths (`/workspace`, `/home/box`) in docs.
- Do not push to GitHub and do not deploy unless explicitly instructed by the owner/coordinator.

## Environment rules

- Do **not** start, configure, or use `mihomo` or any proxy.
- Do not kill processes you did not start (the `capy dock` tmux session must keep running).
- Google Chrome is installed at `/usr/bin/google-chrome` for headless verification.
