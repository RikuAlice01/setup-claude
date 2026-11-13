"""task-tracker — ทำ review/index.html หน้าจัดการงาน: ภาพรวม · แผน · รอเคาะ (แผน) · รีวิว · ปัญหา · รอเคาะ (รีวิว)

รีวิว: รวม review/sections/*.md เป็น review/review.md · แผน: ฝัง plan/ ชุดปัจจุบันไว้ (ใช้ตอนเปิดเป็นไฟล์ตรงๆ · ผ่าน serve.mjs อ่านสด)

ใช้: python review/capture/build_html.py   (จากรากโปรเจกต์ · ต้องมี `pip install markdown`)
ชื่อรายงานมาจาก review/config.json "title" · พิมพ์ PDF ด้วย review/capture/pdf.mjs
"""
import json
import os
import re
import sys

import markdown

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from issues import HEAD, MARK, load_extra, parse, section_files  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # review/
src = os.path.join(ROOT, 'review.md')
out = os.path.join(ROOT, 'index.html')
try:
    CONFIG = json.load(open(os.path.join(ROOT, 'config.json'), encoding='utf8'))
except FileNotFoundError:
    CONFIG = {}
TITLE = CONFIG.get('title', 'รีวิว UI')

THAI = re.compile(r'[฀-๿]')
LABEL = re.compile(r'^\*\*[^*]+\*\*\s*$')
ITEM = re.compile(r'^(- |\d+\. )')


def clauses(text):
    """แบ่งย่อหน้าภาษาไทยเป็นวลีตามช่องว่าง (ไทยเว้นวรรคระหว่างวลี)

    ตัดเฉพาะช่องว่างที่มีอักษรไทยทั้งสองข้าง ⇒ ไม่ตัดข้างตัวเลข/คำอังกฤษ ("2 คอลัมน์" · "1440px ปุ่ม") ·
    ไม่ตัดในโค้ด `...` · วลีที่สั้นกว่า 18 ตัวรวมเข้ากับวลีก่อนหน้า (กันรายการคำเดียว)
    """
    toks, buf, in_code = [], '', False
    for ch in text:
        if ch == '`':
            in_code = not in_code
        if ch == ' ' and not in_code:
            toks.append(buf)
            buf = ''
        else:
            buf += ch
    toks.append(buf)
    parts = []
    for tok in toks:
        if not tok:
            continue
        if parts and THAI.search(parts[-1][-1:]) and THAI.match(tok[:1]):
            parts.append(tok)
        elif parts:
            parts[-1] += ' ' + tok
        else:
            parts.append(tok)
    merged = []
    for c in parts:
        if merged and (len(c) < 18 or len(merged[-1]) < 18):
            merged[-1] += ' ' + c
        else:
            merged.append(c)
    return merged


def tidy(text):
    out = []
    for ln in text.split('\n'):
        m = re.match(r'^\*\*ภาพรวม\*\*\s+(.+)$', ln)
        if m:
            out += ['', '**ภาพรวม**', ''] + ['- ' + c for c in clauses(m.group(1).strip())] + ['']
            continue
        prev = out[-1] if out else ''
        is_item = bool(ITEM.match(ln))
        prev_item = bool(ITEM.match(prev)) or prev.startswith('  ')
        if LABEL.match(ln) and prev.strip():
            out.append('')
        elif is_item and prev.strip() and not prev_item:
            out.append('')
        elif ln.strip() and not is_item and prev_item and not ln.startswith('  '):
            out.append('')
        out.append(ln)
        if LABEL.match(ln):
            out.append('')
    return '\n'.join(out)


