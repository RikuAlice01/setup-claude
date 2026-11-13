---
name: project-wizard
description: Interview-driven setup of a project for Claude Code work — new or already-developed. Scans the repo first (detect.py), asks only the questions that apply, module by module (task management, stack, docker, main+sub repos, skills, TasksSummary, versioning/devlog, knowledge base, prod-maintenance, quality gates, Claude config, start-tutorial), then writes templates with apply.py — never overwriting; existing files get a *.proposed to merge. Use when the user says "ตั้งโปรเจกต์ใหม่", "ขึ้นโปรเจกต์ใหม่", "wizard setup", "setup-claude", "เอา setup-claude ไปใช้กับโปรเจกต์นี้", "ตั้ง CLAUDE.md / PLAN.md", or asks to bring an existing repo onto the CLAUDE.md + PLAN.md workflow.
---

# project-wizard

One interview → a project wired the way the setup-claude workflow expects: `CLAUDE.md` (rules) + `plan/`→`PLAN.md` (work) + knowledge base + the modules the user picks.
Works for an empty folder **and** for a repo with years of history — on an existing repo the wizard **adopts** what is there (its folder names, its version file, its CLAUDE.md) and only proposes additions.

Paths:
- `<skill-dir>` = folder holding this SKILL.md · `<setup>` = the setup-claude repo (`<skill-dir>/../..`; resolve the real path if the skill is installed through a junction/symlink).
- `<root>` = the target project. Never write inside `<setup>` while running the wizard.

## Hard rules

