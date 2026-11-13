"""project-wizard — สแกนโปรเจกต์ (อ่านอย่างเดียว) แล้วพิมพ์ JSON ให้ wizard ใช้ตัดสินใจว่าจะถามอะไร

ใช้: python detect.py <รากโปรเจกต์>
- ไม่เขียนอะไรลงดิสก์ · ไม่รัน git/npm · อ่านแค่ชื่อไฟล์ + package.json/.gitmodules/ไฟล์เวอร์ชัน
- เดินลึกสุด MAX_DEPTH ชั้น ข้ามโฟลเดอร์ใหญ่ (node_modules, .git, dist, …)
- mode: "new" = ไม่มีไฟล์ของโปรเจกต์ (ว่าง หรือมีแค่ .git/README/LICENSE) · "existing" = ที่เหลือ
"""
import json
import os
import re
import sys

MAX_DEPTH = 3
SKIP = {'node_modules', '.git', 'dist', 'build', 'target', 'vendor', '.venv', 'venv', '__pycache__',
        '.next', '.nuxt', '.turbo', '.cache', 'coverage', 'out', '.idea', '.vscode', 'review'}
TRIVIAL = {'.git', 'readme.md', 'readme', 'license', 'license.md', '.gitignore', '.gitattributes', '.ds_store'}

# dependency name → label (first match wins per label)
DEP_LABELS = {
    'react': 'react', 'vue': 'vue', 'svelte': 'svelte', 'next': 'next', 'nuxt': 'nuxt', '@angular/core': 'angular',
    'vite': 'vite', 'typescript': 'typescript', 'tailwindcss': 'tailwind', '@radix-ui/react-dialog': 'radix',
    'cmdk': 'cmdk', 'class-variance-authority': 'shadcn',
    'fastify': 'fastify', 'express': 'express', '@nestjs/core': 'nestjs', 'hono': 'hono', 'koa': 'koa',
    'mongoose': 'mongodb', 'mongodb': 'mongodb', 'prisma': 'prisma', '@prisma/client': 'prisma',
    'pg': 'postgres', 'mysql2': 'mysql', 'drizzle-orm': 'drizzle', 'typeorm': 'typeorm', 'pouchdb': 'pouchdb',
    'redis': 'redis', 'ioredis': 'redis', 'bullmq': 'bullmq', 'zod': 'zod',
    'i18next': 'i18n', 'react-i18next': 'i18n', 'vue-i18n': 'i18n',
    'recharts': 'charts', 'chart.js': 'charts', 'echarts': 'charts', 'apexcharts': 'charts',
    '@tauri-apps/api': 'tauri', '@tauri-apps/cli': 'tauri', 'electron': 'electron',
    'leaflet': 'maps', 'maplibre-gl': 'maps', 'ol': 'maps',
    'vitest': 'vitest', 'jest': 'jest', '@playwright/test': 'playwright', 'playwright': 'playwright', 'cypress': 'cypress',
}
MANIFESTS = {
    'package.json': 'node', 'pyproject.toml': 'python', 'requirements.txt': 'python', 'Cargo.toml': 'rust',
    'go.mod': 'go', 'composer.json': 'php', 'Gemfile': 'ruby', 'pom.xml': 'java', 'build.gradle': 'java',
    'build.gradle.kts': 'java', 'pubspec.yaml': 'dart',
}
LOCKS = {'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn', 'package-lock.json': 'npm', 'bun.lockb': 'bun',
         'bun.lock': 'bun', 'poetry.lock': 'poetry', 'uv.lock': 'uv', 'Pipfile.lock': 'pipenv'}
DOC_DIRS = {'docs', 'doc', 'knowledge', 'vault', 'wiki', 'support'}


def read_json(path):
    try:
        with open(path, encoding='utf-8-sig') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def walk(root):
    """yield (rel_dir, dirs, files) up to MAX_DEPTH, pruning SKIP."""
    root_depth = root.rstrip('/\\').count(os.sep)
    for base, dirs, files in os.walk(root):
        depth = base.rstrip('/\\').count(os.sep) - root_depth
        dirs[:] = sorted(d for d in dirs if depth < MAX_DEPTH and d not in SKIP and not d.startswith('dist')
                         and (not d.startswith('.') or d in ('.github', '.claude')))
        rel = os.path.relpath(base, root).replace(os.sep, '/')
        yield ('' if rel == '.' else rel), dirs, sorted(files)


def parse_gitmodules(path):
    subs, cur = [], None
    try:
        lines = open(path, encoding='utf-8').read().splitlines()
    except OSError:
        return subs
    for line in lines:
        m = re.match(r'\s*\[submodule "(.+)"\]', line)
        if m:
            cur = {'name': m.group(1)}
            subs.append(cur)
            continue
        m = re.match(r'\s*(path|url|branch)\s*=\s*(.+)', line)
        if m and cur is not None:
            cur[m.group(1)] = m.group(2).strip()
    return subs


def git_info(root):
    g = os.path.join(root, '.git')
    if not os.path.exists(g):
        return {'isRepo': False}
    info = {'isRepo': True, 'branch': None, 'remotes': []}
    if os.path.isfile(g):  # worktree/submodule: "gitdir: <path>"
        txt = open(g, encoding='utf-8').read().strip()
        g = os.path.normpath(os.path.join(root, txt.split(':', 1)[1].strip()))
    try:
        head = open(os.path.join(g, 'HEAD'), encoding='utf-8').read().strip()
        info['branch'] = head.rsplit('/', 1)[-1] if head.startswith('ref:') else head[:12]
    except OSError:
        pass
    try:
        cfg = open(os.path.join(g, 'config'), encoding='utf-8').read()
        info['remotes'] = re.findall(r'\[remote "(.+?)"\]', cfg)
    except OSError:
        pass
    return info


