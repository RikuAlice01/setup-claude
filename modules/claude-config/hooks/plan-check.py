#!/usr/bin/env python3
"""PreToolUse hook: block `git commit` while PLAN.md has drifted from plan/.

Wired in .claude/settings.json on Bash|PowerShell. Reads the hook JSON on stdin.
Exit 2 = block the tool call; stderr goes back to Claude as the reason.
No plan/ or no plan.py in this project → allow (task-tracker not set up).
"""
import json, os, subprocess, sys

PLAN_TOOL = "{{PLAN_TOOL}}"        # default: tools/plan/plan.py (from task-tracker init.py)
PLAN_FILE = "{{PLAN_FILE}}"        # default: PLAN.md

try:
    cmd = json.load(sys.stdin).get("tool_input", {}).get("command", "")
except ValueError:
    sys.exit(0)
if "git commit" not in cmd:
    sys.exit(0)

root = os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd())
tool = os.path.join(root, PLAN_TOOL)
if not (os.path.isdir(os.path.join(root, "plan")) and os.path.isfile(tool)):
    sys.exit(0)

r = subprocess.run([sys.executable, tool, "check", "plan", PLAN_FILE], cwd=root,
                   capture_output=True, text=True, encoding="utf-8")
if r.returncode != 0:
    sys.stderr.write(f"{PLAN_FILE} ไม่ตรงกับ plan/ — รัน `python {PLAN_TOOL} render plan {PLAN_FILE}` "
                     f"แล้ว add ทั้ง plan/ และ {PLAN_FILE} ในคอมมิตเดียวกัน\n")
    sys.exit(2)
