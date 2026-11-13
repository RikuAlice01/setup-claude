---
name: prod-access
description: "Production server access — `ssh {{PROD_SSH_ALIAS}}`; read-only freely, ask before any write/restart/delete, log commands"
metadata:
  type: reference
---

**Access:** `ssh {{PROD_SSH_ALIAS}}` (host, port and user live in `~/.ssh/config`, never in the repo).

**Rules:**
- Read-only commands (logs, `docker ps`, read queries, dry-run maintenance) — run freely.
- Anything that writes, restarts, deletes, or runs a maintenance step with a WRITE flag — **ask the owner first, every time**.
- Every prod command goes into `{{DEVLOG_FILE}}` on the task's line.

**Why:** prod holds real customer data; a wrong write cannot be undone from chat.