1. **Never overwrite.** `apply.py` writes `<file>.proposed` next to any file that already exists. Show the user the diff, merge only with their OK, then delete the `.proposed`. Same for hand-written files (CLAUDE.md, PLAN.md): existing → propose, don't replace.
2. **Adopt before you add.** If `detect.py` finds an existing convention (docs folder, version file, devlog, summary folder, branch names), use it as the default answer — don't rename the user's things.
3. **Ask, don't assume** on anything that changes behaviour or costs money (prod access, CI, deploy, licences). Every question: 2–4 options, **recommended first, labelled "(แนะนำ)"**, one line of why. Ask in Thai.
4. **Record the request first.** Once a plan exists, the setup itself is a § in PLAN (owner's words, verbatim) — the project's first rule applies to the wizard too.
5. No commits unless the user asks. End by listing what changed (`git status`).

## Step 1 · Detect (read-only)

```bash
python <skill-dir>/scripts/detect.py <root>
```
Prints JSON: `mode` (`new` | `existing`), `git`, `submodules`, `languages`, `packageManagers`, `stack` (react, vite, tailwind, fastify, mongodb, redis, bullmq, i18n, tauri, playwright, …), `packages[]` (per package.json: stack + scripts), `versionFiles[]`, `docker[]`, `ci[]`, `tests[]`, `docsDirs[]`, `claude{}` (CLAUDE.md / PLAN.md / plan/ / .claude/settings / devlog / start-tutorial present?), `scriptsDirs[]`, `buildScripts[]`, and `suggestedModules` = `{module: add | adopt | skip}`.

Tell the user in ≤6 lines what you found (mode, stack, repo layout, what Claude setup already exists). For `existing`, also **read** `CLAUDE.md`, `PLAN.md`, the docs dirs' index files and the main README before asking anything — questions must not ask what the repo already answers.

## Step 2 · Interview

Round 1 — basics (one grouped question set; skip what detect already answered):
| var | question | default |
|---|---|---|
| `PROJECT_NAME` | ชื่อโปรเจกต์ | folder name |
| `PROJECT_SLUG` | ชื่อสั้นตัวเล็กไม่มีช่องว่าง (ใช้ในชื่อ container/volume/image) | kebab-case of the name |
| `PROJECT_DESC` | ระบบอะไร หนึ่งบรรทัด | from README |
| `DOCS_DIR` | โฟลเดอร์เอกสาร (มี `knowledge/` + `TasksSummary/` อยู่ข้างใน) · แยกเป็น repo ย่อยก็ได้ | existing dir, else `docs` |
| `KNOWLEDGE_DIR` | ไม่ต้องถาม — ตั้งเป็น `{{DOCS_DIR}}/knowledge` เสมอ (บางโมดูลใช้ชื่อนี้) | derived |
| `DEVLOG_FILE` | devlog อยู่ที่ไหน | existing, else `{{DOCS_DIR}}/devlog.txt` |
| `LANG_DOCS` | ภาษาของเอกสาร/แผน | ไทย (แนะนำ) · อังกฤษ |

Round 2 — pick modules. Show the table below with detect's suggestion per row (`add` = แนะนำให้ติดตั้ง · `adopt` = มีอยู่แล้ว จะปรับให้เข้าระบบ · `skip` = ไม่เกี่ยว ข้ามได้); the user ticks. `skip` rows are offered but not pre-ticked.

Round 3+ — per chosen module: **read `<setup>/modules/<module>/MODULE.md`** and ask its questions, ≤4 per round, grouped by module. MODULE.md lists the `{{VAR}}`s its templates need; collect answers into one vars file **outside the project** (scratchpad/temp), e.g. `vars.json`:
```json
{"PROJECT_NAME": "Acme ERP", "PROJECT_SLUG": "acme-erp", "DOCS_DIR": "docs", "KNOWLEDGE_DIR": "docs/knowledge", "DEVLOG_FILE": "docs/devlog.txt", "TZ": "Asia/Bangkok", "TZ_OFFSET": "+07:00", "ROOT_BRANCH": "dev", "MAIN_BRANCH": "main"}
```
Use the same var name across modules for the same thing — the shared vocabulary is the one MODULE.md files use (`PROJECT_NAME`, `PROJECT_SLUG`, `DOCS_DIR`/`KNOWLEDGE_DIR`, `DEVLOG_FILE`, `VERSION_FILE`, `REPLY_LANG`, `TZ`/`TZ_OFFSET`, `ROOT_BRANCH`/`MAIN_BRANCH`). If two modules name the same thing differently, set both keys to the same value.

## Module index

| module | sets up | ask when |
|---|---|---|
| (core) `CLAUDE.md` | rules file from `<setup>/CLAUDE.md` template | always |
| (core) task-tracker | `plan/` + generated `PLAN.md` + local web tracker (`<setup>/skills/task-tracker`) | always |
| `knowledge` | `KNOWLEDGE_DIR/` skeleton: project-overview, traps, plan-and-summaries, scripts-and-prod, tools registry, feature-rollout 9-area checklist | always |
| `versioning` | version bump per shipped change, footer version, devlog `M/D/Y [STATE] desc (ver)` | always |
| `tasks-summary` | TasksSummary rules + file template + "เขียนสรุป" procedure | always |
| `stack` | stack presets (Vite+TS+Tailwind+shadcn · Fastify · MongoDB · Redis+BullMQ · i18n · charts · editor) | new project, or stack gaps |
| `docker` | compose (separate containers, named volumes, healthchecks), `.env.example`, deploy notes | has/wants docker |
| `repos` | main repo + git submodules, `.gitmodules`, cascade commit/push script, dev/main rules | submodules found or wanted |
| `prod-maintenance` | read-only-by-default prod script with per-step WRITE flags + guard test + prod access rules | has a production DB |
| `quality` | guard tests (registry ↔ files), e2e login, CI workflow, `.gitattributes` | always (pick parts) |
| `claude-config` | `.claude/settings.json` hooks, memory seed notes, CLAUDE.md rule snippets by stack | always |
| `skills` | recommended skills catalog + install script | always |
| `tutorial` | `start-tutorial.md` day-one guide (for a new dev and for Claude) | always — apply last |

Prompts for after setup live in `<setup>/prompts/` (new-project brief, existing-project adoption, feature request, UI-conventions block) — offer them at the end.

## Step 3 · Apply

Order (later steps reference earlier ones): **knowledge → CLAUDE.md → task-tracker → versioning → tasks-summary → repos → stack → docker → quality → prod-maintenance → claude-config → skills → tutorial**.

Templates of a module:
```bash
python <skill-dir>/scripts/apply.py <module>[/<variant>] <root> --vars <vars.json> [--var KEY=VALUE] [--into <dir>] [--dry-run]
```
- Source = `<setup>/modules/<module>/templates[/<variant>]/`, mirrored into `<root>`. `{{VAR}}` filled in file contents and paths (GitHub Actions `${{ … }}` left alone); `*.tmpl` suffix dropped; bytes kept (CRLF `.bat` stays CRLF).
- `--into "{{KNOWLEDGE_DIR}}"` places a flat template set under that folder (MODULE.md says where its files go — e.g. `stack` → `--into "{{KNOWLEDGE_DIR}}"`).
- Copy only what the user chose: if a module's `templates/` holds parts the user declined, apply with `--dry-run`, then copy the chosen files by hand from the listed set (or ask the module to split them into variants).
- Exit **2** = unfilled `{{VAR}}` → nothing was written; ask the user for the listed vars and rerun.
- Output ends with JSON `{"written", "proposed", "same", "missing"}`. For each `proposed`: diff against the original, explain, merge with the user's OK, delete the `.proposed`.
- Do `--dry-run` first on an `existing` project and show the list.
- A module without `templates/` is instructions-only — follow its MODULE.md by hand.

**CLAUDE.md (core)** — new: start from `<setup>/CLAUDE.md`, fill every `<...>`, delete example rules that don't apply, add rule snippets the user picked from `claude-config`. Existing: keep theirs; propose only missing rules (show as a list first; write `CLAUDE.md.proposed` if they want the full text). Keep it short — reasons go to `KNOWLEDGE_DIR`.

**Task tracker (core)**:
```bash
python <setup>/skills/task-tracker/scripts/init.py <root>
```
Imports an existing `PLAN.md` losslessly or creates an empty plan. Then record the setup itself: `python <root>/tools/plan/plan.py new plan "[SETUP]" "<the owner's request, verbatim>" --date="<วันที่>"`, write what was set up into that section, and `plan.py render plan PLAN.md`.

## Step 4 · Verify

1. Re-run `detect.py <root>` — chosen modules now read `adopt`; nothing unexpected changed.
2. No leftovers: `grep -rn "{{" <written files>` and no `*.proposed` files remain (unless the user chose to keep one for later — say so).
3. `python <root>/tools/plan/plan.py check plan PLAN.md` exits 0.
4. Each applied module's **verification** section in its MODULE.md (e.g. `docker compose config`, guard tests pass, cascade script dry-run).
5. Every link in the new/changed CLAUDE.md resolves to a file that exists.

## Step 5 · Report

Tell the user (Thai): modules applied · files written / merged / skipped · `.proposed` still open · what they must do by hand (install skills, secrets in `.env`, prod access) · how to start: `node review/capture/serve.mjs` → http://localhost:4890/ and the prompt to use for the first real task. Then `git status` — commit only when asked.
