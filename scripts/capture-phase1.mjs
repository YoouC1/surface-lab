// Phase 1 section capture matrix — writes full-page and per-section screenshots
// to docs/screenshots/phase1/. Serves dist/ on AUDIT_PORT (default 4175).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'docs', 'screenshots', 'phase1');
const PORT = Number(process.env.CAPTURE_PORT || 4175);
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
fs.mkdirSync(OUT, { recursive: true });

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

const ALL_IDS = ['intro', 'lab-1', 'lab-2', 'lab-3', 'lab-4', 'lab-5', 'lab-6', 'lab-7', 'lab-8', 'export', 'cloud-gallery', 'references'];

async function run(browser, base, route, theme, vp, tag, only) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  await ctx.addInitScript((t) => {
    try {
      localStorage.setItem('sl-theme', t);
    } catch {}
  }, theme);
  const page = await ctx.newPage();
  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 45));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, `${tag}_top.png`) });
  await page.screenshot({ path: path.join(OUT, `${tag}_full.png`), fullPage: true });
  for (const id of only || ALL_IDS) {
    const el = page.locator('#' + id);
    if ((await el.count()) > 0) {
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await el.screenshot({ path: path.join(OUT, `${tag}_${id}.png`) });
    }
  }
  await ctx.close();
}

async function main() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  await run(browser, base, '/', 'light', { width: 1440, height: 900 }, 'en_light_1440');
  await run(browser, base, '/zh/', 'dark', { width: 1440, height: 900 }, 'zh_dark_1440');
  await run(browser, base, '/', 'dark', { width: 1440, height: 900 }, 'en_dark_1440', ['intro', 'lab-1', 'lab-2', 'lab-4', 'lab-7', 'cloud-gallery']);
  await run(browser, base, '/zh/', 'light', { width: 1440, height: 900 }, 'zh_light_1440', ['intro', 'lab-1', 'lab-6', 'export']);
  await run(browser, base, '/', 'light', { width: 390, height: 844 }, 'en_light_390', ['intro', 'lab-1', 'lab-3', 'lab-7', 'export', 'cloud-gallery']);
  await run(browser, base, '/zh/', 'dark', { width: 390, height: 844 }, 'zh_dark_390', ['intro', 'lab-2', 'lab-6', 'lab-8']);
  await browser.close();
  server.close();
  console.log('Phase 1 screenshots written to docs/screenshots/phase1/');
}

main().catch((err) => {
  console.error(err);
  server.close();
  process.exit(1);
});
