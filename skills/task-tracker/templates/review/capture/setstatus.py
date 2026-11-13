"""Claude ตั้งสถานะงานใน review/state.json

ใช้: python review/capture/setstatus.py <todo|doing|done> "<หมายเหตุสั้น>" <id> [<id> ...]
ไม่แตะการตัดสินใจของเจ้าของงาน (d) · หน้าเว็บดึงใหม่เองทุก 10 วินาที
"""
import json
import os
import sys
from datetime import datetime, timezone

STATE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'state.json')
s_, note, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
assert s_ in ('todo', 'doing', 'done') and ids
st = json.load(open(STATE, encoding='utf8'))
for i in ids:
    it = st['items'].setdefault(i, {})
    if it.get('d') != 'fix':
        print('skip (owner did not choose fix):', i)
        continue
    it['s'] = s_
    if note:
        it['note'] = note
    it['at'] = datetime.now(timezone.utc).isoformat()
st['updatedAt'] = datetime.now(timezone.utc).isoformat()
tmp = STATE + '.tmp'
json.dump(st, open(tmp, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
os.replace(tmp, STATE)
print('ok', s_, ids)
