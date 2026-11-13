# prompts — ข้อความสั่งงานที่ใช้ซ้ำได้

แปลงจาก `1promts.md` (brief ของโปรเจกต์ ERP หนึ่งตัว) ให้เป็นแม่แบบที่ใช้กับโปรเจกต์ไหนก็ได้

## ไฟล์

| ไฟล์ | ใช้ตอนไหน |
|---|---|
| `new-project-brief.md` | ข้อความแรกของโปรเจกต์ใหม่ — ขอบเขต · repo · ออกแบบ · stack · docker · เครื่องมือ · ขั้นแรกที่ขอ |
| `existing-project-adoption.md` | โปรเจกต์ที่พัฒนาแล้ว — สำรวจ → เสนอส่วนต่าง → ลงมือแบบไม่ทับ (`*.proposed`) |
| `feature-request.md` | สั่งฟีเจอร์ใหม่ — บังคับ PLAN.md + แผน 9 ด้าน + คำถามก่อนลงมือ |
| `ui-conventions.md` | บล็อกข้อตกลงหน้าจอ (sidebar ย่อได้ · pagination sticky · stat card 4 ใบเป็นตัวกรอง · เวอร์ชันใน footer · ส่งออก PDF/Excel · ค้นหาทุกช่อง · filter drawer ขวา · dropdown ค้นหาได้ · ThaiDatetimePicker · audit log · แผนที่/GIS · Figma) — แปะใน brief หรือ CLAUDE.md |
| `examples/erp-1promts.md` | `1promts.md` ต้นฉบับ = ตัวอย่าง brief ที่เติมแล้ว |

## ตัวแปร

| ตัวแปร | ไฟล์ | ตัวอย่าง |
|---|---|---|
| `{{PROJECT_NAME}}` `{{SYSTEM_TYPE}}` | brief | `Acme` · `ระบบ ERP` |
| `{{REQUIREMENT_DOCS}}` | brief | `PROPOSAL_v2.pdf` |
| `{{REPO_LAYOUT}}` | brief | ผลจากโมดูล repos |
| `{{FIGMA_URL}}` | brief · ui | ลิงก์ Figma หรือ "อยู่ใน repo.md" |
| `{{UI_CONVENTIONS_BLOCK}}` | brief | เนื้อหาบล็อกใน `ui-conventions.md` |
| `{{FRONTEND}}` … `{{QUEUE}}` `{{MAPS}}` `{{DEFAULT_LANG}}` | brief · ui | ผลจากโมดูล stack (ชื่อตัวแปรเดียวกัน) |
| `{{GIS_SOURCE}}` `{{REFERENCE_COMPONENTS_LINE}}` | ui | ดูท้าย `ui-conventions.md` |
| `{{EXTRA_TOOLS}}` | brief | ผลจากโมดูล skills · ไม่มีลบบรรทัด |
| `{{REPLY_LANG}}` | ทุกไฟล์ | `ไทย` |
| `{{SETUP_CLAUDE_PATH}}` `{{MODULES}}` | adoption | path ของเรพอนี้ · รายชื่อโมดูลที่เลือก |
| `{{FEATURE_NAME}}` `{{WHAT}}` `{{WHO_WHEN}}` `{{REFERENCES}}` `{{RELATED_MODULES}}` `{{DONT_TOUCH}}` | feature | ผู้ใช้เติมเองตอนสั่งงาน — wizard **ไม่**เติม |

## คำถามที่ wizard ต้องถาม

1. โปรเจกต์ใหม่หรือพัฒนาแล้ว (เลือก brief หรือ adoption)
2. ระบบอะไร · เอกสารขอบเขตอยู่ไหน · Figma อยู่ไหน
3. ข้อตกลงหน้าจอข้อไหนไม่ใช้ (ค่าเริ่มต้น: ใช้ทั้งหมด)
4. ตอบเป็นภาษาอะไร

stack · repo · docker · skills ไม่ต้องถามซ้ำ — ดึงจากคำตอบของโมดูลนั้น

## ผลลัพธ์

wizard เขียน `docs/prompts/brief.md` (หรือ `adoption.md`) ที่เติมแล้ว + คัดลอก `feature-request.md`
ไปไว้ข้างกันให้ผู้ใช้ใช้ซ้ำ · ถ้าผู้ใช้เลือกลงข้อตกลงหน้าจอใน `CLAUDE.md` → ต่อท้ายเป็นหัวข้อใหม่
(ไฟล์มีอยู่แล้ว → เขียน `CLAUDE.md.proposed`)

## โปรเจกต์ที่พัฒนาแล้ว

- ใช้ `existing-project-adoption.md` เป็นลำดับขั้น — ไม่เขียนทับ ไม่เปลี่ยนสแตก
- ข้อตกลงหน้าจอ: เทียบกับจอที่มีอยู่ก่อน ข้อที่ระบบเดิมทำต่างไป **ถามก่อน** ว่าจะให้ทั้งระบบเปลี่ยนตาม
  หรือใช้กับหน้าใหม่เท่านั้น (ใส่ลง PLAN.md ภาค 3)

## ตรวจว่าเสร็จ

- `grep -n "{{" docs/prompts/brief.md` ว่าง (ยกเว้น feature-request ที่ผู้ใช้เติมเอง)
- เทียบกับ `examples/erp-1promts.md`: ทุกบรรทัดของต้นฉบับมีที่ลงในแม่แบบ
