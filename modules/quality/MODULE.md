# modules/quality — ด่าน · e2e · CI · .gitattributes

กฎใน `CLAUDE.md` บอกคนว่าต้องทำ · **ด่านจับตอนที่ลืม** — กฎที่ไม่มีด่านหลุดภายในไม่กี่สัปดาห์

| ไฟล์ | ไปอยู่ที่ | หน้าที่ |
|---|---|---|
| `guards/registry.guard.test.mjs` | `{{GUARD_DIR}}/<ชื่อ>.guard.test.mjs` | ทะเบียน ↔ ไฟล์จริง **สองทาง** (ไฟล์ที่ไม่มีแถว · แถวที่ไม่มีไฟล์) · `node:test` ล้วน ไม่ต้องลงอะไร · ทำสำเนาหนึ่งไฟล์ต่อหนึ่งทะเบียน (`tools/` · `scripts/` · …) |
| `ci.yml` | `.github/workflows/ci.yml` | typecheck + เทสต์ต่อแพ็กเกจ · ด่านทะเบียน · PLAN.md ↔ `plan/` · ทะเบียนที่ถูกสร้าง (รันตัวสร้างแล้ว `git diff --exit-code`) |
| `e2e/login.ts` · `e2e/playwright.config.ts` | `{{E2E_DIR}}/helpers/login.ts` · `{{E2E_DIR}}/../playwright.config.ts` | ล็อกอินจริงด้วยบัญชีทดสอบ (เสถียรกว่าการฉีดโทเคน) · รหัสจาก env เท่านั้น |
| `.gitattributes` | รากเรพอ (ทุกเรพอย่อยด้วย) | LF ทุกไฟล์ · **CRLF ให้ `.bat`/`.cmd`/`.ps1`** · ไบนารีห้ามแตะ |

ด่าน "PLAN ↔ plan" ในเครื่อง → hook `plan-check.py` ของ `modules/claude-config` (กันตอน `git commit`) · ใน CI → ขั้น `PLAN.md matches plan/`

## Placeholders

| ตัวแปร | ค่าปกติ |
|---|---|
| `{{GUARD_DIR}}` · `{{REPO_FROM_GUARD}}` | `tests/guards` · `../..` (path จากไฟล์ด่านถึงรากเรพอ) |
| `{{REGISTRY_DIR}}` · `{{REGISTRY_DOC}}` · `{{REGISTRY_EXT}}` | `tools` · `docs/knowledge/tools.md` · `\.(mjs\|js\|py)` |
| `{{CI_PACKAGES}}` · `{{NODE_VERSION}}` · `{{CI_TEST_CMD}}` | `backend, frontend` · `22` · `npx vitest run` |
| `{{PLAN_TOOL}}` · `{{PLAN_FILE}}` | `tools/plan.py` (ต้องเป็นสำเนาที่อยู่ใน git — `review/` ถูก ignore) · `PLAN.md` |
| `{{GENERATE_CMDS}}` | คำสั่งสร้างทะเบียน เช่น `node tools/generate-ui-dictionary.mjs` · ไม่มี ⇒ ลบขั้นนั้น |
| `{{E2E_DIR}}` · `{{E2E_BASE_URL}}` | `frontend/e2e` · `http://127.0.0.1:3000` |
| `{{LOGIN_USER_SELECTOR}}` · `{{LOGIN_PASS_SELECTOR}}` · `{{LOGIN_SUBMIT_SELECTOR}}` | selector ของฟอร์มล็อกอินจริง |

⚠ `ci.yml` มี `${{ github.ref }}` / `${{ matrix.package }}` ของ GitHub Actions (มีช่องว่างใน `{{ }}`) — ตัวแทนค่าต้องแทนเฉพาะ `{{NAME}}` ที่ไม่มีช่องว่าง

## คำถามที่ wizard ต้องถาม

1. แพ็กเกจที่มี `package.json` + typecheck/test (จาก `detect.py`) — ตัวไหนเข้า CI
2. มีโฟลเดอร์เครื่องมือ/สคริปต์ที่ต้องมีทะเบียนไหม (`tools/` · `scripts/`) — แต่ละตัวได้ด่านหนึ่งไฟล์
3. มีทะเบียนที่ถูกสร้างอัตโนมัติไหม (UI dictionary ฯลฯ) — คำสั่งสร้าง
4. มี Playwright ไหม · หน้า login ใช้ selector อะไร · บัญชีทดสอบอยู่ในฐานไหน (**ห้ามบน prod**)
5. CI รันเมื่อไร — PR เข้า main อย่างเดียว (ประหยัดนาที, ค่าปกติ) หรือทุก push
6. มี submodule ส่วนตัวไหม ⇒ ต้องตั้ง secret `GH_SUBMODULE_TOKEN` (PAT Contents:Read)

## โปรเจกต์ที่มีอยู่แล้ว (รวม ไม่ทับ)

- มี `.github/workflows/ci.yml` แล้ว ⇒ เขียน `ci.yml.proposed` ที่เติมเฉพาะ job `repo-guards` · ไม่แตะ job เดิม
- มี `.gitattributes` แล้ว ⇒ เติมเฉพาะบรรทัด CRLF ที่ขาด · หลังเติม `git add --renormalize .` ในคอมมิตแยก (diff ใหญ่แต่ไม่มีเนื้อหาเปลี่ยน)
- มี e2e helper ล็อกอินอยู่แล้ว ⇒ ใช้ของเดิม ไม่ลงซ้ำ · แค่ย้ายรหัสที่ hardcode ไปเป็น env
- ทะเบียนเดิมที่ยังไม่มีด่าน ⇒ ลงด่านแล้ว**รันก่อน** — รายการที่มันฟ้องคือหนี้ที่มีอยู่แล้ว เคลียร์ในคอมมิตเดียวกับที่ลงด่าน

## ตรวจว่าเสร็จ

```bash
node --test "{{GUARD_DIR}}/*.test.mjs"        # เขียว · แล้วลองลบแถวหนึ่งแถว ⇒ ต้องแดง (ด่านที่ไม่เคยแดงอาจเฝ้าที่ว่าง)
git ls-files --eol | grep '\.bat'              # ต้องเห็น w/crlf
E2E_USER=… E2E_PASS=… npx playwright test e2e/<spec>.spec.ts --reporter=list
```
CI: เปิด PR เข้า main หรือกด Run workflow ⇒ ทุก job เขียว
