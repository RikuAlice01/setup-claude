"""task-tracker — แผนงานเก็บเป็น JSON · PLAN.md ถูกสร้างจาก JSON

โครง (โฟลเดอร์ plan/ อยู่ใน git):
  plan/plan.json          {"title", "lastSection", "tasks": [แถวตาราง "งานที่เหลือ"], "layout": [ลำดับบล็อกของ PLAN.md]}
  plan/sections/<§>.md    เนื้อหาเต็มของหมวด (รวมบรรทัดหัว "## <§> · ชื่อ")
  plan/blocks/<n>.md      ข้อความอื่นที่ไม่ใช่หมวด (หัวไฟล์ · คำอธิบายสถานะ · หัวภาค · ภาค 3/4 ส่วนที่ไม่มีเลข §)

แถวงาน: {"id": "896", "task": "<markdown>", "status": "<markdown ของช่องสถานะ>", "next": "<markdown>"}
สถานะอ่านจากอีโมจินำหน้า: 🔵 doing · ⚪ todo · 🟡 waiting-owner · 🟠 waiting-other · 🟣 closed · ⚫ optional

คำสั่ง (รันจากรากโปรเจกต์):
  python <tracker>/capture/plan.py import PLAN.md plan/      แปลง PLAN.md เดิมเป็น plan/ (ครั้งแรก · ไม่ทับถ้ามีอยู่แล้ว เว้นแต่ --force)
  python <tracker>/capture/plan.py render plan/ PLAN.md      สร้าง PLAN.md จาก plan/
  python <tracker>/capture/plan.py check plan/ PLAN.md       PLAN.md ตรงกับ plan/ ไหม (exit 1 ถ้าไม่ตรง — ใช้ใน hook/CI)
  python <tracker>/capture/plan.py new plan/ "[FEAT]" "<คำสั่งของเจ้าของงานตามตัวอักษร>" [--date "14 พ.ย. 2569"]
                                                            เพิ่มงานใหม่: แถวบนสุด + ไฟล์หมวด · พิมพ์เลข § ที่ได้
  python <tracker>/capture/plan.py status plan/ <§> <doing|todo|waiting|blocked|closed|optional> "<ถึงขั้นไหนแล้ว>" ["<ขั้นถัดไป>"]
"""
import json
import os
import re
import sys

STATUS = {
    'doing': '🔵 **กำลังทำ**', 'todo': '⚪ **ยังไม่เริ่ม**', 'waiting': '🟡 **รอเคาะ**',
    'blocked': '🟠 **รอคนอื่นลงมือ**', 'closed': '🟣 **ปิดแล้ว รอสรุป**', 'optional': '⚫ **เลือกได้**',
}
ROW = re.compile(r'^\| \*\*(\d+)\*\* \| (.*) \| (.*) \| (.*) \|\s*$')
SECTION = re.compile(r'^## (\d+) · ')
FENCE = re.compile(r'^\s*(```|~~~)')


def _load(d):
    return json.load(open(os.path.join(d, 'plan.json'), encoding='utf8'))


