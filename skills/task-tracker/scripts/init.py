"""task-tracker — วางระบบจัดการงาน (แผน + รีวิว) ลงในโปรเจกต์

ใช้: python <skill-dir>/scripts/init.py <รากโปรเจกต์> [--force]
- แผน (อยู่ใน git): ถ้ามี PLAN.md อยู่แล้วและยังไม่มี plan/ ⇒ แปลง PLAN.md เป็น plan/ (ไม่แตะเนื้อหา · สร้างกลับได้ตรงทุกตัวอักษร)
  ถ้าไม่มีทั้งคู่ ⇒ สร้าง plan/ เปล่า (หัวไฟล์ + ตาราง + 4 ภาค) แล้วสร้าง PLAN.md จากมัน
- คัดลอก templates/review → <โปรเจกต์>/review (ไม่ทับไฟล์ที่มีอยู่ เว้นแต่ --force กับไฟล์ใน capture/)
- คัดลอก templates/briefs → <โปรเจกต์>/review/briefs (แม่แบบกฎของ agent · เติม {{...}} เอง)
- สร้าง state.json ว่าง · เพิ่ม review/ ลง .gitignore ถ้ายังไม่มี (ตัวติดตามเป็นของทำงาน ไม่ใช่ของส่ง)
"""
import json
import os
import shutil
import subprocess
import sys

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TPL = os.path.join(SKILL, 'templates')


def copy_tree(src, dst, force_dirs=()):
    for base, _, files in os.walk(src):
        rel = os.path.relpath(base, src)
        out = os.path.join(dst, rel) if rel != '.' else dst
        os.makedirs(out, exist_ok=True)
        for f in files:
            target = os.path.join(out, f)
            force = any(rel == d or rel.startswith(d + os.sep) for d in force_dirs)
            if os.path.exists(target) and not force:
                print('keep   ', os.path.relpath(target, dst))
                continue
            shutil.copy2(os.path.join(base, f), target)
            print('write  ', os.path.relpath(target, dst))


EMPTY_BLOCKS = {
    '001.md': """# แผนงาน {title}

> [!important] **กฎของไฟล์นี้** — ไฟล์นี้ถูกสร้างจาก `plan/` (plan.json + sections/*.md) · **อย่าแก้ PLAN.md ตรง** ให้แก้ที่ `plan/` แล้วรัน `plan.py render`
>
> 1. เก็บแต่งานที่ยังไม่เสร็จ · ตัดรอบ (เขียน TasksSummary) แล้วของที่เสร็จออกไป
> 2. บนสุดคือตารางงานที่เหลือ หนึ่งแถวต่อหนึ่งงาน · สถานะเปลี่ยนเมื่อไรแก้แถวในคอมมิตเดียวกัน
> 3. งานใหม่ลงที่นี่ก่อนลงมือ (`plan.py new`) · เขียนด้วยคำของเจ้าของงาน
> 4. หมายเลขหมวดเป็นของถาวร ห้ามเรียงใหม่ ห้ามใช้ซ้ำ

## 📊 งานที่เหลือ

| § | งาน | สถานะปัจจุบัน | ขั้นถัดไป / ติดอะไร |
|---|---|---|---|""",
    '002.md': """
> **สถานะ** — 🔵 กำลังทำ · ⚪ ยังไม่เริ่ม · 🟡 รอเคาะ (ติดคำตอบเจ้าของงาน) · 🟠 รอคนอื่นลงมือ · 🟣 ปิดแล้ว รอสรุป · ⚫ เลือกได้

# ภาค 1 · งานที่ยังไม่จบ
""",
    '003.md': """# ภาค 2 · ปิดแล้ว รอเขียน TasksSummary

# ภาค 3 · ติดของนอกโค้ด

# ภาค 4 · ความรู้ประจำโปรเจกต์
""",
}


def setup_plan(root):
    plan_dir = os.path.join(root, 'plan')
    plan_md = os.path.join(root, 'PLAN.md')
    # plan.py lives in git (tools/plan/) so CI/hooks can run `plan.py check` — review/ is gitignored
    tool = os.path.join(root, 'tools', 'plan', 'plan.py')
    if not os.path.exists(tool):
        os.makedirs(os.path.dirname(tool), exist_ok=True)
        shutil.copy2(os.path.join(TPL, 'review', 'capture', 'plan.py'), tool)
        print('write   tools/plan/plan.py')
    if os.path.exists(os.path.join(plan_dir, 'plan.json')):
        print('keep    plan/ (มีอยู่แล้ว)')
        return
    if os.path.exists(plan_md):
        subprocess.run([sys.executable, tool, 'import', plan_md, plan_dir], check=True)
        subprocess.run([sys.executable, tool, 'check', plan_dir, plan_md], check=True)
        return
    title = os.path.basename(root.rstrip('/\\'))
    os.makedirs(os.path.join(plan_dir, 'blocks'), exist_ok=True)
    os.makedirs(os.path.join(plan_dir, 'sections'), exist_ok=True)
    for name, text in EMPTY_BLOCKS.items():
        open(os.path.join(plan_dir, 'blocks', name), 'w', encoding='utf8', newline='\n').write(text.replace('{title}', title))
    plan = {'version': 1, 'title': f'แผนงาน {title}', 'lastSection': 0, 'tasks': [],
            'layout': [{'block': '001.md'}, {'table': True}, {'block': '002.md'}, {'block': '003.md'}]}
    json.dump(plan, open(os.path.join(plan_dir, 'plan.json'), 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
    subprocess.run([sys.executable, tool, 'render', plan_dir, plan_md], check=True)
    print('write   plan/ + PLAN.md (แผนเปล่า)')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args:
        print(__doc__)
        sys.exit(1)
    root = os.path.abspath(args[0])
    force = '--force' in sys.argv
    review = os.path.join(root, 'review')
    copy_tree(os.path.join(TPL, 'review'), review, force_dirs=('capture',) if force else ())
    copy_tree(os.path.join(TPL, 'briefs'), os.path.join(review, 'briefs'))
    state = os.path.join(review, 'state.json')
    if not os.path.exists(state):
        json.dump({'items': {}, 'questions': {}}, open(state, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        print('write   state.json')
    gi = os.path.join(root, '.gitignore')
    lines = open(gi, encoding='utf8').read().splitlines() if os.path.exists(gi) else []
    if not any(l.strip().strip('/') == 'review' for l in lines):
        with open(gi, 'a', encoding='utf8') as fh:
            fh.write(('\n' if lines and lines[-1] else '') + 'review/\n')
        print('append  .gitignore: review/')
    setup_plan(root)
    print('\nต่อไป: แก้ review/config.json (title · baseUrl · sections/routes) และ review/login.mjs แล้วรัน node review/capture/capture.mjs')


if __name__ == '__main__':
    main()
