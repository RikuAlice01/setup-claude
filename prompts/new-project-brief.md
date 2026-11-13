# Prompt — เริ่มโปรเจกต์ใหม่ (brief แรก)

> ใช้เป็นข้อความแรกที่ส่งให้ Claude ในโปรเจกต์ใหม่ · เติม `{{...}}` ให้ครบ · หมวดไหนไม่มีให้ลบทั้งหมวด
> project-wizard เติมให้อัตโนมัติจากคำตอบสัมภาษณ์ได้ · ตัวอย่างที่เติมแล้ว: `examples/erp-1promts.md`

---

```markdown
ฉันกำลังสร้าง {{SYSTEM_TYPE}} ชื่อ {{PROJECT_NAME}}

## ขอบเขต
รายละเอียดระบบตามเอกสาร {{REQUIREMENT_DOCS}}
(เพิ่มฟีเจอร์หรือระบบนอกเหนือเอกสารได้ ถ้าทำให้ระบบทำงานได้มีประสิทธิภาพขึ้น —
แต่ให้เสนอก่อนและลง PLAN.md ภาค 3 รอเคาะ ไม่ใช่ทำไปเลย)

## วิธีทำงาน
- ทุกคำสั่งของฉันลง `PLAN.md` ก่อนลงมือ (ตามกฎใน CLAUDE.md) · ใช้คำของฉัน ไม่ใช่คำที่ตีความแล้ว
- ฟีเจอร์ใหม่ = วางแผนครบทุกจุดก่อน (เขียน · อ่าน/แสดง · ใครดึงไปใช้ · สคีมา · สิทธิ์ · ขอบเขตข้อมูล ·
  ข้อมูลเก่า · เอกสาร · เทสต์+เวอร์ชัน) แล้วถามข้อที่ต้องเคาะ
- ทำทีละขั้น จบขั้นแล้วสรุปสั้นๆ ให้ฉันดู
- ตอบเป็นภาษา{{REPLY_LANG}} · commit message ภาษาอังกฤษ

## Repo
{{REPO_LAYOUT}}
<!-- ตัวอย่าง: repo หลัก + sub repo (git submodule) แยก frontend / backend / admin-frontend / admin-backend
     ตามรายการใน repo.md · หรือ: repo เดียว (monorepo) -->

## ออกแบบ
- ไฟล์ออกแบบ: {{FIGMA_URL}}
- ใช้สกิล ui-ux-pro-max ในการออกแบบ
{{UI_CONVENTIONS_BLOCK}}
<!-- แปะบล็อกจาก prompts/ui-conventions.md -->

## Stack
| ชั้น | ใช้ |
|---|---|
| Frontend | {{FRONTEND}} |
| UI | {{UI_KIT}} |
| กราฟ | {{CHARTS}} |
| Editor | {{EDITOR}} |
| แผนที่ / GIS | {{MAPS}} |
| Backend | {{BACKEND}} |
| Database | {{DATABASE}} |
| คิว/แคช | {{QUEUE}} |
| ภาษา | i18n 2 ภาษา · หลัก {{DEFAULT_LANG}} |
<!-- ตัวเลือกและเหตุผล: modules/stack/catalog.md -->

## รันระบบ
Docker แยกคอนเทนเนอร์ต่อบริการ · named volume เก็บรูปและข้อมูล · ทุกบริการมี healthcheck
(แม่แบบ: modules/docker)

## เครื่องมือ
- diagram: https://github.com/caru-ini/stack-diagram
- ตรวจความปลอดภัย: https://github.com/cloudflare/security-audit-skill
- รีวิวโค้ด: https://github.com/alibaba/open-code-review
{{EXTRA_TOOLS}}

## ขั้นแรกที่ขอ
1. อ่านเอกสารขอบเขตทั้งหมด แล้วสรุปเป็นรายการโมดูล/หน้าจอลง PLAN.md (ยังไม่เขียนโค้ด)
2. รายการคำถามที่ต้องเคาะก่อนเริ่ม (ข้อละ 3 ตัวเลือก ตัวแนะนำอยู่บนสุด)
3. ลำดับการสร้างที่เสนอ: โครง repo → docker → auth/สิทธิ์ → คอมโพเนนต์กลาง → โมดูลแรก
```
