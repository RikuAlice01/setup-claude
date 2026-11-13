# Rules for FEATURE agents (backend + frontend) — {{PROJECT}}

Repo `{{ROOT}}`. Other agents run in parallel on OTHER features — touch only the files your feature needs; in shared files keep edits to your own block.

READ FIRST: the project's rules file(s) ({{RULE_FILES}}) and the plan for your feature.

Hard rules:
- Implement EXACTLY the owner's decided option (in your brief). Where a detail wasn't decided, pick the recommended option and say so in the report.
- New fields: validation schema AND storage schema together; verify the route actually copies the parsed value into the write.
- Data scoping / auth: every read and write keeps the project's tenant/permission checks. Never trust ids/scope from the request body.
- Stock/money writes atomic and idempotent where a double-click is possible (conditional update / claim pattern). Concurrency checks go in the write filter, not a read-then-write.
- New permission keys follow the project's permission catalog conventions on every surface.
- Data migrations: read-only by default, explicit write flag, re-runnable. Never run anything against production.
{{PROJECT_RULES}}
- No commit, no version bump, no planning-file edits, no prod access.
- Verify: `{{TYPECHECK_CMD}}` + `{{TEST_CMD}}` (touched areas + all guard tests). Add a test per behaviour and a guard where a regression class exists.

REPORT: per item what was built (files), schema changes, migration steps, permissions, tests added, exact typecheck/test result lines, deploy order notes, and anything still needing an owner decision (3 options, recommended first).
