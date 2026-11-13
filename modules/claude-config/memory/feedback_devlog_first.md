---
name: devlog-first
description: "Hard rule — append the task to {{DEVLOG_FILE}} BEFORE any edit. Format M/D/Y + [ ]/[...]/[/] + version"
metadata:
  type: feedback
---

**Rule:** the first action on any task is one line in `{{DEVLOG_FILE}}`, before reading code or editing.

```
M/D/Y\t[STATE] description ({{VERSION_EXAMPLE}})
```

- Date `M/D/Y`, no leading zeros, full year (`5/18/2026`).
- STATE: `[ ]` queued · `[...]` in progress (only one at a time) · `[/]` done. **`[/]`, never `[x]`** — count the file before writing; the file is the convention.
- Flip the same line in place; never append a second "done" line.

**Why:** chat instructions get lost between sessions; the devlog is the trail that survives context loss.

**How to apply:** new request → `[ ]` line + PLAN.md entry → start → `[...]` → ship (commit + version bump) → `[/]` in the same commit.
