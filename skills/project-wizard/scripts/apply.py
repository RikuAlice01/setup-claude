"""project-wizard — คัดลอกแม่แบบของโมดูลลงโปรเจกต์ พร้อมแทนค่า {{VAR}} · ไม่ทับไฟล์ที่มีอยู่

ใช้:
  python apply.py <โมดูล>[/<ตัวเลือก>] <รากโปรเจกต์> [--var KEY=VALUE ...] [--vars vars.json] [--into <dir>] [--dry-run]
  python apply.py --selftest

- ต้นทาง: <setup-claude>/modules/<โมดูล>/templates[/<ตัวเลือก>]/** — โครงโฟลเดอร์ = โครงในโปรเจกต์ปลายทาง
  (เปลี่ยนที่อยู่ของ modules ได้ด้วย --modules <dir>)
- --into <dir>: วางทั้งชุดไว้ใต้ <dir> (เช่น --into "{{KNOWLEDGE_DIR}}" สำหรับแม่แบบที่เก็บแบบแบน)
- แทน {{VAR}} ทั้งในเนื้อไฟล์และในชื่อไฟล์/โฟลเดอร์ (ยกเว้น ${{ … }} ของ GitHub Actions) · ชื่อไฟล์ลงท้าย .tmpl ถูกตัดออก (package.json.tmpl → package.json)
- เหลือ {{VAR}} ที่ไม่มีค่า ⇒ ไม่เขียนอะไรเลย พิมพ์รายชื่อ แล้วจบด้วยรหัส 2 (ให้ wizard ถามเพิ่ม) · --allow-missing เพื่อเขียนทั้งที่ยังเหลือ
- ปลายทางมีไฟล์อยู่แล้ว: เนื้อเหมือนกัน ⇒ same · ต่างกัน ⇒ เขียน <ไฟล์>.proposed ข้างๆ (ไม่แตะของเดิม) ให้คนรวมเอง
- อ่าน/เขียนเป็นไบต์ ⇒ ปลายบรรทัดคงตามแม่แบบ (.bat ที่เป็น CRLF ยังเป็น CRLF)
บรรทัดสุดท้ายของผลลัพธ์เป็น JSON สรุป: {"written": [...], "proposed": [...], "same": [...], "missing": {...}}
"""
import argparse
import json
import os
import re
import shutil
import sys
import tempfile

SETUP = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.realpath(__file__)))))
VAR = re.compile(r'(?<!\$)\{\{\s*([A-Za-z0-9_]+)\s*\}\}')  # skip GitHub Actions ${{ … }}


def fill(text, vals):
    return VAR.sub(lambda m: vals.get(m.group(1), m.group(0)), text)


def plan_files(src, vals):
    """[(src_path, dest_rel, bytes, missing_vars)]"""
    out = []
    for base, dirs, files in os.walk(src):
        dirs.sort()
        for f in sorted(files):
            sp = os.path.join(base, f)
            rel = os.path.relpath(sp, src).replace(os.sep, '/')
            if rel.endswith('.tmpl'):
                rel = rel[:-5]
            missing = set(VAR.findall(rel)) - set(vals)
            rel = fill(rel, vals)
            data = open(sp, 'rb').read()
            try:
                text = data.decode('utf-8')
            except UnicodeDecodeError:
                text = None  # binary: copy as-is
            if text is not None:
                missing |= set(VAR.findall(text)) - set(vals)
                data = fill(text, vals).encode('utf-8')
            out.append((sp, rel, data, missing))
    return out


def apply(src, root, vals, dry=False, allow_missing=False, into=''):
    if not os.path.isdir(src):
        raise SystemExit(f'ไม่พบแม่แบบ: {src}')
    files = plan_files(src, vals)
    if into:
        pre = fill(into, vals).replace('\\', '/').strip('/')
        extra = set(VAR.findall(pre)) - set(vals)
        files = [(sp, f'{pre}/{rel}', d, m | extra) for sp, rel, d, m in files]
    missing = {rel: sorted(m) for _, rel, _, m in files if m}
    res = {'written': [], 'proposed': [], 'same': [], 'missing': missing}
    if missing and not allow_missing:
        for rel, m in missing.items():
            print('missing', rel, ', '.join(m))
        return res
    for _, rel, data, _ in files:
        dest = os.path.join(root, *rel.split('/'))
        if os.path.exists(dest):
            if open(dest, 'rb').read() == data:
                res['same'].append(rel)
                print('same    ', rel)
                continue
            dest += '.proposed'
            res['proposed'].append(rel + '.proposed')
            print('proposed', rel + '.proposed')
        else:
            res['written'].append(rel)
            print('write   ', rel)
        if not dry:
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            open(dest, 'wb').write(data)
    return res


