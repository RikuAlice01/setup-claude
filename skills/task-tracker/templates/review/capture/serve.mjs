// task-tracker — เซิร์ฟเวอร์เล็กในเครื่องสำหรับหน้าจัดการงาน (review/index.html: แผน + รีวิว)
//
// เปิด:  node review/capture/serve.mjs     แล้วเข้าลิงก์ที่พิมพ์ออกมา (พอร์ต: REVIEW_PORT หรือ config.json "port")
// - เสิร์ฟไฟล์ใน review/ (อ่านอย่างเดียว ไม่ออกนอกโฟลเดอร์)
// - GET  /state.json            สถานะทั้งหมด (การตัดสินใจของเจ้าของงาน + สถานะงานที่ Claude ตั้ง)
// - POST /api/decision {id, d}  เจ้าของงานกด "ต้องการให้แก้"/"คงเดิมไว้" (d = 'fix' | 'keep' | null)
// สถานะงาน (todo/doing/done) Claude แก้ใน review/state.json โดยตรง · หน้าเว็บดึงใหม่ทุก 10 วินาที
// ฟังเฉพาะ 127.0.0.1 — ไม่เปิดให้เครื่องอื่นในวงแลน
import { createServer } from 'node:http';
import { readFile, writeFile, rename, readdir } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STATE = join(ROOT, 'state.json');
const CONFIG = await readFile(join(ROOT, 'config.json'), 'utf8').then(JSON.parse).catch(() => ({}));
const PORT = Number(process.env.REVIEW_PORT || CONFIG.port || 4890);
// แผนงาน (อยู่ใน git) — ค่าเริ่ม <ราก>/plan · ตั้งใน config.json "planDir" (สัมพัทธ์กับ review/)
const PLAN_DIR = resolve(ROOT, CONFIG.planDir || '../plan');
const readJson = async (f) => JSON.parse(await readFile(f, 'utf8'));
async function loadPlan() {
  const plan = await readJson(join(PLAN_DIR, 'plan.json'));
  const sections = {}; const blocks = {};
  for (const it of plan.layout || []) {
    if (it.section) sections[it.section] = await readFile(join(PLAN_DIR, 'sections', `${it.section}.md`), 'utf8').catch(() => '');
    if (it.block) blocks[it.block] = await readFile(join(PLAN_DIR, 'blocks', it.block), 'utf8').catch(() => '');
  }
  return { plan, sections, blocks };
}
const readBody = async (req) => { let b = ''; for await (const c of req) { b += c; if (b.length > 20_000) throw new Error('too large'); } return JSON.parse(b || '{}'); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.md': 'text/markdown; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };

const readState = async () => {
  try { return JSON.parse(await readFile(STATE, 'utf8')); } catch { return { items: {} }; }
};
// เขียนทับแบบอะตอม (เขียนไฟล์ชั่วคราวแล้ว rename) — กันไฟล์ขาดครึ่งถ้าเขียนชนกับ Claude
let chain = Promise.resolve();
const writeState = (fn) => (chain = chain.then(async () => {
  const s = await readState();
  fn(s);
  s.updatedAt = new Date().toISOString();
  await writeFile(STATE + '.tmp', JSON.stringify(s, null, 1), 'utf8');
  await rename(STATE + '.tmp', STATE);
  return s;
}));

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname === '/api/decision') {
      let body = '';
      for await (const c of req) { body += c; if (body.length > 10_000) throw new Error('too large'); }
      const { id, d } = JSON.parse(body || '{}');
      if (typeof id !== 'string' || !/^[\w-]+:\d+:x?\d+$/.test(id) || ![null, 'fix', 'keep'].includes(d)) {
        res.writeHead(400).end('bad input');
        return;
      }
      const s = await writeState((st) => {
        const it = (st.items[id] = st.items[id] || {});
        if (d) it.d = d; else delete it.d;
        it.decidedAt = new Date().toISOString();
      });
      res.writeHead(200, { 'Content-Type': TYPES['.json'] }).end(JSON.stringify(s.items[id]));
      return;
    }
    // เจ้าของงานตอบคำถามในส่วน "รอคุณตัดสินใจ" {qid, a: 0|1|2|'other'|null, other?: string}
    if (req.method === 'POST' && url.pathname === '/api/answer') {
      let body = '';
      for await (const c of req) { body += c; if (body.length > 10_000) throw new Error('too large'); }
      const { qid, a, other } = JSON.parse(body || '{}');
      if (typeof qid !== 'string' || !/^q\d+$/.test(qid) || ![null, 0, 1, 2, 'other'].includes(a)
        || (other !== undefined && (typeof other !== 'string' || other.length > 2000))) {
        res.writeHead(400).end('bad input');
        return;
      }
      let found = true;
      const s = await writeState((st) => {
        const q = st.questions && st.questions[qid];
        if (!q) { found = false; return; }
        if (a === null) { delete q.a; delete q.other; delete q.answeredAt; return; }
        q.a = a;
        if (a === 'other') q.other = (other || '').trim(); else delete q.other;
        q.answeredAt = new Date().toISOString();
      });
      if (!found) { res.writeHead(404).end('no such question'); return; }
      res.writeHead(200, { 'Content-Type': TYPES['.json'] }).end(JSON.stringify(s.questions[qid]));
      return;
    }
    // แผน: อ่านสด (Claude แก้ plan/ แล้วหน้าเว็บเห็นภายใน 15 วินาที)
    if (req.method === 'GET' && url.pathname === '/api/plan') {
      res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(await loadPlan()));
      return;
    }
    // เจ้าของงานตอบงานที่รอเคาะในแผน {id: '<§>', text}
    if (req.method === 'POST' && url.pathname === '/api/plan/answer') {
      const { id, text } = await readBody(req);
      if (typeof id !== 'string' || !/^\d+$/.test(id) || typeof text !== 'string' || !text.trim() || text.length > 4000) { res.writeHead(400).end('bad input'); return; }
      const s = await writeState((st) => { (st.planAnswers = st.planAnswers || {})[id] = { text: text.trim(), at: new Date().toISOString() }; });
      res.writeHead(200, { 'Content-Type': TYPES['.json'] }).end(JSON.stringify(s.planAnswers[id]));
      return;
    }
    // เจ้าของงานสั่งงานใหม่จากหน้าเว็บ {text} — Claude ย้ายลงแผน (plan.py new) แล้วตั้ง moved: true
    if (req.method === 'POST' && url.pathname === '/api/plan/inbox') {
      const { text } = await readBody(req);
      if (typeof text !== 'string' || !text.trim() || text.length > 4000) { res.writeHead(400).end('bad input'); return; }
      const s = await writeState((st) => { (st.planInbox = st.planInbox || []).push({ text: text.trim(), at: new Date().toISOString() }); });
      res.writeHead(200, { 'Content-Type': TYPES['.json'] }).end(JSON.stringify(s.planInbox.at(-1)));
      return;
    }
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = normalize(join(ROOT, rel));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
  } catch (e) {
    res.writeHead(e?.code === 'ENOENT' ? 404 : 500).end(String(e?.message || e));
  }
}).listen(PORT, '127.0.0.1', () => console.log(`task tracker: http://localhost:${PORT}/`));
