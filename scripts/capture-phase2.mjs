// Phase 2 captures: every lab in the after and before contrast state, light and dark.
// Writes docs/screenshots/phase2/ (does not touch phase1).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'docs', 'screenshots', 'phase2');
const PORT = Number(process.env.CAPTURE_PORT || 4177);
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

const LABS = ['lab-1', 'lab-2', 'lab-3', 'lab-4', 'lab-5', 'lab-6', 'lab-7', 'lab-8'];

async function main() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem('sl-theme', t);
      } catch {}
    }, theme);
    const page = await ctx.newPage();
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `en_${theme}_1440_top.png`) });

    for (const lab of LABS) {
      const section = page.locator('#' + lab);
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const plate = section.locator('.lab-frame').first();
      await plate.screenshot({ path: path.join(OUT, `${lab}_${theme}_after.png`) });
      await section.locator('[data-contrast-toggle]').first().click();
      await page.waitForTimeout(250);
      await plate.screenshot({ path: path.join(OUT, `${lab}_${theme}_before.png`) });
      await section.locator('[data-contrast-toggle]').first().click();
      await page.waitForTimeout(150);
    }
    await ctx.close();
  }

  // Mobile contrast captures (EN light 390)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(500);
    for (const lab of ['lab-1', 'lab-6', 'lab-7']) {
      const section = page.locator('#' + lab);
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);
      const plate = section.locator('.lab-frame').first();
      await plate.screenshot({ path: path.join(OUT, `${lab}_light_390_after.png`) });
      await section.locator('[data-contrast-toggle]').first().click();
      await page.waitForTimeout(220);
      await plate.screenshot({ path: path.join(OUT, `${lab}_light_390_before.png`) });
      await section.locator('[data-contrast-toggle]').first().click();
    }
    await ctx.close();
  }

  await browser.close();
  server.close();
  console.log('Phase 2 screenshots written to docs/screenshots/phase2/');
}

main().catch((err) => {
  console.error(err);
  server.close();
  process.exit(1);
});