def mark_issues(fname, text):
    """ใส่ตัวกำกับ `<span class="iss">` ท้ายทุกข้อปัญหา (เลขเดียวกับ issues.parse) · tracker.js เติมป้าย+ปุ่มตรงนั้น ·
    ข้อที่เจ้าของงานเพิ่มเอง (extra-issues.json) ต่อท้ายรายการปัญหาของหัวข้อนั้น"""
    sec = fname[:2]
    extra = [x for x in load_extra() if x['sec'] == sec]
    out, head_no, n, last_issue_at = [], 0, 0, {}

    def tag(iid, sev):
        return f'<span class="iss" id="iss-{iid.replace(":", "-")}" data-id="{iid}" data-sev="{sev}"></span>'

    for ln in text.split('\n'):
        if HEAD.match(ln):
            head_no, n = head_no + 1, 0
            out.append(ln)
            continue
        if head_no and not ln.lstrip().startswith('|') and MARK.search(ln):
            parts = MARK.split(ln)
            rebuilt = parts[0]
            for i in range(1, len(parts) - 1, 2):
                n += 1
                raw = parts[i + 1]
                m = re.search(r'(\s+และ\s*)$', raw)
                body, tail = (raw[:m.start()], m.group(1)) if m else (raw.rstrip(), raw[len(raw.rstrip()):])
                rebuilt += f'**[{parts[i]}]**{body} {tag(f"{sec}:{head_no}:{n}", parts[i])}{tail}'
            out.append(rebuilt)
            last_issue_at[head_no] = len(out)
            continue
        out.append(ln)
    # ข้อที่เจ้าของงานเพิ่ม — แทรกหลังข้อสุดท้ายของหัวข้อนั้น (ไล่จากท้ายไฟล์ ตำแหน่งข้างหน้าไม่เลื่อน)
    for x in sorted(extra, key=lambda x: -last_issue_at.get(x['headNo'], 0)):
        at = last_issue_at.get(x['headNo'])
        if at is None:
            continue
        out.insert(at, f'- **[{x["sev"]}]** {x["text"]} <span class="trk-owner">เจ้าของงานเพิ่ม</span> {tag(x["id"], x["sev"])}')
    return '\n'.join(out)


# รวมไฟล์ใน review/sections/ (เรียงตามชื่อ) เป็น review.md ก่อน
secdir = os.path.join(ROOT, 'sections')
tracked = set(section_files())
parts = []
for f in sorted(os.listdir(secdir)):
    if not f.endswith('.md'):
        continue
    t = open(os.path.join(secdir, f), encoding='utf8').read().strip()
    parts.append(mark_issues(f, t) if f in tracked else t)
md = tidy('\n\n---\n\n'.join(parts) + '\n')

