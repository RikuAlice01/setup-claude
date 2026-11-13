# Rules for UI-fix agents — {{PROJECT}}

Repo `{{ROOT}}`, frontend in `{{FRONTEND_DIR}}`. Other agents edit OTHER files in parallel — touch only the files behind your issues (plus their tests). If a shared component must change, keep it backward compatible via an optional prop. Make line-local edits (Edit tool), never rewrite whole files another agent may also touch.

- Edit files only. No git commit, no version bump, don't touch `review/` or planning files.
- Read the code fully first, fix the root cause with the smallest diff. Pure-taste items: smallest sensible change.
- Comment each change with the issue id: `// review <id> — <short reason>`.
- Items needing an owner decision: skip and report with 3 concrete options (first = your recommendation).
- Money/stock/permission paths: UI, labels, validation and confirms only, unless you can prove a real bug (then fix at the root and say so).
{{PROJECT_RULES}}
- Verify: `{{TYPECHECK_CMD}}` clean; tests of touched files pass (`{{TEST_CMD}}`). One small test per behavioural fix where practical. Known pre-existing failures: {{KNOWN_FAILURES}}.

REPORT back: per issue id — done / partial / skipped (+why), file, one-line change; tests added; exact typecheck/test summary lines; owner decisions needed (each with 3 options, recommended first).
