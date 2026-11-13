// Guard: a folder of tools/scripts and its registry doc must match — both ways.
//   1) every file in {{REGISTRY_DIR}} has a row in {{REGISTRY_DOC}}
//   2) every row in the doc still points at a file that exists
// A stale registry is worse than none: people trust it and act on it.
// Run: node --test "{{GUARD_DIR}}/*.test.mjs"   (Node >= 21 for the glob; no dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '{{REPO_FROM_GUARD}}');
const DIR = path.join(REPO, '{{REGISTRY_DIR}}');          // e.g. tools
const DOC = path.join(REPO, '{{REGISTRY_DOC}}');          // e.g. docs/knowledge/tools.md
const EXT = /{{REGISTRY_EXT}}$/;                          // e.g. \.(mjs|js|py)
const NOT_LISTED = new Set([/* generated outputs, READMEs */]);

const files = () => fs.readdirSync(DIR).filter((f) => EXT.test(f) && !NOT_LISTED.has(f));

test('registry and folder exist — not guarding an empty place', () => {
  assert.ok(fs.existsSync(DIR), `missing ${DIR} — path moved?`);
  assert.ok(fs.existsSync(DOC), `missing ${DOC}`);
  assert.ok(files().length > 0, `${DIR} has no matching files — wrong EXT?`);
});

test('every file has a row in the registry', () => {
  const doc = fs.readFileSync(DOC, 'utf8');
  const missing = files().filter((f) => !doc.includes(`\`${f}\``));
  assert.deepEqual(missing, [], `add a row (what question does it answer? — copy from the file header, don't guess from the name):\n  ${missing.join('\n  ')}`);
});

test('every row points at a file that exists', () => {
  const doc = fs.readFileSync(DOC, 'utf8');
  const named = [...doc.matchAll(/`([\w.-]+)`/g)].map((m) => m[1]).filter((n) => EXT.test(n));
  const dead = [...new Set(named)].filter((n) => !fs.existsSync(path.join(DIR, n)));
  assert.deepEqual(dead, [], `registry names files that are gone — delete the rows:\n  ${dead.join('\n  ')}`);
});
