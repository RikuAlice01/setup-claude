"""เพิ่มคำถามรอเคาะต่อท้าย (ไม่แตะคำถาม/คำตอบเดิม) · ใช้: python review/capture/addq.py <file.json>
file.json = [{"title":..., "issues":[...], "context":..., "options":[3 ข้อ แนะนำมาก่อน]}]"""
import json
import os
import sys
from datetime import datetime, timezone

P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'state.json')
new = json.load(open(sys.argv[1], encoding='utf8'))
s = json.load(open(P, encoding='utf8'))
qs = s.setdefault('questions', {})
have = {q['title'] for q in qs.values()}
n = max([int(k[1:]) for k in qs] or [0])
for q in new:
    if q['title'] in have:
        continue
    n += 1
    qs[f'q{n}'] = {'title': q['title'], 'issues': q.get('issues', []), 'context': q.get('context', ''), 'options': q['options']}
    print('added', f'q{n}', q['title'])
s['updatedAt'] = datetime.now(timezone.utc).isoformat()
json.dump(s, open(P + '.tmp', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
os.replace(P + '.tmp', P)
