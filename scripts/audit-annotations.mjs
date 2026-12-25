// Phase 1 geometry, contrast and optics audit for Surface & Light Lab.
// Serves dist/ with SPA fallback and drives headless Google Chrome.
// Matrix: 1440 (EN light, ZH dark, EN dark, ZH light), 768 (EN, ZH), 390 (EN light, ZH dark).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.AUDIT_PORT || 4174);
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let filePath = path.join(DIST, decodeURIComponent(url.pathname));
    if (!filePath.startsWith(DIST)) return void res.writeHead(403).end();
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(DIST, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(500).end();
  }
});

const COMBOS = [
  { route: '/', theme: 'light', vp: { width: 1440, height: 900 }, tag: 'en_light_1440' },
  { route: '/zh/', theme: 'dark', vp: { width: 1440, height: 900 }, tag: 'zh_dark_1440' },
  { route: '/', theme: 'dark', vp: { width: 1440, height: 900 }, tag: 'en_dark_1440' },
  { route: '/zh/', theme: 'light', vp: { width: 1440, height: 900 }, tag: 'zh_light_1440' },
  { route: '/', theme: 'light', vp: { width: 768, height: 1024 }, tag: 'en_light_768' },
  { route: '/zh/', theme: 'dark', vp: { width: 768, height: 1024 }, tag: 'zh_dark_768' },
  { route: '/', theme: 'light', vp: { width: 390, height: 844 }, tag: 'en_light_390' },
  { route: '/zh/', theme: 'dark', vp: { width: 390, height: 844 }, tag: 'zh_dark_390' },
];

