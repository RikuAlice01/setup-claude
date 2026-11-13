// ui-review-tracker — พิมพ์ review/index.html เป็น review/review.pdf ด้วย Chromium ของ Playwright
// รัน: node review/capture/pdf.mjs   (หลัง python review/capture/build_html.py)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REVIEW = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const title = (() => { try { return JSON.parse(readFileSync(join(REVIEW, 'config.json'), 'utf8')).title; } catch { return 'รีวิว UI'; } })();
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(pathToFileURL(join(REVIEW, 'index.html')).href, { waitUntil: 'networkidle', timeout: 120000 });
await p.evaluate(() => document.fonts.ready);
await p.pdf({
  path: join(REVIEW, 'review.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#64748b;">${title} · หน้า <span class="pageNumber"></span>/<span class="totalPages"></span></div>`,
});
console.log('wrote', join(REVIEW, 'review.pdf'));
await b.close();
