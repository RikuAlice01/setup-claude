"""อ่านทุกปัญหาใน review/sections/*.md ให้ id ถาวร

id = "<ไฟล์>:<เลขหัวข้อหน้า/โมดัล>:<ลำดับปัญหา>" เช่น "01:7:2" (หัวข้อที่ 7 ในหมวด 01 ปัญหาที่ 2)
หัวข้อ = บรรทัด `#### …` (หนึ่งหน้า/หนึ่งโมดัล) · ปัญหา = บรรทัด `- **[สูง|กลาง|ต่ำ]** …` ใต้หัวข้อนั้น
ปัญหาที่เจ้าของงานเพิ่มเอง (ไม่มีในรีวิว) อยู่ใน review/extra-issues.json · id ลงท้าย "x<n>"
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # review/
SECDIR = os.path.join(ROOT, 'sections')
EXTRA = os.path.join(ROOT, 'extra-issues.json')
MARK = re.compile(r'\*\*\[(สูง|กลาง|ต่ำ)\]\*\*')


def segments(line):
    """ทุกปัญหาในบรรทัด — ทั้งรายการ `- **[กลาง]** …` และที่ซ้อนในย่อหน้า (คำบรรยายใต้รูป · โมดัลแบบย่อ) ·
    ข้อความของแต่ละข้อ = ตั้งแต่ป้ายระดับจนถึงป้ายถัดไป"""
    parts = MARK.split(line)
    tidy = lambda t: re.sub(r'\s+และ\s*$', '', t.strip(' -·,'))  # noqa: E731 — ข้อในย่อหน้าต่อกันด้วย "และ"
    return [(parts[i], tidy(parts[i + 1])) for i in range(1, len(parts) - 1, 2)]


HEAD = re.compile(r'^#### (.+)$')


def plain(text):
    """ข้อความแบบที่คนเห็นบน HTML — ไม่มี ** และ ` · ช่องว่างยุบ"""
    t = re.sub(r'\*\*|`', '', text)
    return re.sub(r'\s+', ' ', t).strip()


def section_files():
    return [f for f in sorted(os.listdir(SECDIR)) if f.endswith('.md') and not f.startswith('00')]


def load_extra():
    try:
        return json.load(open(EXTRA, encoding='utf8'))
    except FileNotFoundError:
        return []


def parse():
    """คืน (issues, headings) · issues = [{id, sec, secTitle, head, headNo, sev, text, extra}]"""
    issues, headings = [], []
    extra = load_extra()
    for f in section_files():
        sec = f[:2]
        lines = open(os.path.join(SECDIR, f), encoding='utf8').read().split('\n')
        sec_title = plain(lines[0].lstrip('# ')) if lines else sec
        head, head_no, n = None, 0, 0
        for ln in lines:
            m = HEAD.match(ln)
            if m:
                head_no += 1
                head, n = plain(m.group(1)), 0
                headings.append({'sec': sec, 'headNo': head_no, 'head': head})
                continue
            if head and not ln.lstrip().startswith('|'):
                for sev, text in segments(ln):
                    n += 1
                    issues.append({'id': f'{sec}:{head_no}:{n}', 'sec': sec, 'secTitle': sec_title, 'head': head,
                                   'headNo': head_no, 'sev': sev, 'text': plain(text), 'extra': False})
    titles = {i['sec']: i['secTitle'] for i in issues}
    for x in extra:
        issues.append({**x, 'secTitle': titles.get(x['sec'], x['sec']), 'extra': True})
    return issues, headings
