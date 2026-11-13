# ตัวอย่าง brief ที่เติมแล้ว — ระบบ ERP

> ต้นฉบับ `1promts.md` คงไว้ทุกตัวอักษร (ไม่แก้คำผิด · ปรับแค่ปลายบรรทัดเป็น LF) · ใช้ดูว่า `new-project-brief.md` เติมแล้วหน้าตาเป็นอย่างไร
> ไฟล์ที่อ้างถึง (PROPOSAL .pdf · repo.md) อยู่ในโปรเจกต์ ERP นั้น ไม่ได้อยู่ที่นี่

---

ฉันกำลังสร้างระบบ ERP โดยมีรายละเอียดระบบตาม PROPOSAL ตามไฟล์ AQT_PROPOSAL_27.6.68 V2 For Dev.pdf (สามารถมีฟีเจอร์หรือระบบมากกว่านี้ได้เพื่อให้ระบบทำงานได้อย่างมีประสิทธิภาพ)
การออกแบบใช้ figma อยู่ใน repo.md
การวางโครงสร้าง repo อยู่ใน repo.md ทำ subrepo ด้วย
ในการออกแบบใช้ skill https://github-com.translate.goog/nextlevelbuilder/ui-ux-pro-max-skill
sidebar ย่อขยายได้ แต่ละหน้า หากมีตารางทำ pagiantion และให้อยู่ล่างสุด sticky เสมอ ใช้พื้นที่คุ้มค่า
stats card ให้มี 4 และกดแล้วทำหน้าที่เหมือน filter ข้อมูลได้
footer แสดงเลขเวอร์ชั่นล่าสุดของ frontend เสมอ
แต่ละหน้ารองรับการรายงาน export file pdf และ excel
ช่องค้นหารองรับการค้นหาข้อมูลทุกอย่างได้
filter ทำเป็นปุ่มไอคอนข้างช่องค้นหา กดแล้วแสดงเป็น drawer เลื่อนข้างขวาออกมาด้วย transition animate
datepicker ให้ใช้ ThaiDatetimePicker ที่เคยทำในโปรเจค Growstore System มาใช้
dropdown ทำเป็นแบบค้นหาได้ แบบเดียวกันกับที่ทำใน Growstore System
ทุกการกระทำในระบบ เก็บประวัติข้อมูล
แผนที่ให้ใช้ https://github.com/AnmolSaini16/mapcn
และใช้ GIS จาก https://github.com/prasertcbs/thailand_gis
ui ใช้ https://ui.shadcn.com/ และ Tailwind, Radix และ cmdk
ใช้ https://github.com/caru-ini/stack-diagram สร้าง diagram 
ใช้ https://github.com/cloudflare/security-audit-skill ตรวจสอบความปลอดภัย
ใช้ https://github.com/alibaba/open-code-review  รีวิว code

Stack ใช้ 
frontend : Vite และ TypeScript
กราฟ: ApexCharts +Recharts
Editor: TipTap
backend : fastify
database : MongoDB
bullMQ : redis
รองรับ 2 ภาษา หลักใช้ ไทย ด้วย i18n
Docker แยกคอนเทนเนอร์ กับและสร้าง volume เก็บภาพ และข้อมูลด้วย
