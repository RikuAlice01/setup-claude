---
name: ui-review-tracker
description: Full UI review pipeline for any web app — screenshot every page/modal with Playwright, write a per-screen critique with severity-tagged issues, turn it into a local web tracker where the owner marks each issue "fix"/"keep" and answers decision questions, then fix the chosen issues with parallel agents and verify before committing. Use when the user asks to review/critique a whole app's UI, wants a fix tracker for review findings, or says "ทำรีวิวแบบ Growstore", "ui review tracker", "ตัวติดตามงานแก้ไข", "รีวิวทุกหน้า ทุก modal".
---

# UI review → tracker → fix

Proven on Growstore POS (941 issues, 144 owner questions, closed in ~10 agent rounds). Four stages; the owner decides between stages 3 and 4.

## 0. Set up (once per project)

`<skill-dir>` = the folder holding this SKILL.md (source of truth: `E:/github/setup-claude/skills/ui-review-tracker`; installed copies live in `~/.claude/skills/` or a project's `.claude/skills/`).

```bash
python <skill-dir>/scripts/init.py <project-root>
```

Creates `review/` (git-ignored): `config.json`, `login.mjs`, `capture/` (tools), `sections/` (review text), `briefs/` (agent rule templates), `state.json`.
Then fill in:
- `review/config.json` — `title`, `baseUrl` (LOCAL dev server only), `sections[]` = review chapters, each with `routes[]` and `sourceHints[]` (folders whose components belong to it), `shots[]` = recipes that open modals (`open` actions; mark anything that saves data `"writes": "..."` so it is skipped).
- `review/login.mjs` — log in with a local test account (read secrets from env). Export `goto(page, route)` if the app doesn't navigate by URL.
- Route list: derive it from the app's router config rather than by hand; modal list: grep components named `*Modal|*Dialog|*Drawer`.

Needs `playwright` (+ `npx playwright install chromium`) and Python `markdown`.

## 1. Capture (read-only)

```bash
node review/capture/capture.mjs          # REVIEW_ROUTES=/a,/b to re-shoot · REVIEW_OUT=review/img-after for "after" shots
```
Writes `review/img/{pages,shots}/*.png` + `capture-log.json` (crashes, console errors, page size). Never point it at production; recipes with `writes` are skipped.

## 2. Review (one agent per section, in parallel)

Each agent gets: its section's screenshots + capture-log rows + the source files of its screens, the UI guidance skill if available (`ui-ux-pro-max`), and the project's known-traps doc. It writes `review/sections/NN-<key>.md` in EXACTLY the format of `templates/review/sections/01-example.md`:
- one `#### <screen> · \`/route\` · \`Component\`` heading per page/modal (this is what issue ids count),
- issues as `- **[สูง|กลาง|ต่ำ]** <what you see> · <impact> · <file:line>` — one issue per bullet, concrete and checkable,
- `00-overview.md` = whole-app summary + "fix first" table (not counted as issues).
Tell agents: cite file:line when the claim comes from code, say "จากภาพ" when from the screenshot, never invent.

## 3. Tracker (owner decides)

```bash
python review/capture/build_html.py      # sections → review.md + index.html + issues.json (ids: "<NN>:<heading#>:<issue#>")
node review/capture/serve.mjs            # http://localhost:<port>/  (127.0.0.1 only)
```
Tabs: รีวิวและวิจารณ์ (the report, each issue has ต้องการให้แก้ / คงเดิมไว้) · ปัญหา (per-section stats + full filterable table) · รอเคาะ (owner questions). State lives in `review/state.json`:
`items[id] = {d: fix|keep, s: todo|doing|done, note}` · `questions[qN] = {title, issues[], context, options[3], a, other, answeredAt, done}`.
- Owner writes `d` and answers (via the page). You write `s`/`note` (`python review/capture/setstatus.py doing "note" <id>...`) and add questions (`python review/capture/addq.py q.json`, 3 options, recommended first). The page polls every 10 s.
- Rebuild `index.html` only when sections change; state never needs a rebuild.
- PDF: `node review/capture/pdf.mjs`.

## 4. Fix (parallel agents, you verify)

Loop until every `d=fix` item is `done`:
1. Read `state.json`; take `fix` items not done; group by section/folder so **no two agents edit the same files**. Highest severity first.
2. Fill `review/briefs/RULES.md` (UI fixes) / `FEATURE_RULES.md` (behaviour/backend) once with the project's rules (`{{...}}` placeholders). Each agent brief = rules file + the issue ids with their text + owner decisions verbatim. Agents edit files only — never commit.
3. Items that need a product decision → owner question (3 options) instead of guessing; mark the item `doing` with a note.
4. When an agent reports: read the diff of anything touching money/stock/permissions/data-scope yourself; run typecheck + the FULL test suite; fix guard/test fallout; then bump version, commit, push per the project's rules; mark items `done` with the version in `note`.
5. Agents that edit shared modals concurrently: tell them to use line-local edits; commit only after all agents touching the same tree finish (or commit by explicit file list).
6. Honest status: "done" = implemented + tests green. Say explicitly which items were browser-verified and which were not; offer a render-verification pass (Playwright per section) before calling the review complete.

## Pitfalls seen in practice
- Owner answers contradict each other (e.g. "apply filters on button" vs "apply instantly everywhere") → raise a new question naming both, don't pick silently.
- A decided option can be impossible once you look (data has no type, unique index would collide) → report with evidence + new options; never run a "fix" script whose dry run shows it changes nothing or changes far more than asked.
- Mechanical sweeps (e.g. z-index tokens) that keep old values are only step one — say so; a depth/semantic pass is a separate round.
- Agents' "no change needed" claims need a spot check; agents miss callers outside their scope — ask them to list out-of-scope follow-ups.
