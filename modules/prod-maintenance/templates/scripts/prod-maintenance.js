// ═══════════════════════════════════════════════════════════════════════════
//  {{PROJECT_NAME}} · prod-maintenance — every pending database maintenance step, ONE file
// ═══════════════════════════════════════════════════════════════════════════
//
//  RUN — pass the file as an ARGUMENT, never through stdin:
//    URI=$(docker compose exec -T {{BACKEND_SERVICE}} printenv {{MONGO_URI_ENV}})
//    F=/tmp/pm-$(date +%s).js
//    docker compose cp scripts/prod-maintenance.js {{MONGO_SERVICE}}:$F
//    docker compose exec -T {{MONGO_SERVICE}} mongosh "$URI" --quiet $F
//  (Mongo 4.4 and older: the binary is `mongo`, same arguments.)
//  Set URI in the SAME shell block — an empty URI connects to db "test" without auth.
//  Fresh /tmp name every run — an old file owned by another user cannot be overwritten,
//  and the next command then silently runs the OLD script.
//
//  NEVER `mongo ... < prod-maintenance.js` — the legacy shell evaluates stdin line by
//  line, block comments and multi-line statements break, and it STILL prints success.
//
//  READ-ONLY BY DEFAULT. A run without flags reports what each step WOULD write.
//  Read the report, then write with a per-step flag or all of them at once:
//    ... mongosh "$URI" --quiet --eval "FILL_CREATED_AT=true" $F
//    ... mongosh "$URI" --quiet --eval "WRITE_ALL=true"       $F
//  Flags are opt-in (WRITE-style), never opt-out (DRY-style): a mistyped flag must
//  mean "don't write", not "write".
//
//  ADDING A STEP — copy the example step block below and keep the guard green:
//   - header comment and print use the same step number and the same total;
//     bump the total in EVERY step when you add one
//   - wrap in try/catch; both paths push to __steps with n + name
//   - a step that writes reads its own flag via typeof, and the flag is added to
//     the WRITE_ALL block
//   - re-runnable: the second run must find nothing to do
//   - ES5 + no `undefined` inside $in/$nin/$eq/$ne/$all (legacy shell rejects it,
//     mongosh hides it); values read from documents can be undefined too: v === undefined ? null : v
//   - a step that only reports (needs a human decision) has no flag at all
// ═══════════════════════════════════════════════════════════════════════════

// WRITE_ALL turns on every step's flag. No `var` here: the legacy shell drops
// re-declared vars when fed line by line, a plain assignment lands on the global.
if (typeof WRITE_ALL !== 'undefined' && (WRITE_ALL === true || WRITE_ALL === 'true')) {
  FILL_CREATED_AT = true;
}

var __steps = [];
var __err = function (e) { return String(e && e.message ? e.message : e); };

print('');
print('='.repeat(74));
print('  {{PROJECT_NAME}} · prod-maintenance · ฐาน: ' + db.getName());
if (typeof WRITE_ALL !== 'undefined' && (WRITE_ALL === true || WRITE_ALL === 'true')) print('  โหมด: WRITE_ALL — เขียนทุกขั้น');
print('='.repeat(74));

// ──────────────────────────────────────────────────────────────────────
// Preflight — wrong database = stop before touching anything.
// ──────────────────────────────────────────────────────────────────────
var __preflightProblem = (function () {
  if (db.getName() === 'test') return 'ต่อฐานชื่อ "test" — URI ว่าง หรือ URI ไม่ได้ระบุชื่อฐาน';
  var probe;
  try {
    probe = db.runCommand({ listCollections: 1, nameOnly: true, filter: { name: '{{PREFLIGHT_COLLECTION}}' } });
  } catch (e) {
    return 'ฐานปฏิเสธคำสั่งอ่าน: ' + __err(e);
  }
  if (!probe || probe.ok !== 1) return 'ฐานปฏิเสธคำสั่งอ่าน: ' + (probe && (probe.errmsg || probe.codeName) || 'ไม่ทราบสาเหตุ');
  if (!probe.cursor || !probe.cursor.firstBatch || !probe.cursor.firstBatch.length) {
    return 'ฐาน "' + db.getName() + '" ไม่มีคอลเลกชัน {{PREFLIGHT_COLLECTION}} — ต่อผิดฐาน';
  }
  return '';
})();
if (__preflightProblem) {
  print('');
  print('  !! หยุด — ยังไม่ได้แตะข้อมูล: ' + __preflightProblem);
  print('     ตั้ง URI ในเชลล์เดียวกับที่รัน: URI=$(docker compose exec -T {{BACKEND_SERVICE}} printenv {{MONGO_URI_ENV}})');
  print('');
  quit(2);
}

