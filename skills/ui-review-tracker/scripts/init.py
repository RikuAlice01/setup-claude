"""ui-review-tracker — วางโครง review/ ลงในโปรเจกต์

ใช้: python <skill-dir>/scripts/init.py <รากโปรเจกต์> [--force]
- คัดลอก templates/review → <โปรเจกต์>/review (ไม่ทับไฟล์ที่มีอยู่ เว้นแต่ --force กับไฟล์ใน capture/)
- คัดลอก templates/briefs → <โปรเจกต์>/review/briefs (แม่แบบกฎของ agent · เติม {{...}} เอง)
- สร้าง state.json ว่าง · เพิ่ม review/ ลง .gitignore ถ้ายังไม่มี (ตัวติดตามเป็นของทำงาน ไม่ใช่ของส่ง)
"""
import json
import os
import shutil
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
    print('\nต่อไป: แก้ review/config.json (title · baseUrl · sections/routes) และ review/login.mjs แล้วรัน node review/capture/capture.mjs')


if __name__ == '__main__':
    main()