const results = { generatedAt: new Date().toISOString(), combos: {}, summary: { issues: 0, checks: [] } };
let failures = 0;
function gate(name, ok, detail = '') {
  results.summary.checks.push({ name, ok: !!ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

async function main() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  for (const combo of COMBOS) {
    const ctx = await browser.newContext({ viewport: combo.vp });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem('sl-theme', t);
      } catch {}
    }, combo.theme);
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => consoleErrors.push(String(e)));
    await page.goto(base + combo.route, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 35));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(500);

    const res = await page.evaluate(() => {
      const parseColor = (() => {
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        const x = c.getContext('2d');
        return (value) => {
          if (!value || value === 'transparent' || value === 'rgba(0, 0, 0, 0)') return null;
          x.clearRect(0, 0, 1, 1);
          x.fillStyle = '#000';
          x.fillStyle = value;
          x.fillRect(0, 0, 1, 1);
          const d = x.getImageData(0, 0, 1, 1).data;
          return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
        };
      })();
      const lum = ({ r, g, b }) => {
        const f = (v) => {
          const s = v / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const contrast = (a, b) => {
        const la = lum(a);
        const lb = lum(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
      };
      const isOpaque = (c) => c && c.a >= 0.95;
      const bgOf = (el) => {
        let p = el;
        while (p && p !== document.documentElement) {
          const c = parseColor(getComputedStyle(p).backgroundColor);
          if (isOpaque(c)) return c;
          p = p.parentElement;
        }
        return parseColor(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
      };

      const labels = [...document.querySelectorAll('[data-anno], .anno, .anno-box, .anno-chip')].filter((e) => e.getClientRects().length);
      const rect = (e) => {
        const r = e.getBoundingClientRect();
        return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY };
      };
      const inter = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      const sec = (e) => e.closest('section')?.id || e.closest('[data-hero-specimen]') ? (e.closest('section')?.id || 'intro') : '?';
      const issues = [];

      for (let i = 0; i < labels.length; i++) {
        for (let j = i + 1; j < labels.length; j++) {
          const a = labels[i];
          const b = labels[j];
          if (a.contains(b) || b.contains(a)) continue;
          const ov = inter(rect(a), rect(b));
          if (ov > 1) issues.push({ type: 'label-overlap', section: sec(a), a: a.textContent.trim(), b: b.textContent.trim(), area: Math.round(ov) });
        }
      }
      for (const el of labels) {
        const r = rect(el);
        let p = el.parentElement;
        while (p && p !== document.body) {
          const cs = getComputedStyle(p);
          if (/(hidden|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) {
            const pr = rect(p);
            if (r.l < pr.l - 0.5 || r.r > pr.r + 0.5 || r.t < pr.t - 0.5 || r.b > pr.b + 0.5) {
              issues.push({ type: 'clipped', section: sec(el), label: el.textContent.trim(), by: p.className.toString().slice(0, 50), dx: [Math.round(pr.l - r.l), Math.round(r.r - pr.r), Math.round(pr.t - r.t), Math.round(r.b - pr.b)] });
              break;
            }
          }
          p = p.parentElement;
        }
        if (r.l < -0.5 || r.r > document.documentElement.clientWidth + 0.5) {
          issues.push({ type: 'viewport-overflow', section: sec(el), label: el.textContent.trim(), l: Math.round(r.l), r: Math.round(r.r) });
        }
      }

      // absolutely positioned labels must not sit on specimen text
      const texts = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (!n.textContent.trim()) continue;
        const pe = n.parentElement;
        if (!pe || pe.closest('[data-anno], .anno, .anno-box, .anno-chip, script, style, .sr-only, pre, code')) continue;
        if (!pe.closest('.lab-frame, #intro')) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        for (const rr of rg.getClientRects()) {
          if (rr.width > 2) texts.push({ r: { l: rr.left + scrollX, t: rr.top + scrollY, r: rr.right + scrollX, b: rr.bottom + scrollY }, t: n.textContent.trim().slice(0, 30) });
        }
      }
      for (const el of labels) {
        const cs = getComputedStyle(el);
        if (cs.position !== 'absolute' && !el.className.toString().includes('absolute')) continue;
        const r = rect(el);
        for (const tx of texts) {
          const ov = inter(r, tx.r);
          if (ov > 4) issues.push({ type: 'label-over-text', section: sec(el), label: el.textContent.trim(), text: tx.t, area: Math.round(ov) });
        }
      }

      // ---- dimension lines: endpoints must match the data attributes and their referenced edges ----
      const dimChecks = [];
      for (const g of document.querySelectorAll('g[data-dimline]')) {
        const svg = g.closest('svg');
        if (!svg) continue;
        const orientation = g.getAttribute('data-dimline');
        const [fx, fy] = (g.getAttribute('data-measure-from') || '').split(',').map(Number);
        const [tx, ty] = (g.getAttribute('data-measure-to') || '').split(',').map(Number);
        const main = g.querySelector('line[data-dim-main]');
        if (!main) continue;
        const svgRect = svg.getBoundingClientRect();
        const mx1 = Number(main.getAttribute('x1'));
        const my1 = Number(main.getAttribute('y1'));
        const mx2 = Number(main.getAttribute('x2'));
        const my2 = Number(main.getAttribute('y2'));
        const endpointsMatch = Math.abs(mx1 - fx) <= 0.6 && Math.abs(my1 - fy) <= 0.6 && Math.abs(mx2 - tx) <= 0.6 && Math.abs(my2 - ty) <= 0.6;
        const section = g.closest('section');
        const refFrom = g.getAttribute('data-ref-from');
        const refTo = g.getAttribute('data-ref-to');
        let refOk = true;
        if (refFrom && section) {
          const ef = section.querySelector(refFrom);
          if (ef) {
            const fr = ef.getBoundingClientRect();
            if (orientation === 'v') {
              // one end of the dimension must sit on the referenced element's bottom edge
              const edge = fr.bottom - svgRect.top;
              refOk = Math.abs(fy - edge) <= 2 || Math.abs(ty - edge) <= 2;
            } else {
              const edge = fr.right - svgRect.left;
              refOk = Math.abs(fx - edge) <= 2 || Math.abs(tx - edge) <= 2;
            }
            if (refOk && refTo) {
              const et = section.querySelector(refTo);
              if (et) {
                const tr = et.getBoundingClientRect();
                if (orientation === 'v') {
                  const other = Math.abs(fy - (fr.bottom - svgRect.top)) <= 2 ? ty : fy;
                  refOk = Math.abs(other - (tr.bottom - svgRect.top)) <= 2;
                } else {
                  const other = Math.abs(fx - (fr.right - svgRect.left)) <= 2 ? tx : fx;
                  refOk = Math.abs(other - (tr.right - svgRect.left)) <= 2;
                }
              }
            }
          }
        }
        dimChecks.push({ section: sectId(g), orientation, endpointsMatch, refOk });
      }
      function sectId(e) {
        return e.closest('section')?.id || 'intro';
      }

      // ---- hero tags identical ----
      const hero = document.querySelector('[data-hero-specimen]');
      let heroTags = null;
      if (hero) {
        const tags = [...hero.querySelectorAll('[data-anno]')].filter((e) => /^L[0-9]$/.test(e.textContent.trim())).slice(0, 3);
        const styles = tags.map((e) => {
          const cs = getComputedStyle(e);
          const r = e.getBoundingClientRect();
          const hr = hero.getBoundingClientRect();
          return `${e.className}|${cs.borderTopWidth}|${cs.borderColor}|${cs.backgroundColor}|${cs.fontSize}|${Math.round(r.top - hr.top)}`;
        });
        const visible = getComputedStyle(hero).display !== 'none' && hero.getBoundingClientRect().height > 40;
        heroTags = { count: tags.length, identical: new Set(styles).size === 1 && tags.length === 3, styles, visible, width: Math.round(hero.getBoundingClientRect().width) };
      }

      // ---- dark specimen contrast ----
      const specimens = [];
      for (const el of document.querySelectorAll('[data-specimen]')) {
        const own = parseColor(getComputedStyle(el).backgroundColor);
        if (!isOpaque(own)) continue;
        const parentBg = bgOf(el.parentElement || el);
        const ratio = contrast(own, parentBg);
        specimens.push({
          section: sectId(el),
          ratio: Math.round(ratio * 100) / 100,
          fg: `rgb(${own.r},${own.g},${own.b})`,
          bg: `rgb(${parentBg.r},${parentBg.g},${parentBg.b})`,
        });
      }

      // ---- Lab 7 refraction structure ----
      const lab7 = document.querySelector('#lab-7');
      let optics = null;
      if (lab7) {
        const liquid = lab7.querySelector('[data-glass-panel="liquid"]');
        const frosted = lab7.querySelector('[data-glass-panel="frosted"]');
        const filter = lab7.querySelector('filter');
        const feImage = filter?.querySelector('feImage');
        optics = {
          liquidFilter: liquid ? getComputedStyle(liquid).backdropFilter || getComputedStyle(liquid).webkitBackdropFilter : '',
          frostedFilter: frosted ? getComputedStyle(frosted).backdropFilter || getComputedStyle(frosted).webkitBackdropFilter : '',
          displacementMaps: filter ? filter.querySelectorAll('feDisplacementMap').length : 0,
          specular: filter ? filter.querySelectorAll('feSpecularLighting').length : 0,
          mapHrefLength: feImage ? (feImage.getAttribute('href') || '').length : 0,
        };
      }

      return {
        labelCount: labels.length,
        issues,
        dimChecks,
        heroTags,
        specimens,
        optics,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      };
    });

    // Pixel-level proof that the liquid panel bends the backdrop differently from frosted glass
    let opticsDiff = null;
    if (combo.tag === 'en_light_1440' || combo.tag === 'zh_dark_1440') {
      try {
        const frosted = page.locator('#lab-7 [data-glass-panel="frosted"]');
        const liquid = page.locator('#lab-7 [data-glass-panel="liquid"]');
        await page.locator('#lab-7').scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        const a = (await frosted.screenshot()).toString('base64');
        const b = (await liquid.screenshot()).toString('base64');
        const helper = await ctx.newPage();
        opticsDiff = await helper.evaluate(
          async ([a64, b64]) => {
            const load = (s) =>
              new Promise((res) => {
                const img = new Image();
                img.onload = () => res(img);
                img.src = 'data:image/png;base64,' + s;
              });
            const [ia, ib] = await Promise.all([load(a64), load(b64)]);
            const w = Math.min(ia.width, ib.width);
            const h = Math.min(ia.height, ib.height);
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const x = c.getContext('2d');
            x.drawImage(ia, 0, 0);
            const da = x.getImageData(0, 0, w, h).data;
            x.clearRect(0, 0, w, h);
            x.drawImage(ib, 0, 0);
            const db = x.getImageData(0, 0, w, h).data;
            // compare the inner area (exclude the label text rows in the vertical middle band? compare everything)
            let sum = 0;
            let n = 0;
            for (let i = 0; i < da.length; i += 4) {
              sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
              n += 3;
            }
            return { w, h, meanAbsDiff: Math.round((sum / n) * 100) / 100 };
          },
          [a, b],
        );
        await helper.close();
      } catch (e) {
        opticsDiff = { error: String(e) };
      }
    }

    results.combos[combo.tag] = { ...res, consoleErrors, opticsDiff };
    const issueCount = res.issues.length + res.dimChecks.filter((d) => !d.endpointsMatch || !d.refOk).length;
    results.summary.issues += issueCount;
    const label = `${combo.tag}`;
    gate(`${label}: 0 label overlaps / clipping / viewport overflow`, res.issues.length === 0, res.issues.length ? JSON.stringify(res.issues.slice(0, 4)) : `${res.labelCount} labels`);
    gate(`${label}: no horizontal overflow`, res.scrollW === res.clientW, `scrollW ${res.scrollW} / clientW ${res.clientW}`);
    gate(`${label}: dimension lines anchored to measured edges`, res.dimChecks.every((d) => d.endpointsMatch && d.refOk), `${res.dimChecks.length} dimension lines`);
    gate(`${label}: hero tags identical & visible`, !!res.heroTags && res.heroTags.identical && res.heroTags.visible, res.heroTags ? `${res.heroTags.count} tags, ${res.heroTags.styles[0] || ''}` : 'missing hero');
    if (combo.theme === 'dark') {
      const low = res.specimens.filter((s) => s.ratio < 1.25);
      gate(`${label}: dark specimen vs stage contrast >= 1.25:1`, low.length === 0, low.length ? JSON.stringify(low) : `${res.specimens.length} specimens, min ${Math.min(...res.specimens.map((s) => s.ratio)).toFixed(2)}`);
    }
    gate(`${label}: 0 console/page errors`, consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    if (res.optics) {
      const o = res.optics;
      const structural = /url\(["']?#sl-lens-refraction["']?\)/.test(o.liquidFilter) && !/url\(/.test(o.frostedFilter) && o.displacementMaps === 3 && o.specular === 1 && o.mapHrefLength > 2000;
      gate(`${label}: Lab 7 real lens filter (3-pass dispersion + specular + SDF map)`, structural, `displacementMaps ${o.displacementMaps}, specular ${o.specular}, map ${o.mapHrefLength} chars`);
      if (opticsDiff) gate(`${label}: Lab 7 liquid vs frosted rendered pixels differ`, !opticsDiff.error && opticsDiff.meanAbsDiff >= 3, JSON.stringify(opticsDiff));
    }

    await ctx.close();
  }

  await browser.close();
  server.close();
  fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'docs', 'phase1-geometry-report.json'), JSON.stringify(results, null, 2));
  console.log(`\n${results.summary.checks.length - failures}/${results.summary.checks.length} geometry checks passed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  server.close();
  process.exit(1);
});
