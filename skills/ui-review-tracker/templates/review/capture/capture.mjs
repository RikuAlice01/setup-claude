// ui-review-tracker — ถ่ายภาพหน้าจอทุกหน้า (และหน้าต่างตามสูตร) สำหรับรีวิว
//
// อ่านอย่างเดียว: ล็อกอิน (review/login.mjs) → เปิดทุก route ใน review/config.json → ถ่ายเต็มหน้า
// → เล่นสูตรเปิดหน้าต่าง (config.json "shots") ที่ไม่ได้ติดธง writes · ไม่กดบันทึกอะไร
//
// รัน (ต้องมี playwright ในโปรเจกต์หรือ global):  node review/capture/capture.mjs
// Env: REVIEW_BASE_URL (ทับ config.baseUrl) · REVIEW_ONLY=pages|shots · REVIEW_ROUTES=/a,/b (ถ่ายเฉพาะ)
//      REVIEW_OUT=review/img-after (ถ่าย "หลังแก้" แยกโฟลเดอร์ ไม่ทับภาพก่อนแก้ที่รีวิวอ้าง)
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REVIEW = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = JSON.parse(readFileSync(join(REVIEW, 'config.json'), 'utf8'));
const OUT = process.env.REVIEW_OUT ? resolve(process.env.REVIEW_OUT) : join(REVIEW, 'img');
const BASE = process.env.REVIEW_BASE_URL || CONFIG.baseUrl || 'http://127.0.0.1:3000';
const ONLY = process.env.REVIEW_ONLY || '';
const VIEW = CONFIG.viewport || { width: 1440, height: 900 };
mkdirSync(join(OUT, 'pages'), { recursive: true });
mkdirSync(join(OUT, 'shots'), { recursive: true });

// ทุก route จากทุกหมวด (หมวดใช้ตอนแบ่งงานรีวิว)
const routes = [...new Set((CONFIG.sections || []).flatMap((s) => s.routes || []))];
const SHOTS = CONFIG.shots || [];
const slug = (r) => (r === '/' ? 'home' : r.replace(/^\//, '').replace(/[^a-z0-9-]+/gi, '_'));

const browser = await chromium.launch();
const ctx = await browser.newContext({ baseURL: BASE, viewport: VIEW, deviceScaleFactor: 1, locale: CONFIG.locale || 'th-TH', timezoneId: CONFIG.timezone || 'Asia/Bangkok' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]));

// ── ล็อกอิน: review/login.mjs export default async (page, { baseUrl, out }) ──
const loginFile = join(REVIEW, 'login.mjs');
const hooks = existsSync(loginFile) ? await import(pathToFileURL(loginFile).href) : {};
await page.goto('/');
if (hooks.default) await hooks.default(page, { baseUrl: BASE, out: OUT });

const ROUTES = (process.env.REVIEW_ROUTES || '').split(',').map((s) => s.trim()).filter(Boolean);
const wantRoute = (r) => !ROUTES.length || ROUTES.includes(r);
// login.mjs อาจ export goto(page, route) ถ้าแอปเปลี่ยนหน้าแบบพิเศษ (เช่น ยิง event แทนเปลี่ยน URL)
const goto = hooks.goto
  ? (r) => hooks.goto(page, r)
  : async (r) => {
    await page.goto(r);
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
  };

const log = { pages: [], shots: [] };

if (ONLY !== 'shots') {
  for (const route of routes) {
    if (!wantRoute(route)) continue;
    const before = errors.length;
    try {
      await goto(route);
      const file = `pages/${slug(route)}.png`;
      await page.screenshot({ path: join(OUT, file), fullPage: true, animations: 'disabled' });
      const dims = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
      log.pages.push({ route, file, errors: errors.slice(before), ...dims });
      console.log('page', route, file);
    } catch (e) {
      log.pages.push({ route, file: null, fail: String(e?.message || e).split('\n')[0] });
      console.log('FAIL page', route);
    }
  }
}

// สูตร: { id, route, open: [{click}|{clickIfPresent}|{fill,value}|{hover}|{press}|{waitFor}|{wait}], clip?, writes?, skip? }
async function runActions(actions) {
  const problems = [];
  for (const a of actions || []) {
    try {
      if ('click' in a) await page.locator(a.click).first().click({ timeout: 8000 });
      else if ('clickIfPresent' in a) { const el = page.locator(a.clickIfPresent).first(); if (await el.isVisible().catch(() => false)) await el.click({ timeout: 4000 }); }
      else if ('fill' in a) await page.locator(a.fill).first().fill(a.value, { timeout: 8000 });
      else if ('hover' in a) await page.locator(a.hover).first().hover({ timeout: 8000 });
      else if ('press' in a) await page.keyboard.press(a.press);
      else if ('waitFor' in a) await page.locator(a.waitFor).first().waitFor({ state: 'visible', timeout: 10000 });
      else if ('wait' in a) await page.waitForTimeout(a.wait);
    } catch (e) { problems.push(`${JSON.stringify(a)}: ${String(e?.message || e).split('\n')[0]}`); break; }
  }
  return problems;
}

if (ONLY !== 'pages') {
  for (const r of SHOTS) {
    if (!wantRoute(r.route)) continue;
    if (r.skip || r.writes) { log.shots.push({ id: r.id, skipped: r.skip || `writes: ${r.writes}` }); continue; }
    try {
      await goto(r.route);
      await page.keyboard.press('Escape').catch(() => {});
      const problems = await runActions(r.open);
      await page.waitForTimeout(500);
      let el = null;
      if (r.clip) { const c = page.locator(r.clip).first(); if (await c.isVisible().catch(() => false)) el = c; }
      const file = `shots/${r.id}.png`;
      if (el) await el.screenshot({ path: join(OUT, file), animations: 'disabled' });
      else await page.screenshot({ path: join(OUT, file), fullPage: true, animations: 'disabled' });
      log.shots.push({ id: r.id, route: r.route, file, clipped: !!el, problems, sourceFiles: r.sourceFiles || [] });
      console.log('shot', r.id, problems.length ? `(open problems ${problems.length})` : '');
    } catch (e) {
      log.shots.push({ id: r.id, route: r.route, file: null, fail: String(e?.message || e).split('\n')[0] });
      console.log('FAIL shot', r.id);
    }
  }
}

const prev = (() => { try { return JSON.parse(readFileSync(join(OUT, 'capture-log.json'), 'utf8')); } catch { return {}; } })();
writeFileSync(join(OUT, 'capture-log.json'), JSON.stringify({
  capturedAt: new Date().toISOString(), baseURL: BASE,
  pages: ROUTES.length ? [...(prev.pages || []).filter((p) => !ROUTES.includes(p.route)), ...log.pages] : (log.pages.length ? log.pages : prev.pages || []),
  shots: ROUTES.length ? [...(prev.shots || []).filter((x) => !log.shots.some((y) => y.id === x.id)), ...log.shots] : (log.shots.length ? log.shots : prev.shots || []),
}, null, 2));
console.log(`pages ${log.pages.length} · shots ${log.shots.filter((s) => s.file).length}/${SHOTS.length}`);
await browser.close();
