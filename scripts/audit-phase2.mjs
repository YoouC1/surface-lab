// Phase 2 audit: before/after contrasts for all 8 labs, dark Lab 2 shadow band,
// export lens structure, prose truth, token-safe code wrapping and share-key stability.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.AUDIT_PORT || 4176);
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
  { route: '/', theme: 'light', vp: { width: 390, height: 844 }, tag: 'en_light_390' },
];
const LABS = ['lab-1', 'lab-2', 'lab-3', 'lab-4', 'lab-5', 'lab-6', 'lab-7', 'lab-8'];
const EXPECTED_KEYS = ['v', 't', 'an', 'he', 'so', 'in', 'ct', 'am', 'el', 'is', 'lv', 'co', 'pr', 'sp', 'ri', 'hr', 'sh', 'hu', 'ch', 'dv', 'bg', 'tn', 'bl', 'sa', 'sc', 'sk', 'bk', 'gx', 'gy', 'rf', 'rb', 'gr', 'ed', 'pc', 'md', 'gl'];

const report = { generatedAt: new Date().toISOString(), combos: {}, checks: [] };
let failures = 0;
function gate(name, ok, detail = '') {
  report.checks.push({ name, ok: !!ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

async function pixelCompare(page, a64, b64) {
  return page.evaluate(
    async ([a, b]) => {
      const load = (s) =>
        new Promise((res) => {
          const img = new Image();
          img.onload = () => res(img);
          img.src = 'data:image/png;base64,' + s;
        });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const w = Math.min(ia.width, ib.width);
      const h = Math.min(ia.height, ib.height);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.drawImage(ia, 0, 0, w, h);
      const da = x.getImageData(0, 0, w, h).data;
      x.clearRect(0, 0, w, h);
      x.drawImage(ib, 0, 0, w, h);
      const db = x.getImageData(0, 0, w, h).data;
      let sum = 0;
      let n = 0;
      for (let i = 0; i < da.length; i += 4) {
        sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        n += 3;
      }
      return Math.round((sum / Math.max(1, n)) * 100) / 100;
    },
    [a64, b64],
  );
}

async function shadowBand(page, png64) {
  return page.evaluate(async (b64) => {
    const img = await new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.src = 'data:image/png;base64,' + b64;
    });
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data;
    const px = (ix, iy) => {
      const i = (iy * img.width + ix) * 4;
      return [d[i], d[i + 1], d[i + 2]];
    };
    const lum = ([r, g, b]) => {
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
    // The shadow band just below the card (card bottom ≈ 71.5% of the stage, matte bottom ≈ 81%).
    const stage = px(4, 4);
    let darkest = [255, 255, 255];
    let brightest = [0, 0, 0];
    let minL = 99;
    let maxL = -1;
    const cx = Math.floor(img.width / 2);
    for (let y = Math.floor(img.height * 0.735); y < Math.floor(img.height * 0.82); y++) {
      const p = px(cx, y);
      const l = lum(p);
      if (l < minL) {
        minL = l;
        darkest = p;
      }
      if (l > maxL) {
        maxL = l;
        brightest = p;
      }
    }
    // ratio against the unshadowed matte in the same band (brightest pixel) and against the stage
    return {
      stage,
      darkest,
      matte: brightest,
      ratio: Math.round(contrast(darkest, brightest) * 1000) / 1000,
      stageRatio: Math.round(contrast(darkest, stage) * 1000) / 1000,
    };
  }, png64);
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
        await new Promise((r) => setTimeout(r, 30));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(400);
    const searchBefore = await page.evaluate(() => location.search);
    const comboData = { contrasts: {}, consoleErrors };

    for (const lab of LABS) {
      const section = page.locator('#' + lab);
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(120);
      const toggles = section.locator('[data-contrast-toggle]');
      const toggleCount = await toggles.count();
      const specimen = section.locator('[data-contrast]').first();
      const afterState = await specimen.getAttribute('data-contrast');
      const sigOf = () =>
        page.evaluate((labId) => {
          const sec = document.getElementById(labId);
          if (!sec) return '';
          const parts = [];
          for (const el of sec.querySelectorAll('[data-specimen], [data-glass-panel="liquid"], [data-contrast]')) {
            const cs = getComputedStyle(el);
            parts.push(`${cs.boxShadow}|${cs.backdropFilter}|${cs.backgroundImage}|${cs.backgroundColor}`);
          }
          return parts.join('||');
        }, lab);
      if (toggleCount !== 1) {
        gate(`${combo.tag} ${lab}: exactly one contrast toggle`, false, `found ${toggleCount}`);
        continue;
      }
      // screenshot the same crop in after state
      const cropLoc = specimen;
      await cropLoc.scrollIntoViewIfNeeded();
      await page.waitForTimeout(120);
      const afterShot = (await cropLoc.screenshot()).toString('base64');
      const afterSig = await sigOf();
      await toggles.first().click();
      await page.waitForTimeout(250);
      const beforeState = await specimen.getAttribute('data-contrast');
      const beforeShot = (await cropLoc.screenshot()).toString('base64');
      const beforeSig = await sigOf();
      const sigChanged = afterSig !== beforeSig;
      const diff = await pixelCompare(page, afterShot, beforeShot);
      await toggles.first().click();
      await page.waitForTimeout(200);
      const restored = await specimen.getAttribute('data-contrast');
      const restoredShot = (await cropLoc.screenshot()).toString('base64');
      const diffRestore = await pixelCompare(page, afterShot, restoredShot);
      const searchAfter = await page.evaluate(() => location.search);
      comboData.contrasts[lab] = { afterState, beforeState, restored, diff, diffRestore, sigChanged };
      gate(
        `${combo.tag} ${lab}: contrast after → before → after`,
        toggleCount === 1 && afterState === 'after' && beforeState === 'before' && restored === 'after' && (diff > 2 || sigChanged) && diffRestore < 1,
        `pixel diff ${diff}, recipe style changed ${sigChanged}, restore diff ${diffRestore}`,
      );
      if (searchAfter !== searchBefore) gate(`${combo.tag} ${lab}: toggle leaves location.search untouched`, false, `${searchBefore} → ${searchAfter}`);
    }
    gate(`${combo.tag}: toggle never changes location.search`, (await page.evaluate(() => location.search)) === searchBefore, `"${searchBefore}"`);

    // ---- dark Lab 2 shadow band (after state) ----
    if (combo.theme === 'dark') {
      const stages = page.locator('#lab-2 [data-contrast] > div');
      await stages.nth(0).scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const naive = await shadowBand(page, (await stages.nth(0).screenshot()).toString('base64'));
      const layered = await shadowBand(page, (await stages.nth(1).screenshot()).toString('base64'));
      comboData.lab2Shadow = { naive, layered };
      const ok = Math.max(naive.ratio, layered.ratio) >= 1.15 && !(naive.ratio <= 1.05 && layered.ratio <= 1.05);
      gate(`${combo.tag} Lab 2: dark shadow band readable on the matte (>= 1.15:1)`, ok, `naive ${naive.ratio} (vs stage ${naive.stageRatio}), layered ${layered.ratio} (vs stage ${layered.stageRatio})`);
    }

    // ---- export lens + code wrap + share keys ----
    if (combo.tag === 'en_light_1440') {
      await page.locator('#lab-7').scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const live = await page.evaluate(() => {
        const filter = document.querySelector('#lab-7 filter');
        return {
          feImage: filter ? filter.querySelectorAll('feImage').length : 0,
          disp: filter ? filter.querySelectorAll('feDisplacementMap').length : 0,
          spec: filter ? filter.querySelectorAll('feSpecularLighting').length : 0,
          turbulence: filter ? filter.querySelectorAll('feTurbulence').length : 0,
        };
      });
      comboData.liveLens = live;
      gate('live Lab 7 filter: feImage + 3 feDisplacementMap + feSpecularLighting, no turbulence', live.feImage === 1 && live.disp === 3 && live.spec === 1 && live.turbulence === 0, JSON.stringify(live));

      // status sits under the liquid panel (not the frosted one)
      const status = await page.evaluate(() => {
        const s = document.querySelector('#lab-7 [role="status"]');
        const liquid = document.querySelector('#lab-7 [data-glass-panel="liquid"]');
        const frosted = document.querySelector('#lab-7 [data-glass-panel="frosted"]');
        if (!s || !liquid || !frosted) return null;
        const sr = s.getBoundingClientRect();
        const lr = liquid.closest('.lab-stage').getBoundingClientRect();
        const fr = frosted.closest('.lab-stage').getBoundingClientRect();
        return { text: s.textContent.trim(), statusLeft: Math.round(sr.left), liquidLeft: Math.round(lr.left), frostedRight: Math.round(fr.right) };
      });
      gate(
        'Lab 7 status names the liquid panel and sits under it',
        !!status && /liquid|液态/i.test(status.text) && status.statusLeft >= status.frostedRight - 2 && status.statusLeft <= status.liquidLeft + 2,
        JSON.stringify(status),
      );

      const prose = await page.evaluate(() => document.querySelector('#lab-7')?.textContent || '');
      gate('Lab 7 prose no longer calls the lens map fractal noise', !/fractal noise/i.test(prose) && !/分形噪声/.test(prose), '');

      // export pane: select svg tab
      const tabs = page.locator('#export [data-format-tab]');
      await page.locator('#export').scrollIntoViewIfNeeded();
      await page.locator('#export [data-format-tab="svg"]').click();
      await page.waitForTimeout(100);
      const svgText = await page.locator('#export pre').innerText();
      const refraction = (svgText.match(/<filter id="sl-liquid-refraction"[\s\S]*?<\/filter>/) || [''])[0];
      const exportLens = {
        feImage: (refraction.match(/<feImage/g) || []).length,
        disp: (refraction.match(/<feDisplacementMap/g) || []).length,
        spec: (refraction.match(/<feSpecularLighting/g) || []).length,
        turbulence: (refraction.match(/<feTurbulence/g) || []).length,
        hasMap: /data:image\/png;base64,/.test(refraction),
        grainTurbulence: /<filter id="sl-glass-grain"[\s\S]*?feTurbulence[\s\S]*?<\/filter>/.test(svgText),
      };
      comboData.exportLens = exportLens;
      gate(
        'SVG export matches the Lab 7 lens (feImage map, 3 displacements, specular, grain-only turbulence)',
        exportLens.feImage === 1 && exportLens.disp === 3 && exportLens.spec === 1 && exportLens.turbulence === 0 && exportLens.hasMap && exportLens.grainTurbulence,
        JSON.stringify(exportLens),
      );

      // share keys stable
      await page.locator('#export [data-format-tab="share"]').click();
      await page.waitForTimeout(100);
      const shareUrl = await page.locator('#export pre').innerText();
      const keys = [...new URL(shareUrl).searchParams.keys()];
      comboData.shareKeys = keys;
      gate('share URL keys unchanged (v=1, same 36 keys)', JSON.stringify([...keys].sort()) === JSON.stringify([...EXPECTED_KEYS].sort()), `${keys.length} keys`);

      // code wrap: tokens stay on one line or the pane scrolls
      await page.locator('#export [data-format-tab="css"]').click();
      await page.waitForTimeout(100);
      const wrap = await page.evaluate(() => {
        const pre = document.querySelector('#export pre');
        if (!pre) return { broken: ['no pre'] };
        const broken = [];
        const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const text = node.textContent || '';
          const re = /(?:oklch|rgba?|hsla?)\([^)]*\)/g;
          let m;
          while ((m = re.exec(text))) {
            const range = document.createRange();
            range.setStart(node, m.index);
            range.setEnd(node, m.index + m[0].length);
            const rects = [...range.getClientRects()].filter((r) => r.width > 0);
            const lines = new Set(rects.map((r) => Math.round(r.top)));
            if (lines.size > 1) broken.push(m[0].slice(0, 40));
          }
        }
        const cs = getComputedStyle(pre);
        return { broken, scrollable: cs.overflowX === 'auto' || cs.overflowX === 'scroll', scrollW: pre.scrollWidth, clientW: pre.clientWidth };
      });
      comboData.codeWrap = wrap;
      gate('export CSS: no value token is split across lines', Array.isArray(wrap.broken) && wrap.broken.length === 0 && wrap.scrollable, JSON.stringify({ broken: wrap.broken.slice(0, 3), scrollW: wrap.scrollW, clientW: wrap.clientW }));
    }

    gate(`${combo.tag}: 0 console/page errors`, consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));
    report.combos[combo.tag] = comboData;
    await ctx.close();
  }

  // ZH prose truth
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(base + '/zh/', { waitUntil: 'networkidle' });
    const prose = await page.evaluate(() => document.querySelector('#lab-7')?.textContent || '');
    gate('ZH Lab 7 prose no longer calls the lens map fractal noise', !/分形噪声/.test(prose) && !/fractal noise/i.test(prose), '');
    await ctx.close();
  }

  await browser.close();
  server.close();
  fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'docs', 'phase2-audit-report.json'), JSON.stringify(report, null, 2));
  console.log(`\n${report.checks.length - failures}/${report.checks.length} Phase 2 checks passed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  server.close();
  process.exit(1);
});
