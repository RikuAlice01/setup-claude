#!/usr/bin/env python3
"""Install chosen skills from catalog.json — nothing runs without a "y" per skill.

  python install.py --list
  python install.py ponytail caveman task-tracker            # user level (~/.claude)
  python install.py task-tracker --project <root>            # into <root>/.claude/skills
  python install.py --dry-run ponytail                       # print only

kind=link  local folder of setup-claude → junction (Windows) / symlink (macOS, Linux)
kind=cmd|plugin  commands from the skill's README (npx skills add / claude plugin ...)
With --project, npx commands lose -g/--global and run inside the project.
"""
import json, os, shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent                      # setup-claude/
USER_SKILLS = Path.home() / ".claude" / "skills"
GLOBAL_FLAGS = {"-g", "--global"}


def load():
    return {s["name"]: s for s in json.loads((HERE / "catalog.json").read_text("utf-8"))["skills"]}


def show_list(cat):
    for s in cat.values():
        print(f"{s['name']:<20} [{s['kind']}] {s['purpose']}\n{'':<20} ⚠ {s['conflict']}\n{'':<20} {s['url']}")


def link(src: Path, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    if os.name == "nt":
        import _winapi                         # stdlib; junction needs no admin rights
        _winapi.CreateJunction(str(src), str(dst))
    else:
        dst.symlink_to(src, target_is_directory=True)


def plan(s, project):
    """Return [(description, callable)] for one skill."""
    if s["kind"] == "link":
        src = ROOT / s["source"].split(":", 1)[1]
        dst = (Path(project) / ".claude" / "skills" if project else USER_SKILLS) / s["name"]
        if not src.is_dir():
            return [(f"!! ไม่พบ {src}", None)]
        if dst.exists() or dst.is_symlink():
            return [(f"มีอยู่แล้ว: {dst} (ข้าม)", None)]
        return [(f"link {dst} -> {src}", lambda: link(src, dst))]
    steps = []
    for argv in s["cmd"]:
        argv = [a.replace("{{USER_SKILLS}}", str(USER_SKILLS)) for a in argv]
        if project and argv[0] == "npx":
            argv = [a for a in argv if a not in GLOBAL_FLAGS]
        exe = shutil.which(argv[0])            # npx/claude are .cmd on Windows
        if not exe:
            steps.append((f"!! ไม่พบคำสั่ง {argv[0]} ใน PATH — ข้าม: {' '.join(argv)}", None))
            continue
        cwd = project or None
        steps.append((" ".join(argv), lambda a=[exe] + argv[1:], c=cwd: subprocess.run(a, cwd=c, check=True)))
    return steps


def main(argv):
    sys.stdout.reconfigure(encoding="utf-8")   # Thai text on cp874/cp1252 consoles
    cat = load()
    if not argv or "--list" in argv:
        return show_list(cat)
    dry = "--dry-run" in argv
    project = None
    if "--project" in argv:
        i = argv.index("--project")
        project = str(Path(argv[i + 1]).resolve())
        del argv[i:i + 2]
    names = [a for a in argv if not a.startswith("--")]
    unknown = [n for n in names if n not in cat]
    if unknown:
        sys.exit(f"ไม่รู้จัก: {', '.join(unknown)} — ดู --list")

    for n in names:
        s = cat[n]
        print(f"\n== {n} — {s['purpose']}\n   ⚠ {s['conflict']}")
        if s.get("derived"):
            print("   (คำสั่งนี้ประกอบจากธงของ skills CLI — README ไม่ได้พิมพ์ไว้ตรงตัว)")
        steps = plan(s, project)
        for desc, _ in steps:
            print("   $", desc)
        runnable = [f for _, f in steps if f]
        if dry or not runnable:
            continue
        if input("   ติดตั้งตัวนี้? [y/N] ").strip().lower() != "y":
            print("   ข้าม")
            continue
        try:
            for f in runnable:
                f()
        except (subprocess.CalledProcessError, OSError) as e:
            print(f"   !! ล้มเหลว: {e} — ตัวที่เหลือยังทำต่อ")
            continue
        if s.get("after"):
            print("   ขั้นต่อไป (รันเอง):", s["after"])


if __name__ == "__main__":
    main(sys.argv[1:])
