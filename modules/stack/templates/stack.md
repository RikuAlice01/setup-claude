# สแตกของ {{PROJECT_NAME}}

> สร้างโดย project-wizard · แก้ได้ · **เปลี่ยนสแตกเมื่อไร แก้ไฟล์นี้ในคอมมิตเดียวกัน**
> ตัวเลือกทั้งหมดและเหตุผลอยู่ที่ `setup-claude/modules/stack/catalog.md`

| ชั้น | ใช้ | หมายเหตุ |
|---|---|---|
| Frontend | {{FRONTEND}} | เวอร์ชันบนจอมาจาก `package.json` (`__APP_VERSION__` + `version.json`) |
| UI kit | {{UI_KIT}} | คอมโพเนนต์กลาง: SearchableSelect · ThaiDatetimePicker · DataTable · StatCard · FilterDrawer |
| กราฟ | {{CHARTS}} | |
| Editor | {{EDITOR}} | sanitize ก่อนแสดง |
| แผนที่ | {{MAPS}} | |
| Backend | {{BACKEND}} | Zod + Mongoose ในคอมมิตเดียวกัน · `TZ={{TZ}}` |
| Database | {{DATABASE}} | aggregation วันที่ส่ง `timezone: '{{TZ_OFFSET}}'` |
| คิว/แคช | {{QUEUE}} | |
| ภาษา | {{I18N}} | ภาษาหลัก: {{DEFAULT_LANG}} · ห้าม inline ternary |
| ส่งออก | {{EXPORT}} | เคารพตัวกรอง + ขอบเขตบริษัท/สาขา |
| เทสต์ | {{TESTS}} | |
| รันด้วย | Docker Compose — ดู `docker-compose.yml` และ `{{KNOWLEDGE_DIR}}/deploy.md` | |

## โปรเจกต์อ้างอิง

{{REFERENCE_PROJECT}} — คอมโพเนนต์ที่คัดลอกมาจากที่นั่นได้ แทนการเขียนใหม่