# ทะเบียนปัญหาทั้งหมด (ให้ Claude อ่าน) + สถานะปัจจุบัน (ฝังไว้ใช้ตอนเปิดเป็นไฟล์ตรงๆ)
ISSUES, _ = parse()
json.dump(ISSUES, open(os.path.join(ROOT, 'issues.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
try:
    STATE_NOW = json.load(open(os.path.join(ROOT, 'state.json'), encoding='utf8'))
except FileNotFoundError:
    STATE_NOW = {'items': {}}
ISSUES_JS = json.dumps([{k: i[k] for k in ('id', 'sec', 'secTitle', 'head', 'sev', 'text', 'extra')} for i in ISSUES], ensure_ascii=False)
STATE_JS = json.dumps(STATE_NOW, ensure_ascii=False)
TRACKER_JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tracker.js'), encoding='utf8').read()
PLAN_JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plan.js'), encoding='utf8').read()
PLAN_DIR = os.path.normpath(os.path.join(ROOT, CONFIG.get('planDir', '../plan')))
PLAN_EMBED = 'null'
if os.path.exists(os.path.join(PLAN_DIR, 'plan.json')):
    _plan = json.load(open(os.path.join(PLAN_DIR, 'plan.json'), encoding='utf8'))
    _rd = lambda *p: open(os.path.join(PLAN_DIR, *p), encoding='utf8').read() if os.path.exists(os.path.join(PLAN_DIR, *p)) else ''
    PLAN_EMBED = json.dumps({'plan': _plan,
                             'sections': {x['section']: _rd('sections', x['section'] + '.md') for x in _plan.get('layout', []) if 'section' in x},
                             'blocks': {x['block']: _rd('blocks', x['block']) for x in _plan.get('layout', []) if 'block' in x}}, ensure_ascii=False).replace('</', '<\\/')
open(src, 'w', encoding='utf8', newline='\n').write(md)
body = markdown.markdown(md, extensions=['tables', 'fenced_code', 'toc', 'sane_lists', 'attr_list'])

CSS = """
@page { size: A4; margin: 14mm 12mm 16mm; }
body { font-family: 'IBM Plex Sans Thai', 'Leelawadee UI', 'Tahoma', sans-serif; font-size: 10.5pt; line-height: 1.6; color: #0f1a2a; }
h1 { font-size: 22pt; margin: 0 0 6mm; }
h2 { font-size: 16pt; margin: 10mm 0 3mm; padding-bottom: 2mm; border-bottom: 2px solid #059669; break-before: page; }
h2:first-of-type { break-before: auto; }
h3 { font-size: 12.5pt; margin: 7mm 0 2mm; color: #065f46; break-after: avoid; }
h4 { font-size: 11pt; margin: 5mm 0 1.5mm; break-after: avoid; }
p, li { orphans: 3; widows: 3; }
p { margin: 1.5mm 0; }
p > strong:only-child { display: block; margin-top: 3mm; color: #065f46; break-after: avoid; }
ul, ol { margin: 0.5mm 0 2mm; padding-left: 6mm; }
li { margin: 0.6mm 0; }
img { max-width: 100%; max-height: 165mm; object-fit: contain; border: 1px solid #e3e8ee; border-radius: 4px; display: block; margin: 2mm 0 3mm; break-inside: avoid; }
table { border-collapse: collapse; width: 100%; margin: 2mm 0 4mm; font-size: 9pt; break-inside: auto; }
th, td { border: 1px solid #e3e8ee; padding: 1.5mm 2mm; vertical-align: top; text-align: left; }
th { background: #f5f7f8; }
tr { break-inside: avoid; }
code { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 8.5pt; background: #f1f5f9; padding: 0 1mm; border-radius: 2px; }
blockquote { margin: 2mm 0; padding: 2mm 4mm; border-left: 3px solid #b45309; background: #fffaeb; }
hr { border: 0; border-top: 1px solid #e3e8ee; margin: 5mm 0; }
"""

TRACKER_CSS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tracker.css'), encoding='utf8').read()

html = f"""<!doctype html><html lang="th"><head><meta charset="utf-8">
<title>{TITLE}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans+Thai:wght@400;600;700&display=swap">
<style>{CSS}</style><style>{TRACKER_CSS}</style></head><body>
<section class="trk-intro">
<h2 id="tracker">{TITLE}</h2>
<div class="trk-head"><span id="trk-mode" class="trk-mode"></span></div>
<p>ป้ายสถานะ: <span class="trk-chip trk-none">ยังไม่เลือก</span> <span class="trk-chip trk-keep">คงเดิม</span>
<span class="trk-chip trk-todo">ยังไม่ทำ</span> <span class="trk-chip trk-doing">กำลังทำ</span> <span class="trk-chip trk-done">ทำแล้ว</span>
· กด <b>ต้องการให้แก้</b> / <b>คงเดิมไว้</b> ท้ายแต่ละข้อ (กดซ้ำ = ยกเลิก เปลี่ยนได้ตลอด) · Claude เปลี่ยนสถานะเมื่อเริ่ม/เสร็จงาน</p>
<div class="trk-tabs" role="tablist">
<button type="button" class="trk-tab" role="tab" data-tab="overview">ภาพรวม</button>
<button type="button" class="trk-tab" role="tab" data-tab="plan">แผน</button>
<button type="button" class="trk-tab" role="tab" data-tab="pquestions">รอเคาะ (แผน) <span class="trk-tab-n" id="trk-tab-n-pquestions"></span></button>
<button type="button" class="trk-tab" role="tab" data-tab="review">รีวิว</button>
<button type="button" class="trk-tab" role="tab" data-tab="issues">ปัญหา (รีวิว) <span class="trk-tab-n" id="trk-tab-n-issues"></span></button>
<button type="button" class="trk-tab" role="tab" data-tab="questions">รอเคาะ (รีวิว) <span class="trk-tab-n" id="trk-tab-n-questions"></span></button>
</div>
<div class="trk-pane" data-pane="overview"><div id="trk-overview"></div></div>
<div class="trk-pane" data-pane="plan"><div id="trk-plan"></div></div>
<div class="trk-pane" data-pane="pquestions"><div id="trk-pwaiting"></div><div id="trk-pquestions"></div></div>
<div class="trk-pane" data-pane="issues">
<h3>สรุปทุกหมวด</h3>
<div id="trk-summary"></div>
<details class="trk-all" open><summary>ปัญหาทั้งหมด (ตารางรวมทุกหมวด)</summary><div id="trk-all"></div></details>
</div>
<div class="trk-pane" data-pane="questions">
<div id="trk-questions"></div>
</div>
</section>
<div class="trk-pane" data-pane="review">
{body}
</div>
<script>window.__ISSUES__ = {ISSUES_JS};
window.__STATE__ = {STATE_JS};
window.__PLAN__ = {PLAN_EMBED};</script>
<script>{TRACKER_JS}</script>
<script>{PLAN_JS}</script>
</body></html>"""
open(out, 'w', encoding='utf8').write(html)
print('wrote', out)