// ──────────────────────────────────────────────────────────────────────
// [1/2] Report: document count per collection (read-only, no flag)
// ──────────────────────────────────────────────────────────────────────
print(''); print('-'.repeat(74));
print('  [1/2] จำนวนเอกสารต่อคอลเลกชัน (อ่านอย่างเดียว)');
print('-'.repeat(74));
try {
  db.getCollectionNames().sort().forEach(function (name) {
    print('    ' + name + ' : ' + db.getCollection(name).estimatedDocumentCount());
  });
  __steps.push({ n: 1, name: 'จำนวนเอกสารต่อคอลเลกชัน', ok: true });
} catch (e1) {
  __steps.push({ n: 1, name: 'จำนวนเอกสารต่อคอลเลกชัน', ok: false, err: __err(e1) });
}

// ──────────────────────────────────────────────────────────────────────
// [2/2] EXAMPLE — fill missing createdAt from the ObjectId timestamp
// Flag: FILL_CREATED_AT=true (in WRITE_ALL). Replace or delete this step.
// Re-runnable: only touches documents whose createdAt is still null/missing.
// ──────────────────────────────────────────────────────────────────────
print(''); print('-'.repeat(74));
print('  [2/2] เติม createdAt ที่ขาด จากเวลาใน _id (ตัวอย่าง)');
print('-'.repeat(74));
try {
  (function () {
    var write = (typeof FILL_CREATED_AT !== 'undefined' && (FILL_CREATED_AT === true || FILL_CREATED_AT === 'true'));
    var coll = db.getCollection('{{PREFLIGHT_COLLECTION}}');
    var found = 0;
    var written = 0;
    // { createdAt: null } matches null AND missing on every server version.
    coll.find({ createdAt: null }, { _id: 1 }).forEach(function (d) {
      if (!d._id || typeof d._id.getTimestamp !== 'function') return; // not an ObjectId
      found++;
      if (!write) return;
      // Conditional write: a value set since the read is never overwritten.
      var r = coll.updateOne({ _id: d._id, createdAt: null }, { $set: { createdAt: d._id.getTimestamp() } });
      written += r.modifiedCount || 0;
    });
    print('    ขาด createdAt: ' + found + (write ? ' · เขียนแล้ว ' + written : ''));
    if (write || !found) __steps.push({ n: 2, name: 'เติม createdAt ที่ขาด', ok: true });
    else __steps.push({ n: 2, name: 'เติม createdAt ที่ขาด', ok: true, dry: true, pending: found, flag: 'FILL_CREATED_AT=true' });
  })();
} catch (e2) {
  __steps.push({ n: 2, name: 'เติม createdAt ที่ขาด', ok: false, err: __err(e2) });
}

// ──────────────────────────────────────────────────────────────────────
// Summary — failures, steps that only reported, the flags to write them.
// ──────────────────────────────────────────────────────────────────────
var __failed = 0;
var __pending = [];
print('');
print('='.repeat(74));
__steps.forEach(function (t) {
  if (!t.ok) { __failed++; print('  [X]  ' + t.n + '. ' + t.name + ' — ' + t.err); }
  else if (t.dry && t.pending) { __pending.push(t); print('  [ดูเท่านั้น] ' + t.n + '. ' + t.name + ' — ยังไม่ได้เขียน ' + t.pending + ' จุด'); }
  else print('  [ok] ' + t.n + '. ' + t.name);
});
print('');
if (__failed) {
  print('  ล้ม ' + __failed + ' ขั้น · แก้แล้วรันทั้งไฟล์ใหม่ได้ (ทุกขั้นรันซ้ำได้)');
} else if (__pending.length) {
  print('  รันครบ ' + __steps.length + ' ขั้น แต่ ' + __pending.length + ' ขั้นเป็นแค่การดู ยังไม่ได้เขียน');
  print('  อ่านรายงานให้จบ แล้วรันซ้ำพร้อมธง:');
  __pending.forEach(function (t) { print('    --eval "' + t.flag + '"   (ขั้น ' + t.n + ' · ' + t.pending + ' จุด)'); });
  print('  ทุกขั้นในครั้งเดียว: --eval "WRITE_ALL=true"');
} else {
  print('  ผ่านครบ ' + __steps.length + ' ขั้น');
}
print('');
if (__failed) quit(1);