def selftest():
    tmp = tempfile.mkdtemp()
    try:
        mods, proj = os.path.join(tmp, 'modules'), os.path.join(tmp, 'proj')
        t = os.path.join(mods, 'demo', 'templates')
        os.makedirs(os.path.join(t, '{{DIR}}'))
        open(os.path.join(t, 'a.md'), 'w', encoding='utf-8').write('# {{NAME}} ไทย\n')
        open(os.path.join(t, 'ci.yml'), 'w', encoding='utf-8').write('k: ${{ secrets.X }} ${{ matrix }}\n')
        open(os.path.join(t, '{{DIR}}', 'run.bat.tmpl'), 'wb').write(b'echo {{NAME}}\r\n')
        os.makedirs(proj)
        open(os.path.join(proj, 'a.md'), 'w', encoding='utf-8').write('mine\n')

        r = apply(t, proj, {'NAME': 'X'})
        assert r['missing'] == {'{{DIR}}/run.bat': ['DIR']} and not r['written'], r
        assert not os.path.exists(os.path.join(proj, 'a.md.proposed'))  # nothing written when vars missing

        r = apply(t, proj, {'NAME': 'X', 'DIR': 'ops'})
        assert r['written'] == ['ci.yml', 'ops/run.bat'] and r['proposed'] == ['a.md.proposed'], r
        assert open(os.path.join(proj, 'ci.yml'), encoding='utf-8').read() == 'k: ${{ secrets.X }} ${{ matrix }}\n'
        assert open(os.path.join(proj, 'a.md'), encoding='utf-8').read() == 'mine\n'  # original untouched
        assert open(os.path.join(proj, 'a.md.proposed'), encoding='utf-8').read() == '# X ไทย\n'
        assert open(os.path.join(proj, 'ops', 'run.bat'), 'rb').read() == b'echo X\r\n'  # CRLF kept

        r = apply(t, proj, {'NAME': 'X', 'DIR': 'ops'})  # rerun = idempotent
        assert r['same'] == ['ci.yml', 'ops/run.bat'] and r['proposed'] == ['a.md.proposed'], r

        r = apply(t, proj, {'NAME': 'X', 'DIR': 'ops', 'K': 'docs/kb'}, into='{{K}}')  # --into prefix
        assert 'docs/kb/a.md' in r['written'] and os.path.exists(os.path.join(proj, 'docs', 'kb', 'a.md')), r
        print('selftest ok')
    finally:
        shutil.rmtree(tmp)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('module', nargs='?', help='<โมดูล>[/<ตัวเลือก>] เช่น docker หรือ stack/fastify')
    ap.add_argument('root', nargs='?', help='รากโปรเจกต์ปลายทาง')
    ap.add_argument('--var', action='append', default=[], metavar='KEY=VALUE')
    ap.add_argument('--vars', help='ไฟล์ JSON {"KEY": "VALUE"}')
    ap.add_argument('--modules', default=os.path.join(SETUP, 'modules'))
    ap.add_argument('--into', default='', help='วางไว้ใต้โฟลเดอร์นี้ของโปรเจกต์ (แทน {{VAR}} ได้) เช่น {{KNOWLEDGE_DIR}}')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--allow-missing', action='store_true')
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    if a.selftest:
        return selftest()
    if not (a.module and a.root):
        ap.error('ต้องระบุ <โมดูล> และ <รากโปรเจกต์>')
    vals = json.load(open(a.vars, encoding='utf-8-sig')) if a.vars else {}
    for kv in a.var:
        k, _, v = kv.partition('=')
        vals[k] = v
    mod, _, variant = a.module.partition('/')
    src = os.path.join(a.modules, mod, 'templates', *([variant] if variant else []))
    res = apply(src, os.path.abspath(a.root), vals, a.dry_run, a.allow_missing, a.into)
    print(json.dumps(res, ensure_ascii=False))
    if res['missing'] and not a.allow_missing:
        sys.exit(2)


if __name__ == '__main__':
    main()