def detect(root):
    root = os.path.abspath(root)
    out = {
        'root': root, 'mode': 'new', 'git': git_info(root), 'submodules': [],
        'languages': [], 'packageManagers': [], 'stack': [], 'packages': [],
        'versionFiles': [], 'docker': [], 'ci': [], 'tests': [], 'docsDirs': [],
        'claude': {}, 'scriptsDirs': [], 'buildScripts': [],
    }
    if not os.path.isdir(root):
        out['mode'] = 'missing'
        return out

    top = [n for n in os.listdir(root)]
    if any(n.lower() not in TRIVIAL for n in top):
        out['mode'] = 'existing'

    out['submodules'] = parse_gitmodules(os.path.join(root, '.gitmodules'))
    langs, pms, stack = set(), set(), set()

    for rel, dirs, files in walk(root):
        p = (lambda f: f'{rel}/{f}' if rel else f)
        for f in files:
            if f in MANIFESTS:
                langs.add(MANIFESTS[f])
            if f in LOCKS:
                pms.add(LOCKS[f])
            if f == 'package.json':
                pkg = read_json(os.path.join(root, rel, f)) or {}
                deps = {**pkg.get('dependencies', {}), **pkg.get('devDependencies', {})}
                labels = sorted({DEP_LABELS[d] for d in deps if d in DEP_LABELS})
                stack.update(labels)
                out['packages'].append({'path': p(f), 'name': pkg.get('name'), 'stack': labels,
                                        'scripts': sorted(pkg.get('scripts', {}))})
                if pkg.get('version'):
                    out['versionFiles'].append({'path': p(f), 'version': pkg['version']})
            elif f in ('Cargo.toml', 'pyproject.toml'):
                try:
                    m = re.search(r'^version\s*=\s*"([^"]+)"', open(os.path.join(root, rel, f), encoding='utf-8').read(), re.M)
                except OSError:
                    m = None
                if m:
                    out['versionFiles'].append({'path': p(f), 'version': m.group(1)})
            elif f == 'tauri.conf.json':
                v = (read_json(os.path.join(root, rel, f)) or {}).get('version')
                stack.add('tauri')
                if v:
                    out['versionFiles'].append({'path': p(f), 'version': v})
            low = f.lower()
            if low.startswith('docker-compose') or low.startswith('compose.') or low.startswith('dockerfile'):
                out['docker'].append(p(f))
            if low.endswith(('.bat', '.ps1', '.sh')) and rel.count('/') < 1:
                out['buildScripts'].append(p(f))
            if re.match(r'(vitest|jest|playwright|cypress)\.config\.', low) or low in ('pytest.ini', 'conftest.py'):
                out['tests'].append(p(f))
            if low == '.gitlab-ci.yml' or low == 'jenkinsfile' or (rel == '.github/workflows' and low.endswith(('.yml', '.yaml'))):
                out['ci'].append(p(f))
        for d in dirs:
            if d in DOC_DIRS or d.lower() in ('taskssummary', 'tasksummary'):
                out['docsDirs'].append(p(d))
            if d == 'scripts':
                out['scriptsDirs'].append(p(d))

    c = out['claude']
    for name in ('CLAUDE.md', 'PLAN.md', 'start-tutorial.md', '.claude/settings.json', '.claude/settings.local.json',
                 'plan/plan.json', 'support/devlog.txt', 'devlog.txt', '.gitattributes', '.env.example'):
        c[name] = os.path.exists(os.path.join(root, name))
    skills_dir = os.path.join(root, '.claude', 'skills')
    c['projectSkills'] = sorted(os.listdir(skills_dir)) if os.path.isdir(skills_dir) else []
    c['claudeMdLines'] = sum(1 for _ in open(os.path.join(root, 'CLAUDE.md'), encoding='utf-8', errors='replace')) if c['CLAUDE.md'] else 0

    if 'node' in langs and 'typescript' in stack:
        langs.add('typescript')
    out['languages'] = sorted(langs)
    out['packageManagers'] = sorted(pms)
    out['stack'] = sorted(stack)
    out['suggestedModules'] = suggest(out)
    return out


def suggest(d):
    """module → 'adopt' (exists, merge into it) | 'add' (missing, recommend) | 'skip' (n/a by default)."""
    c, new = d['claude'], d['mode'] == 'new'
    s = {
        'knowledge': 'adopt' if d['docsDirs'] else 'add',
        'versioning': 'adopt' if d['versionFiles'] else 'add',
        'tasks-summary': 'adopt' if any(x.lower().endswith(('taskssummary', 'tasksummary')) for x in d['docsDirs']) else 'add',
        'claude-config': 'adopt' if (c.get('.claude/settings.json') or c.get('.claude/settings.local.json')) else 'add',
        'skills': 'add',
        'quality': 'adopt' if (d['tests'] or d['ci']) else 'add',
        'tutorial': 'adopt' if c.get('start-tutorial.md') else 'add',
        'stack': 'add' if new else 'adopt',
        'docker': 'adopt' if d['docker'] else ('add' if new else 'skip'),
        'repos': 'adopt' if d['submodules'] else 'skip',
        'prod-maintenance': 'adopt' if d['scriptsDirs'] else 'skip',
    }
    return s


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('ใช้: python detect.py <รากโปรเจกต์>')
    sys.stdout.reconfigure(encoding='utf-8')
    print(json.dumps(detect(sys.argv[1]), ensure_ascii=False, indent=2))
