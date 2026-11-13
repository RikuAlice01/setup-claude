// ui-review-tracker — ตัวติดตามงานในรีวิว UI
// ป้ายสถานะ (Claude ตั้งใน review/state.json) + ปุ่ม "ต้องการให้แก้"/"คงเดิมไว้" (เจ้าของงานกด) +
// ตารางสรุปทุกหมวด + ตารางรวมทุกข้อ · เปิดผ่าน `node review/capture/serve.mjs` จึงบันทึกได้ ·
// เปิดเป็นไฟล์ตรงๆ = ดูได้อย่างเดียว (ใช้สถานะที่ฝังไว้ตอน build)
(function () {
  const ISSUES = window.__ISSUES__ || [];
  let state = window.__STATE__ || { items: {} };
  let live = false;
  const byId = Object.fromEntries(ISSUES.map((i) => [i.id, i]));

  const D_LABEL = { fix: 'ต้องการให้แก้', keep: 'คงเดิมไว้' };
  const S_LABEL = { todo: 'ยังไม่ทำ', doing: 'กำลังทำ', done: 'ทำแล้ว' };
  const itemOf = (id) => (state.items && state.items[id]) || {};
  // ป้ายเดียวต่อข้อ: ยังไม่เลือก / คงเดิม / (ต้องแก้ ⇒ ยังไม่ทำ · กำลังทำ · ทำแล้ว)
  const chipOf = (id) => {
    const it = itemOf(id);
    if (it.d === 'keep') return ['keep', 'คงเดิม'];
    if (it.d === 'fix') { const s = it.s || 'todo'; return [s, S_LABEL[s]]; }
    return ['none', 'ยังไม่เลือก'];
  };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function controls(id) {
    const it = itemOf(id);
    const [cls, label] = chipOf(id);
    // จัดระเบียบ: ป้าย (กว้างคงที่) · ปุ่มคู่ติดกัน · หมายเหตุขึ้นบรรทัดใหม่ใต้ปุ่ม
    const note = it.note ? `<span class="trk-note" title="${esc(it.note)}">${esc(it.note)}</span>` : '';
    return `<span class="trk-ctl"><span class="trk-chip trk-${cls}">${label}</span>`
      + `<span class="trk-seg"><button type="button" class="trk-btn${it.d === 'fix' ? ' on' : ''}" data-act="fix" data-id="${id}">ต้องการให้แก้</button>`
      + `<button type="button" class="trk-btn${it.d === 'keep' ? ' on' : ''}" data-act="keep" data-id="${id}">คงเดิมไว้</button></span>`
      + note + `</span>`;
  }

  function paintInline() {
    document.querySelectorAll('span.iss').forEach((el) => {
      let box = el.nextElementSibling;
      if (!box || !box.classList.contains('trk')) {
        box = document.createElement('span');
        box.className = 'trk';
        el.after(box);
      }
      box.innerHTML = controls(el.dataset.id);
      const li = el.closest('li');
      if (li) li.dataset.trk = chipOf(el.dataset.id)[0];
    });
  }

  const SEVS = ['สูง', 'กลาง', 'ต่ำ'];
  function paintSummary() {
    const host = document.getElementById('trk-summary');
    if (!host) return;
    const secs = [];
    const rows = {};
    for (const i of ISSUES) {
      if (!rows[i.sec]) { rows[i.sec] = { title: i.secTitle, n: 0, สูง: 0, กลาง: 0, ต่ำ: 0, fix: 0, keep: 0, none: 0, todo: 0, doing: 0, done: 0 }; secs.push(i.sec); }
      const r = rows[i.sec];
      r.n++; r[i.sev]++;
      const it = itemOf(i.id);
      if (it.d === 'fix') { r.fix++; r[it.s || 'todo']++; } else if (it.d === 'keep') r.keep++; else r.none++;
    }
    const total = { title: 'รวมทุกหมวด', n: 0, สูง: 0, กลาง: 0, ต่ำ: 0, fix: 0, keep: 0, none: 0, todo: 0, doing: 0, done: 0 };
    secs.forEach((s) => Object.keys(total).forEach((k) => { if (k !== 'title') total[k] += rows[s][k]; }));
    const pct = (r) => (r.fix ? Math.round((r.done / r.fix) * 100) + '%' : '–');
    const tr = (r, cls = '') => `<tr class="${cls}"><th>${esc(r.title)}</th><td>${r.n}</td>${SEVS.map((v) => `<td>${r[v]}</td>`).join('')}`
      + `<td class="c-fix">${r.fix}</td><td class="c-keep">${r.keep}</td><td class="c-none">${r.none}</td>`
      + `<td class="c-todo">${r.todo}</td><td class="c-doing">${r.doing}</td><td class="c-done">${r.done}</td><td><b>${pct(r)}</b></td></tr>`;
    host.innerHTML = `<table class="trk-table"><thead><tr><th>หมวด</th><th>ปัญหา</th><th>สูง</th><th>กลาง</th><th>ต่ำ</th>`
      + `<th>ต้องแก้</th><th>คงเดิม</th><th>ยังไม่เลือก</th><th>ยังไม่ทำ</th><th>กำลังทำ</th><th>ทำแล้ว</th><th>เสร็จ</th></tr></thead>`
      + `<tbody>${secs.map((s) => tr(rows[s])).join('')}${tr(total, 'trk-total')}</tbody></table>`;
  }

  const filt = { sec: '', d: '', s: '', sev: '' };
  function paintAll() {
    const host = document.getElementById('trk-all');
    if (!host) return;
    const secs = [...new Set(ISSUES.map((i) => i.sec))];
    const sel = (key, opts) => `<select data-f="${key}"><option value="">ทั้งหมด</option>${opts.map(([v, l]) => `<option value="${v}"${filt[key] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const rows = ISSUES.filter((i) => {
      const it = itemOf(i.id);
      const d = it.d || 'none';
      const s = it.d === 'fix' ? it.s || 'todo' : '';
      return (!filt.sec || i.sec === filt.sec) && (!filt.sev || i.sev === filt.sev)
        && (!filt.d || d === filt.d) && (!filt.s || s === filt.s);
    });
    host.innerHTML = `<div class="trk-filters">`
      + `<label>หมวด ${sel('sec', secs.map((s) => [s, ISSUES.find((i) => i.sec === s).secTitle]))}</label>`
      + `<label>ระดับ ${sel('sev', SEVS.map((s) => [s, s]))}</label>`
      + `<label>ตัดสิน ${sel('d', [['fix', 'ต้องการให้แก้'], ['keep', 'คงเดิมไว้'], ['none', 'ยังไม่เลือก']])}</label>`
      + `<label>สถานะ ${sel('s', [['todo', 'ยังไม่ทำ'], ['doing', 'กำลังทำ'], ['done', 'ทำแล้ว']])}</label>`
      + `<span class="trk-count">${rows.length} ข้อ</span></div>`
      + `<table class="trk-table trk-list"><thead><tr><th>รหัส</th><th>หน้า / โมดัล</th><th>ระดับ</th><th>ปัญหา</th><th>สถานะ / ตัดสิน</th></tr></thead><tbody>`
      + rows.map((i) => `<tr data-trk="${chipOf(i.id)[0]}"><td class="mono"><a href="#iss-${i.id.replace(/:/g, '-')}">${i.id}</a></td>`
        + `<td>${esc(i.head)}</td><td class="sev sev-${i.sev}">${i.sev}</td><td>${esc(i.text)}${i.extra ? ' <span class="trk-owner">เจ้าของงานเพิ่ม</span>' : ''}</td>`
        + `<td class="trk-ctl-cell">${controls(i.id)}</td></tr>`).join('')
      + `</tbody></table>`;
  }

  // ส่วน "รอคุณตัดสินใจ": Claude ใส่คำถามใน state.questions · เจ้าของงานเลือก 1 ใน 3 หรือพิมพ์เอง
  const Q_STATUS = { open: 'รอคำตอบ', answered: 'ตอบแล้ว — รอลงมือ', done: 'ทำตามคำตอบแล้ว' };
  let qFilter = 'open';
  // แท็บ ปัญหา / รอเคาะ (จำแท็บล่าสุดไว้ในเครื่อง)
  let tab = 'overview';
  try { tab = localStorage.getItem('trk-tab') || 'overview'; } catch { /* ignore */ }
  function paintTabs() {
    document.querySelectorAll('.trk-tab').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.trk-pane').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
    const srcOf = (q) => (q.src === 'plan' ? 'plan' : 'review');
    const qOpen = Object.values(state.questions || {}).filter((q) => srcOf(q) === 'review' && (q.a === undefined || q.a === null)).length;
    const qpOpen = Object.values(state.questions || {}).filter((q) => srcOf(q) === 'plan' && (q.a === undefined || q.a === null)).length
      + ((window.__PLAN_WAITING__ && window.__PLAN_WAITING__()) || 0);
    const nQp = document.getElementById('trk-tab-n-pquestions');
    if (nQp) nQp.textContent = `ยังไม่ตอบ ${qpOpen}`;
    const nIss = document.getElementById('trk-tab-n-issues');
    const nQ = document.getElementById('trk-tab-n-questions');
    const fixLeft = ISSUES.filter((i) => itemOf(i.id).d === 'fix' && itemOf(i.id).s !== 'done').length;
    if (nIss) nIss.textContent = `ต้องแก้ค้าง ${fixLeft}`;
    if (nQ) nQ.textContent = `ยังไม่ตอบ ${qOpen}`;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#iss-"]');
    if (a && tab !== 'review') {
      // ลิงก์รหัสปัญหาชี้เข้าเนื้อหารีวิว ⇒ สลับไปแท็บรีวิวก่อนแล้วค่อยเลื่อน
      e.preventDefault();
      tab = 'review'; try { localStorage.setItem('trk-tab', tab); } catch { /* ignore */ }
      paintTabs();
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (target) target.scrollIntoView({ block: 'center' });
      return;
    }
    const t = e.target.closest('button.trk-tab');
    if (t) { tab = t.dataset.tab; try { localStorage.setItem('trk-tab', tab); } catch { /* ignore */ } paintTabs(); return; }
    const f = e.target.closest('button.trk-qf');
    if (f) { qFilter = f.dataset.qf; paintQuestions(); paintQuestions('plan'); }
  });
  function paintQuestions(src = 'review') {
    const host = document.getElementById(src === 'plan' ? 'trk-pquestions' : 'trk-questions');
    if (!host) return;
    const all = Object.entries(state.questions || {})
      .filter(([, q]) => (q.src === 'plan' ? 'plan' : 'review') === src)
      .sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1)));
    const isAnswered = (q) => q.a !== undefined && q.a !== null;
    const open = all.filter(([, q]) => !isAnswered(q)).length;
    // ตัวกรองรอเคาะ: ยังไม่ตอบ (ค่าเริ่ม) / ตอบแล้ว / ทั้งหมด
    // ที่ตอบแล้วเรียงตามเวลาตอบ ใหม่→เก่า · ยังไม่ตอบคงลำดับเลขข้อ (และขึ้นก่อนในมุม "ทั้งหมด")
    const ts = (q) => (q.answeredAt ? Date.parse(q.answeredAt) || 0 : 0);
    const qs = all.filter(([, q]) => qFilter === 'all' || (qFilter === 'answered' ? isAnswered(q) : !isAnswered(q)))
      .sort((a, b) => {
        const aa = isAnswered(a[1]); const ba = isAnswered(b[1]);
        if (aa !== ba) return aa ? 1 : -1;
        if (aa) return ts(b[1]) - ts(a[1]) || Number(b[0].slice(1)) - Number(a[0].slice(1));
        return Number(a[0].slice(1)) - Number(b[0].slice(1));
      });
    const fbtn = (v, l, n) => `<button type="button" class="trk-qf${qFilter === v ? ' on' : ''}" data-qf="${v}">${l} <b>${n}</b></button>`;
    host.innerHTML = `<h2 class="trk-q-title">รอคุณตัดสินใจ</h2>`
      + `<div class="trk-filters">${fbtn('open', 'ยังไม่ตอบ', open)}${fbtn('answered', 'ตอบแล้ว', all.length - open)}${fbtn('all', 'ทั้งหมด', all.length)}</div>`
      + (qs.length ? '' : `<p class="trk-count">${qFilter === 'open' ? 'ตอบครบแล้ว ไม่มีเรื่องค้าง' : 'ไม่มีรายการ'}</p>`)
      + qs.map(([qid, q]) => {
        const answered = q.a !== undefined && q.a !== null;
        const st = q.done ? 'done' : answered ? 'answered' : 'open';
        const links = (q.sections || []).map((n) => `<a class="mono" href="#plan-${esc(n)}" data-plan-open="${esc(n)}">§${esc(n)}</a>`).join(' ')
          + ' ' + (q.issues || []).map((id) => (byId[id]
          ? `<a class="mono" href="#iss-${id.replace(/:/g, '-')}" title="${esc(byId[id].text)}">${id}</a>` : `<span class="mono">${esc(id)}</span>`)).join(' ');
        const opts = (q.options || []).map((o, i) => `<label class="trk-q-opt${q.a === i ? ' on' : ''}">`
          + `<input type="radio" name="${qid}" data-q="${qid}" value="${i}"${q.a === i ? ' checked' : ''}> `
          + `<b>${i + 1}.</b> ${esc(o)}${i === 0 ? ' <span class="trk-q-rec">แนะนำ</span>' : ''}</label>`).join('');
        const other = `<label class="trk-q-opt${q.a === 'other' ? ' on' : ''}"><input type="radio" name="${qid}" data-q="${qid}" value="other"${q.a === 'other' ? ' checked' : ''}> อื่นๆ `
          + `<input type="text" class="trk-q-other" data-q="${qid}" placeholder="พิมพ์คำตอบเอง แล้วกด Enter" value="${esc(q.other || '')}"></label>`;
        return `<div class="trk-q trk-q-${st}" id="trk-${qid}"><div class="trk-q-head"><span class="mono">${qid}</span>`
          + `<span class="trk-chip trk-${st === 'done' ? 'done' : st === 'answered' ? 'doing' : 'todo'}">${Q_STATUS[st]}</span>`
          + `<b>${esc(q.title)}</b> ${links}`
          + (answered ? ` <button type="button" class="trk-btn" data-qclear="${qid}">ล้างคำตอบ</button>` : '') + `</div>`
          + (q.context ? `<div class="trk-q-ctx">${esc(q.context)}</div>` : '')
          + `<div class="trk-q-opts">${opts}${other}</div></div>`;
      }).join('');
  }
  async function answer(qid, a, other) {
    if (!live) { alert('ดูอย่างเดียว — รัน node review/capture/serve.mjs แล้วเปิดลิงก์ที่มันพิมพ์ออกมา เพื่อบันทึก'); paint(); return; }
    const q = state.questions[qid];
    if (a === null) { delete q.a; delete q.other; } else { q.a = a; if (a === 'other') q.other = other; }
    paintQuestions(); paintQuestions('plan');
    try {
      const r = await fetch('/api/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ qid, a, ...(a === 'other' ? { other } : {}) }) });
      if (!r.ok) throw new Error(await r.text());
    } catch (err) { alert('บันทึกไม่สำเร็จ: ' + err.message); refresh(); }
  }
  document.addEventListener('change', (e) => {
    const r = e.target.closest('input[type=radio][data-q]');
    if (!r) return;
    if (r.value === 'other') {
      const t = document.querySelector(`input.trk-q-other[data-q="${r.dataset.q}"]`);
      if (t && t.value.trim()) answer(r.dataset.q, 'other', t.value.trim()); else if (t) t.focus();
      return;
    }
    answer(r.dataset.q, Number(r.value));
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target.closest && e.target.closest('input.trk-q-other');
    if (!t || e.key !== 'Enter' || !t.value.trim()) return;
    answer(t.dataset.q, 'other', t.value.trim());
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-qclear]');
    if (b) answer(b.dataset.qclear, null);
  });

  function paint() {
    // ไม่วาดทับระหว่างพิมพ์ช่อง "อื่นๆ" (หน้าเว็บดึงสถานะใหม่ทุก 10 วินาที)
    const ae = document.activeElement;
    if (!(ae && ae.classList && ae.classList.contains('trk-q-other'))) { paintQuestions(); paintQuestions('plan'); }
    if (window.__PLAN_PAINT__) window.__PLAN_PAINT__(state, live);
    paintInline(); paintSummary(); paintAll(); paintMode(); paintTabs();
  }
  function paintMode() {
    const el = document.getElementById('trk-mode');
    if (!el) return;
    el.className = live ? 'trk-mode live' : 'trk-mode';
    el.textContent = live
      ? `บันทึกอัตโนมัติ · อัปเดตล่าสุด ${state.updatedAt ? new Date(state.updatedAt).toLocaleString('th-TH') : '-'}`
      : 'ดูอย่างเดียว — รัน node review/capture/serve.mjs แล้วเปิดลิงก์ที่มันพิมพ์ออกมา เพื่อกดเลือกได้';
  }

  async function refresh() {
    try {
      const r = await fetch('/state.json', { cache: 'no-store' });
      if (!r.ok) throw new Error();
      state = await r.json();
      live = true;
    } catch { live = false; }
    paint();
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button.trk-btn[data-act]'); // only fix/keep — plan buttons share .trk-btn
    if (!b) return;
    if (!live) { alert('ดูอย่างเดียว — รัน node review/capture/serve.mjs แล้วเปิดลิงก์ที่มันพิมพ์ออกมา เพื่อบันทึก'); return; }
    const id = b.dataset.id;
    const cur = itemOf(id).d;
    const d = cur === b.dataset.act ? null : b.dataset.act; // กดซ้ำ = ยกเลิกการเลือก
    state.items[id] = { ...itemOf(id), d: d || undefined };
    paint();
    try {
      const r = await fetch('/api/decision', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, d }) });
      if (!r.ok) throw new Error(await r.text());
    } catch (err) { alert('บันทึกไม่สำเร็จ: ' + err.message); refresh(); }
  });
  document.addEventListener('change', (e) => {
    const s = e.target.closest('select[data-f]');
    if (!s) return;
    filt[s.dataset.f] = s.value;
    paintAll();
  });

  window.__TRK__ = { esc, refresh, get state() { return state; }, get live() { return live; }, setTab: (t) => { tab = t; try { localStorage.setItem('trk-tab', tab); } catch { /* ignore */ } paintTabs(); } };
  paint();
  refresh();
  setInterval(refresh, 10000);
})();
