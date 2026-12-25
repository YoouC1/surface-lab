// Browser verification for Surface & Light Lab.
// Serves the production build from dist/ with SPA fallback and drives headless Google Chrome
// via playwright-core. Writes screenshots to docs/screenshots/ and a JSON report to
// docs/verification-report.json. Exits non-zero when any check fails.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const PORT = Number(process.env.VERIFY_PORT || 4173);
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

fs.mkdirSync(SHOTS, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let filePath = path.join(DIST, decodeURIComponent(url.pathname));
    if (!filePath.startsWith(DIST)) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(500).end();
  }
});

const results = [];
let failures = 0;
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

function attachCollectors(page, bucket) {
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      bucket.console.push(`${type}: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => bucket.pageErrors.push(String(err)));
  page.on('requestfailed', (req) => {
    const f = req.failure();
    bucket.failedRequests.push(`${req.url()} (${f ? f.errorText : 'unknown'})`);
  });
  page.on('response', (resp) => {
    if (resp.status() >= 400) bucket.badResponses.push(`${resp.status()} ${resp.url()}`);
  });
}

async function main() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  });

  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ];
  const routes = ['/', '/zh', '/zh/'];

  // 1. Render matrix: route × theme × viewport
  for (const route of routes) {
    for (const theme of ['light', 'dark']) {
      for (const vp of viewports) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: theme,
          deviceScaleFactor: vp.name === 'mobile' ? 2 : 1,
        });
        await context.addInitScript((t) => {
          try {
            window.localStorage.setItem('sl-theme', t);
          } catch {}
        }, theme);
        const page = await context.newPage();
        const bucket = { console: [], pageErrors: [], failedRequests: [], badResponses: [] };
        attachCollectors(page, bucket);
        const resp = await page.goto(base + route, { waitUntil: 'networkidle' });
        await page.waitForTimeout(350);
        const expectedLang = route === '/' ? 'en' : 'zh-CN';
        const htmlLang = await page.evaluate(() => document.documentElement.lang);
        const dataTheme = await page.evaluate(() => document.documentElement.dataset.theme);
        const title = await page.title();
        const labCount = await page.locator('section[id^="lab-"]').count();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const slug = `${route === '/' ? 'en' : 'zh'}_${theme}_${vp.name}`.replace(/^\/|\/$/g, '');
        await page.screenshot({ path: path.join(SHOTS, `${slug}.png`), fullPage: false });
        check(
          `render ${route} [${theme}/${vp.name}]`,
          resp && resp.status() === 200 && htmlLang === expectedLang && dataTheme === theme && labCount === 8 && overflow <= 1 && bucket.console.length === 0 && bucket.pageErrors.length === 0 && bucket.failedRequests.length === 0 && bucket.badResponses.length === 0,
          JSON.stringify({
            status: resp ? resp.status() : null,
            htmlLang,
            dataTheme,
            title,
            labCount,
            overflow,
            console: bucket.console,
            pageErrors: bucket.pageErrors,
            failedRequests: bucket.failedRequests,
            badResponses: bucket.badResponses,
          }),
        );
        await context.close();
      }
    }
  }

  // Full-page screenshots for design review (desktop + mobile, light + dark, en + zh)
  for (const route of ['/', '/zh/']) {
    for (const theme of ['light', 'dark']) {
      for (const vp of viewports) {
        const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: theme });
        await context.addInitScript((t) => {
          try {
            window.localStorage.setItem('sl-theme', t);
          } catch {}
        }, theme);
        const page = await context.newPage();
        await page.goto(base + route, { waitUntil: 'networkidle' });
        await page.waitForTimeout(350);
        const slug = `${route === '/' ? 'en' : 'zh'}_${theme}_${vp.name}_full`;
        await page.screenshot({ path: path.join(SHOTS, `${slug}.png`), fullPage: true });
        await context.close();
      }
    }
  }

  // 2. Functional checks at desktop light
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const bucket = { console: [], pageErrors: [], failedRequests: [], badResponses: [] };
  attachCollectors(page, bucket);
  await page.goto(base + '/', { waitUntil: 'networkidle' });

  // 2a. Theme toggle
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.locator('aside.sidebar button[role="switch"]').click();
  await page.waitForTimeout(150);
  const after = await page.evaluate(() => document.documentElement.dataset.theme);
  const stored = await page.evaluate(() => localStorage.getItem('sl-theme'));
  check('theme toggle flips data-theme and persists', before !== after && stored === after, `${before} → ${after} (stored ${stored})`);
  await page.locator('aside.sidebar button[role="switch"]').click();
  await page.waitForTimeout(100);

  // 2b. Lab 1 slider → language switch preserves values & URL
  const angleSlider = page.locator('#lab-1 input[type="range"]').first();
  await angleSlider.evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, '210');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(120);
  const angleBefore = await page.locator('#lab-1 .field-value').first().innerText();
  // set a second lab control (lab 3 slider)
  const levelSlider = page.locator('#lab-3 input[type="range"]').first();
  await levelSlider.evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, '4');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(120);
  const levelBefore = await page.locator('#lab-3 .field-value').first().innerText();

  await page.locator('aside.sidebar button[lang="zh-CN"]').click();
  await page.waitForTimeout(250);
  const urlAfter = page.evaluate(() => location.pathname);
  const langAfter = await page.evaluate(() => document.documentElement.lang);
  const angleAfter = await page.locator('#lab-1 .field-value').first().innerText();
  const levelAfter = await page.locator('#lab-3 .field-value').first().innerText();
  check(
    'language switch updates URL + lang and preserves lab state',
    (await urlAfter) === '/zh/' && langAfter === 'zh-CN' && angleAfter === angleBefore && levelAfter === levelBefore && angleBefore.includes('210') && levelBefore.includes('L4'),
    JSON.stringify({ urlAfter: await urlAfter, langAfter, angleBefore, angleAfter, levelBefore, levelAfter }),
  );

  // 2c. Mobile drawer + TOC accessible? (skip here, covered in render)
  // 2d. Export suite (tabbed appendix): click each format tab, then its copy button, verify clipboard
  const tabs = page.locator('#export [data-format-tab]');
  const tabCount = await tabs.count();
  const exportTexts = {};
  for (let i = 0; i < tabCount; i++) {
    const tab = tabs.nth(i);
    const fmt = await tab.getAttribute('data-format-tab');
    await tab.scrollIntoViewIfNeeded();
    await tab.click();
    await page.waitForTimeout(90);
    if (fmt === 'png') continue;
    const paneBtn = page.locator('#export [role="tabpanel"] button').first();
    const label = (await paneBtn.innerText()).trim();
    await paneBtn.click();
    await page.waitForTimeout(150);
    const text = await page.evaluate(() => navigator.clipboard.readText());
    exportTexts[label] = text.length;
    check(`export "${fmt}" copies non-empty text`, typeof text === 'string' && text.length > 20, `${label}: ${text.length} chars`);
  }
  check('all five text exports produced output', Object.keys(exportTexts).length === 5, JSON.stringify(exportTexts));

  // 2e. PNG download
  await tabs.nth(tabCount - 1).click();
  await page.waitForTimeout(90);
  const pngBtn = page.locator('#export [role="tabpanel"] button').first();
  await pngBtn.scrollIntoViewIfNeeded();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), pngBtn.click()]);
  const pngPath = await download.path();
  const pngSize = pngPath ? fs.statSync(pngPath).size : 0;
  if (pngPath) fs.copyFileSync(pngPath, path.join(SHOTS, 'specimen-card_zh.png'));
  check('PNG specimen downloads a non-empty image', pngSize > 5000, `${pngSize} bytes (${download.suggestedFilename()})`);

  // 2f. Tokens JSON download
  const tokensTab = page.locator('#export [data-format-tab="tokens"]');
  await tokensTab.click();
  await page.waitForTimeout(90);
  const jsonBtn = page.locator('#export [role="tabpanel"] button', { hasText: /\.json/ }).first();
  await jsonBtn.scrollIntoViewIfNeeded();
  const [jsonDl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), jsonBtn.click()]);
  const jsonPath = await jsonDl.path();
  let jsonOk = false;
  if (jsonPath) {
    const txt = fs.readFileSync(jsonPath, 'utf8');
    try {
      const parsed = JSON.parse(txt);
      jsonOk = !!parsed.$description && !!parsed.elevation;
    } catch {
      jsonOk = false;
    }
  }
  check('tokens JSON download parses as valid DTCG JSON', jsonOk, jsonPath ? `${fs.statSync(jsonPath).size} bytes` : 'no file');

  // 2g. Share URL restores state after reload
  await page.locator('#export [data-format-tab="share"]').click();
  await page.waitForTimeout(90);
  const shareBtn = page.locator('#export [role="tabpanel"] button').first();
  await shareBtn.scrollIntoViewIfNeeded();
  await shareBtn.click();
  await page.waitForTimeout(150);
  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  const sharePage = await context.newPage();
  const shareBucket = { console: [], pageErrors: [], failedRequests: [], badResponses: [] };
  attachCollectors(sharePage, shareBucket);
  await sharePage.goto(shareUrl, { waitUntil: 'networkidle' });
  await sharePage.waitForTimeout(200);
  const restoredAngle = await sharePage.locator('#lab-1 .field-value').first().innerText();
  const restoredLevel = await sharePage.locator('#lab-3 .field-value').first().innerText();
  const restoredLang = await sharePage.evaluate(() => document.documentElement.lang);
  check(
    'share URL restores state after reload (zh)',
    restoredAngle === angleBefore && restoredLevel === levelBefore && restoredLang === 'zh-CN',
    JSON.stringify({ shareUrl: shareUrl.slice(0, 140), restoredAngle, restoredLevel }),
  );
  // also restore on / (English path)
  const enShare = shareUrl.replace('/zh/', '/');
  await sharePage.goto(enShare, { waitUntil: 'networkidle' });
  await sharePage.waitForTimeout(200);
  const restoredEn = await sharePage.locator('#lab-1 .field-value').first().innerText();
  check('share URL restores state on / as well', restoredEn === angleBefore, `${restoredEn}`);
  await sharePage.close();

  check('no console/page errors during functional flow', bucket.console.length === 0 && bucket.pageErrors.length === 0 && bucket.failedRequests.length === 0 && bucket.badResponses.length === 0, JSON.stringify(bucket));

  await context.close();

  // 3. Mobile 360px overflow + drawer
  const mctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const mpage = await mctx.newPage();
  const mbucket = { console: [], pageErrors: [], failedRequests: [], badResponses: [] };
  attachCollectors(mpage, mbucket);
  await mpage.goto(base + '/zh/', { waitUntil: 'networkidle' });
  await mpage.waitForTimeout(300);
  const mOverflow = await mpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await mpage.locator('header.mobile-bar button').first().click();
  await mpage.waitForTimeout(250);
  const drawerVisible = await mpage.locator('.drawer').isVisible();
  await mpage.screenshot({ path: path.join(SHOTS, 'zh_light_mobile360_drawer.png') });
  await mpage.keyboard.press('Escape');
  await mpage.waitForTimeout(200);
  const drawerClosed = (await mpage.locator('.drawer').count()) === 0;
  check('360px has no horizontal overflow and drawer opens/closes', mOverflow <= 1 && drawerVisible && drawerClosed && mbucket.console.length === 0 && mbucket.pageErrors.length === 0, JSON.stringify({ mOverflow, drawerVisible, drawerClosed, console: mbucket.console }));
  await mctx.close();

  // 4. vercel.json validity
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const sources = vercel.rewrites.map((r) => r.source);
  check('vercel.json is valid and keeps SPA rewrites for /, /zh, /zh/', ['/', '/zh', '/zh/'].every((s) => sources.includes(s)), sources.join(', '));

  await browser.close();
  server.close();

  const report = { generatedAt: new Date().toISOString(), total: results.length, failed: failures, results };
  fs.writeFileSync(path.join(ROOT, 'docs', 'verification-report.json'), JSON.stringify(report, null, 2));
  console.log(`\n${results.length - failures}/${results.length} checks passed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  server.close();
  process.exit(1);
});
