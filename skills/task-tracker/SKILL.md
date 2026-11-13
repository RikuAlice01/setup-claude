---
name: task-tracker
description: Project task management for Claude Code work — the plan (PLAN.md, stored as plan/plan.json + plan/sections/*.md) and whole-app UI reviews in one local web page with tabs ภาพรวม · แผน · รอเคาะ (แผน) · รีวิว · ปัญหา · รอเคาะ (รีวิว). The owner reads the plan, answers waiting items, drops new requests, and marks review issues fix/keep; Claude keeps the plan, runs reviews (Playwright screenshots → per-section critique), and fixes chosen issues with parallel agents. Use when setting up planning/review for a project, when the user says "แผนงาน", "PLAN.md", "รอเคาะ", "สั่งงานใหม่", "ตัวติดตาม", "รีวิวทุกหน้า ทุก modal", "ทำรีวิวแบบ Growstore", or asks to see/organise outstanding work. v2 of ui-review-tracker.
---

# task-tracker (v2 of ui-review-tracker)

One local page for everything outstanding: **the plan** and **UI reviews**, each with its own "รอเคาะ" (waiting on the owner) tab.
Proven on Growstore POS (plan of 890+ sections; review of 941 issues + 144 owner questions closed in ~10 agent rounds).

`<skill-dir>` = folder holding this SKILL.md. Source of truth: `setup-claude/skills/task-tracker` (synced copy: the `ui-review-tracker` repo).

## 0. Set up (once per project)

```bash
python <skill-dir>/scripts/init.py <project-root>
```
- `review/` (git-ignored): tools in `review/capture/`, `config.json`, `login.mjs`, review `sections/`, `state.json`, agent `briefs/`.
- `plan/` (**in git**): created from an existing `PLAN.md` (exact round-trip, nothing lost) or empty (header + table + 4 parts). `PLAN.md` is now **generated** — never edit it by hand.
- Open the page: `node review/capture/serve.mjs` → http://localhost:4890/ (127.0.0.1 only). Rebuild the static page after review sections change: `python review/capture/build_html.py` (the plan is read live; no rebuild needed).

## 1. The plan (source of truth = `plan/`)

```
plan/plan.json        {"title", "lastSection", "tasks": [{id, task, status, next}], "layout": [block|table|section order]}
plan/sections/<§>.md  full body of one section (starts "## <§> · <title>") — edit these freely, diffs stay readable
plan/blocks/*.md      header, status legend, part headings, non-§ text
```
Commands (`P=review/capture/plan.py`):
- New request from the owner → **first thing, before any work**: `python $P new plan "[FEAT]" "<owner's exact words>" --date="<วันที่>"` → prints the new §; then write the 9-area plan into `plan/sections/<§>.md`.
- Status changes in the same commit as the work: `python $P status plan <§> doing|todo|waiting|blocked|closed|optional "<where it is>" "<next step>"`.
- Always finish with `python $P render plan PLAN.md` and commit `plan/` + `PLAN.md` together. `python $P check plan PLAN.md` exits 1 if they drift (use in a hook/CI).
- Status emoji: 🔵 doing · ⚪ todo · 🟡 waiting (owner) · 🟠 blocked (someone else) · 🟣 closed, awaiting summary · ⚫ optional.

Owner input from the page (stored in `review/state.json`, not in git):
- `planAnswers[<§>] = {text, at}` — answer to a 🟡 task → copy into the section **in the owner's words**, update the row, then set `moved: true`.
- `planInbox[] = {text, at}` — new request typed on the page → `plan.py new` with that text verbatim, then set `moved: true`.
- Structured plan questions: `python review/capture/addq.py q.json` with `"src": "plan", "sections": ["<§>"]` and 3 options (recommended first) → shown under รอเคาะ (แผน).
Check `state.json` for unmoved answers/inbox at the start of every session and before closing a task.

## 2. Reviews (UI critique → tracker → fixes)

1. **Configure** `review/config.json` (`title`, `baseUrl` = LOCAL dev server only, `sections[]` with `routes[]` + `sourceHints[]`, `shots[]` modal recipes — mark data-saving ones `"writes": "…"` so they're skipped) and `review/login.mjs` (test account from env; export `goto(page, route)` if the app doesn't navigate by URL). Derive routes from the router config; modals from `*Modal|*Dialog|*Drawer`.
2. **Capture** (read-only): `node review/capture/capture.mjs` (`REVIEW_ROUTES=/a,/b` re-shoot · `REVIEW_OUT=review/img-after`). Needs `playwright` + chromium.
3. **Review**: one agent per section, in parallel; each gets its screenshots + capture-log rows + source files, writes `review/sections/NN-<key>.md` exactly like `templates/review/sections/01-example.md` — one `#### <screen> · \`/route\` · \`Component\`` heading per screen, issues as `- **[สูง|กลาง|ต่ำ]** <what> · <impact> · <file:line>`. Cite file:line for code claims, "จากภาพ" for screenshot claims; never invent. `00-overview.md` is not counted.
4. **Build + owner decides**: `python review/capture/build_html.py` → tabs รีวิว / ปัญหา (รีวิว) / รอเคาะ (รีวิว). Owner marks ต้องการให้แก้ / คงเดิมไว้; Claude sets status `python review/capture/setstatus.py doing|done "<note>" <id>...` and adds review questions with `addq.py` (no `src` or `"src": "review"`, `issues: [...]`).
5. **Fix loop** until every `d=fix` item is done: group by section/folder so **no two agents edit the same files**; fill `review/briefs/RULES.md` / `FEATURE_RULES.md` once with the project's rules; agents edit only, never commit; product decisions become owner questions; when an agent reports, read diffs touching money/stock/permissions/data scope, run typecheck + the FULL test suite, fix fallout, bump version, commit/push per project rules, mark `done` with the version.
6. **Honest status**: "done" = implemented + tests green. Say which items were browser-verified; offer a render-verification pass before calling the review complete.

## Pitfalls seen in practice
- Owner answers that contradict each other → new question naming both; never pick silently.
- A decided option can turn out impossible (no data to derive from, a unique index would collide, a script whose dry run changes nothing — or far more than asked) → report with evidence + new options.
- Mechanical sweeps that keep old values are step one; the semantic pass is a separate round — say so.
- Agents' "no change needed" claims need a spot check; ask them to list out-of-scope follow-ups.
- Python patch scripts written through a shell heredoc can embed control characters (`\b` → backspace) — write scripts with the Write tool, and grep for `[\x00-\x08]` after generating code.