def _save(d, plan):
    tmp = os.path.join(d, 'plan.json.tmp')
    json.dump(plan, open(tmp, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(d, 'plan.json'))


def _write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf8', newline='\n').write(text)


def split_cells(line):
    """แยกช่องของแถวตาราง โดยไม่ตัด | ที่อยู่ในโค้ด `...`"""
    cells, buf, code = [], '', False
    body = line.strip()[1:-1] if line.strip().endswith('|') else line.strip()[1:]
    for ch in body:
        if ch == '`':
            code = not code
        if ch == '|' and not code:
            cells.append(buf.strip())
            buf = ''
        else:
            buf += ch
    cells.append(buf.strip())
    return cells


def do_import(src, d, force=False):
    if os.path.exists(os.path.join(d, 'plan.json')) and not force:
        sys.exit(f'{d}/plan.json มีอยู่แล้ว — ใส่ --force ถ้าจะทับ')
    lines = open(src, encoding='utf8').read().split('\n')
    layout, tasks, buf, cur, fence = [], [], [], None, False
    nblk = 0

    def flush():
        nonlocal buf, nblk
        if not buf:
            return
        if cur:
            _write(os.path.join(d, 'sections', f'{cur}.md'), '\n'.join(buf))
            layout.append({'section': cur})
        else:
            nblk += 1
            name = f'{nblk:03d}.md'
            _write(os.path.join(d, 'blocks', name), '\n'.join(buf))
            layout.append({'block': name})
        buf = []

    table_done = False
    i = 0
    while i < len(lines):
        ln = lines[i]
        if FENCE.match(ln):
            fence = not fence
        # ตารางงานที่เหลือ: แถว | **N** | … ช่วงแรกของไฟล์ (ตารางเดียว)
        if not fence and not table_done and ROW.match(ln):
            flush()
            while i < len(lines) and ROW.match(lines[i]):
                c = split_cells(lines[i])
                if len(c) != 4:
                    sys.exit(f'แถวตารางมี {len(c)} ช่อง (ต้อง 4): {lines[i][:80]}')
                tasks.append({'id': c[0].strip('*'), 'task': c[1], 'status': c[2], 'next': c[3]})
                i += 1
            layout.append({'table': True})
            table_done = True
            continue
        m = SECTION.match(ln) if not fence else None
        if m or (not fence and ln.startswith('# ') and cur):
            flush()
            cur = m.group(1) if m else None
        buf.append(ln)
        i += 1
    flush()
    last = max([int(t['id']) for t in tasks] + [int(x['section']) for x in layout if 'section' in x] + [0])
    title = next((l[2:].strip() for l in lines if l.startswith('# ')), 'แผนงาน')
    plan = {'version': 1, 'title': title, 'lastSection': last, 'tasks': tasks, 'layout': layout}
    os.makedirs(d, exist_ok=True)
    _save(d, plan)
    print(f'imported {len(tasks)} tasks · {sum(1 for x in layout if "section" in x)} sections · {nblk} blocks → {d}')


def render(d):
    plan = _load(d)
    out = []
    for item in plan['layout']:
        if item.get('table'):
            out.append('\n'.join(f'| **{t["id"]}** | {t["task"]} | {t["status"]} | {t["next"]} |' for t in plan['tasks']))
        elif 'section' in item:
            out.append(open(os.path.join(d, 'sections', f'{item["section"]}.md'), encoding='utf8').read())
        else:
            out.append(open(os.path.join(d, 'blocks', item['block']), encoding='utf8').read())
    return '\n'.join(out)


def first_part_index(plan, d):
    """ตำแหน่งที่หมวดใหม่ไปอยู่: ต้นภาค 1 (หมวดใหม่อยู่บนสุดเหมือนตาราง) ·
    ถ้าภาค 1 มีหมวดแล้ว = ก่อนหมวดแรก · ถ้ายังไม่มี = ต่อจากบล็อกที่มี "# ภาค 1" · ไม่มีหัวภาคเลย = ท้ายไฟล์"""
    for k, item in enumerate(plan['layout']):
        if 'section' in item:
            return k
        if 'block' in item:
            text = open(os.path.join(d, 'blocks', item['block']), encoding='utf8').read()
            if re.search(r'^# ภาค 1', text, re.M):
                nxt = plan['layout'][k + 1] if k + 1 < len(plan['layout']) else None
                if not (nxt and 'section' in nxt):
                    return k + 1
    return len(plan['layout'])


def cmd_new(d, tag, quote, date=None):
    plan = _load(d)
    n = str(int(plan.get('lastSection', 0)) + 1)
    when = f' {date}' if date else ''
    plan['tasks'].insert(0, {'id': n, 'task': f'{tag} เจ้าของงานสั่ง{when} — *"{quote}"*', 'status': STATUS['todo'], 'next': '—'})
    _write(os.path.join(d, 'sections', f'{n}.md'), f'## {n} · {quote[:60]}\n\n> เจ้าของงาน{when}: *"{quote}"*\n')
    plan['layout'].insert(first_part_index(plan, d), {'section': n})
    plan['lastSection'] = int(n)
    _save(d, plan)
    print(n)


def cmd_status(d, sid, key, note, nxt=None):
    if key not in STATUS:
        sys.exit(f'สถานะต้องเป็นหนึ่งใน {", ".join(STATUS)}')
    plan = _load(d)
    t = next((t for t in plan['tasks'] if t['id'] == str(sid)), None)
    if not t:
        sys.exit(f'ไม่มีแถว §{sid}')
    t['status'] = STATUS[key] + (f' · {note}' if note else '')
    if nxt is not None:
        t['next'] = nxt
    _save(d, plan)
    print('ok', sid, key)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    flags = {x.split('=')[0]: (x.split('=', 1)[1] if '=' in x else True) for x in sys.argv[1:] if x.startswith('--')}
    if not a:
        print(__doc__)
        sys.exit(1)
    cmd = a[0]
    if cmd == 'import':
        do_import(a[1], a[2], force='--force' in flags)
    elif cmd == 'render':
        _write(os.path.abspath(a[2]), render(a[1]))
        print('wrote', a[2])
    elif cmd == 'check':
        same = render(a[1]) == open(a[2], encoding='utf8').read()
        print('PLAN.md ตรงกับ plan/' if same else 'PLAN.md ไม่ตรงกับ plan/ — รัน plan.py render')
        sys.exit(0 if same else 1)
    elif cmd == 'new':
        cmd_new(a[1], a[2], a[3], flags.get('--date'))
    elif cmd == 'status':
        cmd_status(a[1], a[2], a[3], a[4] if len(a) > 4 else '', a[5] if len(a) > 5 else None)
    else:
        print(__doc__)
        sys.exit(1)


if __name__ == '__main__':
    main()
