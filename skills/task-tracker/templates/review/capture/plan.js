// task-tracker — แท็บ ภาพรวม · แผน · รอเคาะ (แผน)
// ข้อมูลแผนมาจาก plan/plan.json + plan/sections/*.md (GET /api/plan) · เปิดเป็นไฟล์ตรงๆ ใช้ชุดที่ฝังไว้ตอน build
// เจ้าของงาน: ตอบงานที่รอเคาะ (POST /api/plan/answer) · สั่งงานใหม่ (POST /api/plan/inbox) · Claude ย้ายลงแผนด้วย plan.py
(function () {
  const T = () => window.__TRK__;
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let PLAN = window.__PLAN__ || null;
  let st = { questions: {}, planAnswers: {}, planInbox: [] };
  let live = false;

  // ── สถานะจากอีโมจินำหน้าช่องสถานะ ──
  const STATUSES = [
    ['doing', '🔵', 'กำลังทำ'], ['todo', '⚪', 'ยังไม่เริ่ม'], ['waiting', '🟡', 'รอเคาะ'],
    ['blocked', '🟠', 'รอคนอื่นลงมือ'], ['closed', '🟣', 'ปิดแล้ว รอสรุป'], ['optional', '⚫', 'เลือกได้'],
  ];
  const statusOf = (cell) => (STATUSES.find(([, e]) => String(cell).trim().startsWith(e)) || ['other', '', 'อื่นๆ'])[0];

  // ── markdown ย่อส่วน (หัวข้อ · ย่อหน้า · รายการ · ตาราง · โค้ด · อ้างอิง) — พอสำหรับ PLAN ไม่ต้องพึ่งไลบรารี/เน็ต ──
  function inline(t) {
    const codes = [];
    t = esc(t).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, l, u) => `<a href="${u}" target="_blank" rel="noopener">${l}</a>`)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
    return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
  }
  function md(src) {
    const lines = String(src || '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^\s*(```|~~~)/.test(l)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*(```|~~~)/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
        continue;
      }
      const h = l.match(/^(#{1,6})\s+(.*)$/);
      if (h) { const n = Math.min(6, h[1].length + 1); out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
      if (/^\s*\|/.test(l)) {
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
        const body = rows.filter((r) => !/^\s*\|[\s:|-]+\|\s*$/.test(r));
        out.push(`<table class="trk-table">${body.map((r, k) => `<tr>${cells(r).map((c) => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('')}</tr>`).join('')}</table>`);
        continue;
      }
      if (/^\s*>/.test(l)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push(`<blockquote>${md(buf.join('\n').replace(/^\[!\w+\]\s*/, ''))}</blockquote>`);
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
        const ordered = /^\s*\d+\./.test(l);
        const items = [];
        while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
          if (/^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''));
          else items[items.length - 1] += ' ' + lines[i].trim();
          i++;
        }
        out.push(`<${ordered ? 'ol' : 'ul'}>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
        continue;
      }
      if (/^<!--/.test(l.trim())) { while (i < lines.length && !lines[i].includes('-->')) i++; i++; continue; }
      if (!l.trim()) { i++; continue; }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*\||\s*>|\s*([-*]|\d+\.)\s|\s*```)/.test(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join(' '))}</p>`);
    }
    return out.join('\n');
  }

  // ── ภาคของแต่ละหมวด (ไล่ตาม layout: บล็อกที่มี "# ภาค N" เปลี่ยนภาค) ──
  function partsOf(plan) {
    const map = {};
    let part = 1;
    for (const it of plan.plan.layout) {
      if (it.block) { const m = (plan.blocks[it.block] || '').match(/^# ภาค (\d+)/m); if (m) part = Number(m[1]); }
      if (it.section) map[it.section] = part;
    }
    return map;
  }

  let pFilter = '';
  let pSearch = '';
  const opened = new Set();
  function paintPlan() {
    const host = document.getElementById('trk-plan');
    if (!host) return;
    if (!PLAN) { host.innerHTML = '<p class="trk-count">ยังไม่มีแผน — รัน plan.py import หรือ plan.py new</p>'; return; }
    const tasks = PLAN.plan.tasks;
    const count = (k) => tasks.filter((t) => statusOf(t.status) === k).length;
    const chips = [['', 'ทั้งหมด', tasks.length], ...STATUSES.map(([k, e, l]) => [k, `${e} ${l}`, count(k)])]
      .filter(([k, , n]) => !k || n)
      .map(([k, l, n]) => `<button type="button" class="trk-qf${pFilter === k ? ' on' : ''}" data-pf="${k}">${l} <b>${n}</b></button>`).join('');
    const q = pSearch.trim().toLowerCase();
    const rows = tasks.filter((t) => (!pFilter || statusOf(t.status) === pFilter)
      && (!q || (`§${t.id} ${t.task} ${t.status} ${t.next} ${PLAN.sections[t.id] || ''}`).toLowerCase().includes(q)));
    host.innerHTML = `<div class="trk-filters">${chips}<input type="search" class="trk-psearch" placeholder="ค้นหาในแผน (§ · คำ)" value="${esc(pSearch)}"><span class="trk-count">${rows.length} งาน</span></div>`
      + `<table class="trk-table trk-list trk-plan"><thead><tr><th>§</th><th>งาน</th><th>สถานะปัจจุบัน</th><th>ขั้นถัดไป / ติดอะไร</th></tr></thead><tbody>`
      + rows.map((t) => {
        const k = statusOf(t.status);
        const open = opened.has(t.id);
        return `<tr class="trk-prow p-${k}" data-pid="${esc(t.id)}" id="plan-${esc(t.id)}"><td class="mono"><b>${esc(t.id)}</b></td><td>${inline(t.task)}</td><td>${inline(t.status)}</td><td>${inline(t.next)}</td></tr>`
          + (open ? `<tr class="trk-psec"><td colspan="4">${PLAN.sections[t.id] ? md(PLAN.sections[t.id]) : '<p class="trk-count">ไม่มีหมวดเนื้อหา</p>'}</td></tr>` : '');
      }).join('') + `</tbody></table>`;
  }

  function waitingRows() { return PLAN ? PLAN.plan.tasks.filter((t) => statusOf(t.status) === 'waiting') : []; }
  window.__PLAN_WAITING__ = () => waitingRows().filter((t) => !(st.planAnswers || {})[t.id]).length;

  function paintPlanWaiting() {
    const host = document.getElementById('trk-pwaiting');
    if (!host) return;
    const ans = st.planAnswers || {};
    const rows = waitingRows();
    const inbox = (st.planInbox || []).filter((x) => !x.moved);
    host.innerHTML = `<h2 class="trk-q-title">งานในแผนที่รอคุณเคาะ</h2>`
      + (rows.length ? rows.map((t) => `<div class="trk-q ${ans[t.id] ? 'trk-q-answered' : 'trk-q-open'}">`
        + `<div class="trk-q-head"><a class="mono" href="#plan-${esc(t.id)}" data-plan-open="${esc(t.id)}">§${esc(t.id)}</a> <b>${inline(t.task)}</b></div>`
        + `<div class="trk-q-ctx">${inline(t.status)} · ${inline(t.next)}</div>`
        + `<textarea class="trk-pans" data-pid="${esc(t.id)}" rows="2" placeholder="พิมพ์คำตอบ แล้วกด บันทึก">${esc(ans[t.id]?.text || '')}</textarea>`
        + `<button type="button" class="trk-btn" data-pans="${esc(t.id)}">บันทึก</button>`
        + (ans[t.id] ? ` <span class="trk-count">ตอบแล้ว ${new Date(ans[t.id].at).toLocaleString('th-TH')}${ans[t.id].moved ? ' · ลงแผนแล้ว' : ' · รอ Claude ลงแผน'}</span>` : '')
        + `</div>`).join('') : '<p class="trk-count">ไม่มีงานที่รอเคาะ</p>')
      + `<h2 class="trk-q-title">สั่งงานใหม่</h2>`
      + `<p class="trk-count">พิมพ์ตามที่อยากได้ · Claude จะลงแผนเป็นหมวดใหม่ด้วยคำของคุณก่อนลงมือ</p>`
      + `<textarea id="trk-inbox-text" rows="3" placeholder="เช่น หน้ารายงานยอดขายอยากให้กรองตามสาขาได้"></textarea>`
      + `<button type="button" class="trk-btn" id="trk-inbox-send">ส่งเข้าแผน</button>`
      + (inbox.length ? `<ul>${inbox.map((x) => `<li>${esc(x.text)} <span class="trk-count">${new Date(x.at).toLocaleString('th-TH')} · รอลงแผน</span></li>`).join('')}</ul>` : '');
  }

  function paintOverview() {
    const host = document.getElementById('trk-overview');
    if (!host) return;
    const tasks = PLAN ? PLAN.plan.tasks : [];
    const qs = Object.values(st.questions || {});
    const openQ = (src) => qs.filter((q) => (q.src === 'plan' ? 'plan' : 'review') === src && (q.a === undefined || q.a === null)).length;
    const items = Object.values(st.items || {});
    const fix = items.filter((x) => x.d === 'fix');
    const card = (n, l, sub, go) => `<button type="button" class="trk-card" data-go="${go}"><b>${n}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</button>`;
    host.innerHTML = `<div class="trk-cards">`
      + card(tasks.filter((t) => statusOf(t.status) === 'doing').length, '🔵 กำลังทำ', `จาก ${tasks.length} งานในแผน`, 'plan')
      + card(waitingRows().length + openQ('plan'), '🟡 รอคุณเคาะ (แผน)', `${(st.planInbox || []).filter((x) => !x.moved).length} งานใหม่รอลงแผน`, 'pquestions')
      + card(fix.filter((x) => x.s !== 'done').length, 'รีวิว: ต้องแก้ค้าง', `ทำแล้ว ${fix.filter((x) => x.s === 'done').length}/${fix.length}`, 'issues')
      + card(openQ('review'), 'รอคุณเคาะ (รีวิว)', '', 'questions')
      + `</div>`
      + (PLAN ? `<h3>สถานะงานในแผน</h3><table class="trk-table"><tr>${STATUSES.map(([, e, l]) => `<th>${e} ${l}</th>`).join('')}</tr>`
        + `<tr>${STATUSES.map(([k]) => `<td>${tasks.filter((t) => statusOf(t.status) === k).length}</td>`).join('')}</tr></table>` : '');
  }

  function paintAllPlan() { paintOverview(); paintPlan(); paintPlanWaiting(); }

  async function loadPlan() {
    try {
      const r = await fetch('/api/plan', { cache: 'no-store' });
      if (r.ok) PLAN = await r.json();
    } catch { /* ใช้ชุดที่ฝังไว้ */ }
    paintAllPlan();
  }

  window.__PLAN_PAINT__ = (state, isLive) => {
    st = state || st;
    live = isLive;
    const ae = document.activeElement;
    paintOverview();
    if (!(ae && ae.classList && (ae.classList.contains('trk-pans') || ae.id === 'trk-inbox-text' || ae.classList.contains('trk-psearch')))) { paintPlan(); paintPlanWaiting(); }
  };

  async function post(url, body) {
    if (!live) { alert('ดูอย่างเดียว — รัน node review/capture/serve.mjs แล้วเปิดลิงก์ที่มันพิมพ์ออกมา เพื่อบันทึก'); return false; }
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(await r.text());
      return true;
    } catch (err) { alert('บันทึกไม่สำเร็จ: ' + err.message); return false; }
  }

  document.addEventListener('click', async (e) => {
    const pf = e.target.closest('button[data-pf]');
    if (pf) { pFilter = pf.dataset.pf; paintPlan(); return; }
    const row = e.target.closest('tr.trk-prow');
    if (row && !e.target.closest('a')) { const id = row.dataset.pid; opened.has(id) ? opened.delete(id) : opened.add(id); paintPlan(); return; }
    const op = e.target.closest('[data-plan-open]');
    if (op) {
      e.preventDefault();
      const id = op.dataset.planOpen;
      opened.add(id); pFilter = ''; pSearch = '';
      T().setTab('plan'); paintPlan();
      document.getElementById(`plan-${id}`)?.scrollIntoView({ block: 'center' });
      return;
    }
    const go = e.target.closest('button[data-go]');
    if (go) { T().setTab(go.dataset.go); return; }
    const pa = e.target.closest('button[data-pans]');
    if (pa) {
      const id = pa.dataset.pans;
      const text = document.querySelector(`textarea.trk-pans[data-pid="${id}"]`)?.value.trim();
      if (text && await post('/api/plan/answer', { id, text })) T().refresh();
      return;
    }
    if (e.target.id === 'trk-inbox-send') {
      const box = document.getElementById('trk-inbox-text');
      const text = box?.value.trim();
      if (text && await post('/api/plan/inbox', { text })) { box.value = ''; T().refresh(); }
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.classList?.contains('trk-psearch')) {
      pSearch = e.target.value;
      const pos = e.target.selectionStart;
      paintPlan();
      const box = document.querySelector('.trk-psearch');
      if (box) { box.focus(); box.setSelectionRange(pos, pos); }
    }
  });

  paintAllPlan();
  loadPlan();
  setInterval(loadPlan, 15000);
})();
