// prod-maintenance.guard.test.mjs — run: node --test tests/
// Answers: will scripts/prod-maintenance.js run on the PRODUCTION shell, report every
// step, and actually write when WRITE_ALL is given?
// Each check below is a failure that happened for real: passing locally on mongosh
// says nothing about the legacy shell on prod.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../scripts/prod-maintenance.js', import.meta.url));
const src = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
const code = src.split('\n').map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => !/^\s*(\/\/|\*)/.test(l));

test('bundle exists — a guard over a missing file is green forever', () => {
  assert.ok(src, `not found: ${FILE}`);
});

test('no `undefined` inside comparison operators (legacy shell rejects, mongosh hides it)', () => {
  const bad = code.filter(({ l }) => /\$(in|nin|eq|ne|all)\s*:\s*\[[^\]]*\bundefined\b/.test(l));
  assert.deepEqual(bad.map(({ n, l }) => `${n}: ${l.trim()}`), [], 'use { field: null } — matches null and missing');
});

test('no JS syntax the legacy shell cannot parse', () => {
  const bad = code.filter(({ l }) => /\?\.|\?\?|\.replaceAll\(|\.flatMap\(|Object\.fromEntries/.test(l));
  assert.deepEqual(bad.map(({ n, l }) => `${n}: ${l.trim()}`), []);
});

// Delete this test once prod runs MongoDB 5.0 or newer.
test('no aggregation operators newer than 4.4', () => {
  const tooNew = ['$getField', '$setField', '$dateTrunc', '$dateAdd', '$dateSubtract',
    '$setWindowFields', '$sortArray', '$maxN', '$minN', '$median', '$percentile'];
  assert.deepEqual(tooNew.filter((op) => src.includes(op)), []);
});

const headers = [...src.matchAll(/^\/\/ \[(\d+)\/(\d+)\]/gm)];

test('step numbers run 1..N and every [n/N] in the file uses the same N', () => {
  assert.ok(headers.length > 0, 'no step headers found — regex no longer matches the file');
  const nums = headers.map((m) => Number(m[1]));
  assert.deepEqual(nums, nums.map((_, i) => i + 1));
  const totals = [...new Set([...src.matchAll(/\[(\d+)\/(\d+)\]/g)].map((m) => m[2]))];
  assert.deepEqual(totals, [String(nums.length)], 'a stale total makes a half-done run read as nearly finished');
});

test('every step has a failure path into the summary (try/catch → ok: false)', () => {
  const failPushes = [...src.matchAll(/__steps\.push\(\{ n: (\d+),[^}]*ok: false/g)].map((m) => Number(m[1]));
  assert.deepEqual(failPushes, headers.map((m) => Number(m[1])));
});

test('every write flag is read with typeof and switched on by WRITE_ALL', () => {
  const flags = [...new Set([...src.matchAll(/typeof ([A-Z][A-Z0-9_]*) !== 'undefined'/g)].map((m) => m[1]))]
    .filter((f) => f !== 'WRITE_ALL');
  const block = (src.match(/if \(typeof WRITE_ALL[^{]*\{([^}]*)\}/) || [])[1] || '';
  const missing = flags.filter((f) => !new RegExp(`^\\s*${f} = true;`, 'm').test(block));
  assert.deepEqual(missing, [], 'add these to the WRITE_ALL block (no `var`)');
  const bare = code.filter(({ l }) => /\b[A-Z][A-Z0-9_]*\s*===\s*true/.test(l) && !/typeof/.test(l));
  assert.deepEqual(bare.map(({ n, l }) => `${n}: ${l.trim()}`), [], 'read flags via typeof — an unset flag throws in report mode');
});

test('no hard-coded DRY/WRITE constants — they silently win over --eval', () => {
  const bad = code.filter(({ l }) => /\b(const|let|var)\s+(DRY|WRITE|APPLY)\s*=\s*(true|false)/.test(l));
  assert.deepEqual(bad.map(({ n, l }) => `${n}: ${l.trim()}`), []);
});
