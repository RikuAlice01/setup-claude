# modules/claude-config — hook · หน่วยความจำตั้งต้น · คลังกฎ CLAUDE.md

| ไฟล์ | ไปอยู่ที่ | หน้าที่ |
|---|---|---|
| `settings.project.json` | `{{PROJECT_ROOT}}/.claude/settings.json` | hook กัน `git commit` ตอน PLAN.md ไม่ตรงกับ `plan/` + อนุญาตคำสั่ง typecheck/test |
| `hooks/plan-check.py` | `{{PROJECT_ROOT}}/.claude/hooks/plan-check.py` | ตัว hook — ไม่มี `plan/` หรือ `plan.py` = ปล่อยผ่าน (ยังไม่ได้ตั้ง task-tracker) |
| `settings.user-hooks.json` | รวมเข้า `~/.claude/settings.json` | hook ของ strategic-compact (PreToolUse `Edit\|Write`) |
| `memory/*.md` | `~/.claude/projects/{{PROJECT_SLUG}}/memory/` | หน่วยความจำตั้งต้น: ภาษาตอบ · devlog ก่อน · ทีละขั้น · กฎเข้า prod |
| `rules/general.md` · `rules/backend-node-mongo.md` · `rules/frontend-react.md` | คัดเป็นบล็อกเข้า `CLAUDE.md` | คลังกฎที่มาจากความพลาดจริง แยกตามสแตก |

`{{PROJECT_SLUG}}` = path เต็มของโปรเจกต์ที่แทนทุกอักขระที่ไม่ใช่ตัวอักษร/ตัวเลขด้วย `-`
(เช่น `E:\github\My App` → `E--github-My-App`) · เปิด Claude Code ในโปรเจกต์ครั้งหนึ่งก่อน แล้วดูชื่อโฟลเดอร์ที่มันสร้างใน `~/.claude/projects/`

## Placeholders

| ตัวแปร | ค่าปกติ |
|---|---|
| `{{PYTHON}}` | `python` (Windows) · `python3` (macOS/Linux) |
| `{{PLAN_FILE}}` · `{{PLAN_TOOL}}` | `PLAN.md` · `tools/plan/plan.py` |
| `{{TYPECHECK_CMD}}` · `{{TEST_CMD}}` | `npx tsc --noEmit` · `npx vitest` |
| `{{HOME}}` | โฟลเดอร์บ้าน เขียนแบบ `/` (เช่น `C:/Users/me`) |
| `{{REPLY_LANG}}` · `{{SEED_DATE}}` | `Thai` · วันที่ตั้ง |
| `{{DEVLOG_FILE}}` · `{{VERSION_EXAMPLE}}` | `support/devlog.txt` · `0.1.123` |
| `{{PROD_SSH_ALIAS}}` | ชื่อ Host ใน `~/.ssh/config` (ห้ามใส่ IP/พอร์ต/ผู้ใช้ลงเรพอ) |
| `{{KNOWLEDGE_DIR}}` · `{{VERSION_FILE}}` | `support/knowledge` · `frontend/package.json` |
| `{{TENANT_KEYS}}` · `{{TENANT_HELPER}}` | เช่น `companyId` + `branchId` · `backend/src/utils/tenantScope.ts` |
| `{{TZ}}` · `{{I18N_LANGS}}` · `{{UI_DICTIONARY_CMD}}` | `Asia/Bangkok` · `th/en` · `node tools/generate-ui-dictionary.mjs` |

## คำถามที่ wizard ต้องถาม

1. ตอบแชตภาษาอะไร
2. ใช้ task-tracker (`plan/` → PLAN.md) ไหม — ไม่ใช้ ⇒ ไม่ต้องลง hook plan-check
3. ลง strategic-compact ไหม — ลง ⇒ ต้องมี `~/.claude/scripts/hooks/suggest-compact.js` + `~/.claude/scripts/lib/` จาก
   [affaan-m/ECC](https://github.com/affaan-m/ECC) (`scripts/hooks/suggest-compact.js`, `scripts/lib/`) ไม่งั้น hook error ทุกครั้งที่แก้ไฟล์
4. มีเซิร์ฟเวอร์ prod ที่ Claude เข้าได้ไหม — มี ⇒ ชื่อ Host ใน ssh config
5. สแตกหลังบ้าน/หน้าบ้าน (จาก `detect.py`) ⇒ เลือกไฟล์ใน `rules/` · ระบบหลายผู้เช่าไหม ⇒ ใส่/ตัดกฎประทับผู้เช่า

## โปรเจกต์ที่มีอยู่แล้ว (รวม ไม่ทับ)

- `.claude/settings.json` มีอยู่ ⇒ เขียน `.claude/settings.json.proposed` ที่**เติม** `hooks.PreToolUse` เข้าอาร์เรย์เดิม · ห้ามแทน `permissions.allow` เดิม
- `~/.claude/settings.json` เป็นของผู้ใช้ — แสดง diff แล้วให้ผู้ใช้กดยืนยันเอง · ตรวจก่อนว่ามี hook `suggest-compact` อยู่แล้วหรือยัง
- โฟลเดอร์ memory มี `MEMORY.md` อยู่ ⇒ เติมเฉพาะแถว/ไฟล์ที่ยังไม่มี (เทียบจาก `name:` ใน frontmatter)
- `CLAUDE.md` มีกฎอยู่ ⇒ เสนอเฉพาะข้อที่ยังไม่มี เป็น `CLAUDE.md.proposed` · กฎเดิมของโปรเจกต์ชนะเสมอ

## ตรวจว่าเสร็จ

```bash
# hook: ทำให้ PLAN.md เพี้ยนแล้วลอง — ต้องได้ exit 2
echo '{"tool_input":{"command":"git commit -m x"}}' | CLAUDE_PROJECT_DIR=$PWD {{PYTHON}} .claude/hooks/plan-check.py; echo $?
```
- ในเซสชัน Claude Code: `/hooks` เห็น PreToolUse ทั้งสองตัว · `/memory` เห็นไฟล์ตั้งต้น
- แก้ไฟล์ ~50 ครั้ง ⇒ ข้อความ `[StrategicCompact]` ขึ้น
