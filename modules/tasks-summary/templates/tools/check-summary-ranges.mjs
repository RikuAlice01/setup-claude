#!/usr/bin/env node
// check-summary-ranges.mjs
// Answers: are the TasksSummary version ranges contiguous (no gap, no overlap),
// and which range should the next summary cover?
//
// Usage: node tools/check-summary-ranges.mjs [summaryDir] [package.json of the primary app]
// Exit 1 on a gap/overlap/bad name. Files that don't match the name pattern (README.md,
// TEMPLATE.md) are ignored on purpose.
import { readdirSync, readFileSync } from 'node:fs';

const dir = process.argv[2] || '{{DOCS_DIR}}/TasksSummary';
const pkgPath = process.argv[3] || '{{VERSION_FILE}}';
const NAME = /^TasksSummary v(\d+\.\d+\.\d+) - v(\d+\.\d+\.\d+)\.md$/;

const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const str = (v) => v.join('.');
// What may legally follow version v: next patch, or a minor/major bump with patch reset.
const successors = ([M, m, p]) => [[M, m, p + 1], [M, m + 1, 0], [M + 1, 0, 0]];

const files = readdirSync(dir).filter((f) => f.startsWith('TasksSummary'));
const bad = files.filter((f) => !NAME.test(f));
const ranges = files
  .map((f) => f.match(NAME))
  .filter(Boolean)
  .map((m) => ({ file: m[0], from: parse(m[1]), to: parse(m[2]) }))
  .sort((a, b) => cmp(a.from, b.from));

const problems = bad.map((f) => `bad name (want "TasksSummary vA.B.C - vX.Y.Z.md"): ${f}`);
ranges.forEach((r, i) => {
  if (cmp(r.from, r.to) > 0) problems.push(`range runs backwards: ${r.file}`);
  const prev = ranges[i - 1];
  if (!prev) return;
  if (cmp(r.from, prev.to) <= 0) problems.push(`overlap: ${prev.file} <-> ${r.file}`);
  else if (!successors(prev.to).some((s) => cmp(s, r.from) === 0)) problems.push(`gap: ${prev.file} -> ${r.file}`);
});

const last = ranges[ranges.length - 1];
let current = null;
try { current = parse(JSON.parse(readFileSync(pkgPath, 'utf8')).version); } catch { /* reported below */ }

console.log(`summaries: ${ranges.length} · last: ${last ? last.file : '(none)'}`);
if (!current) console.log(`current version: unreadable (${pkgPath})`);
else if (!last) console.log(`next: TasksSummary v<first version> - v${str(current)}.md`);
else if (cmp(current, last.to) <= 0) console.log(`next: nothing to summarize (current ${str(current)})`);
else console.log(`next: TasksSummary v${str(successors(last.to)[0])} - v${str(current)}.md` +
  '  (if a minor/major bump happened, start at its .0 instead)');

problems.forEach((p) => console.log(`!! ${p}`));
process.exit(problems.length ? 1 : 0);
