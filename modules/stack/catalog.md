# แคตตาล็อกสแตก — ตัวเลือก + บทเรียนที่ต้องรู้ตอนเลือก

> ใช้คู่กับ `MODULE.md` · wizard อ่านไฟล์นี้เพื่อถามผู้ใช้ทีละหมวด แล้วเขียนผลลง
> `templates/stack.md` ในโปรเจกต์ · **ตัวที่มี ★ คือค่าเริ่มต้น** (ผ่านงานจริงมาแล้ว)
>
> ทุกข้อมีสามส่วน: **เลือกเมื่อ** · **กฎ/กับดักที่ต้องลง CLAUDE.md** · **ของที่ต้องติดตั้ง**

---

## 1 · Frontend

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **Vite + React + TypeScript** | แอปหลังบ้าน/ระบบงาน (ERP, POS, แดชบอร์ด) ที่ไม่ต้องการ SEO |
| Next.js | ต้องมีหน้าสาธารณะที่ต้องติด Google หรือ SSR |
| Tauri 2 ครอบ Vite | ต้องมีแอปเดสก์ท็อป (ปริ้นเตอร์ · ลิ้นชักเงิน · ออฟไลน์) |

**กฎที่ต้องลง CLAUDE.md**
- **เลขเวอร์ชันบนจอมาจาก `package.json` ตอน build** — `define: { __APP_VERSION__ }` + ปลั๊กอินเขียน
  `build/version.json` · แอปที่รันอยู่ poll ไฟล์นี้แล้วเตือน "มีเวอร์ชันใหม่ กดรีโหลด"
  (snippet ด้านล่าง) · `define` ถูกอ่านครั้งเดียวตอนสตาร์ต dev server ⇒ bump แล้วต้องรีสตาร์ต dev
- hook ทุกตัวต้องอยู่**เหนือ** `if (!open) return null` — ไม่งั้น React #310 ตอนเปิด/ปิดโมดัล
- `flex-1` ต้องคู่กับ `min-h-0`/`min-w-0` เสมอ ไม่งั้นลูก `overflow-auto` ยืดแทนที่จะเลื่อน
- Tauri 2: ตรวจแพลตฟอร์มด้วย `window.__TAURI_INTERNALS__` ไม่ใช่ `window.__TAURI__` ·
  ตัว build ใช้ CSP จริง แต่ `tauri dev` ไม่ใช้ ⇒ ทดสอบรูป/fetch บนตัว release ด้วย

```ts
// vite.config.ts — เวอร์ชันบนจอ + version.json
import { readFileSync, writeFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), tailwindcss(), {
    name: 'emit-version-json',
    writeBundle(o) { writeFileSync(`${o.dir}/version.json`, JSON.stringify({ version: pkg.version, buildTime: new Date().toISOString() })); },
  }],
});
```

## 2 · UI kit

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **Tailwind 4 + shadcn/ui (Radix) + cmdk + lucide-react + sonner** | ค่าเริ่มต้น — คัดลอกคอมโพเนนต์เข้ามาเป็นของเรา แก้ได้ทุกบรรทัด |
| MUI / Ant Design | ทีมคุ้นอยู่แล้ว และยอมรับธีมของไลบรารี |

**คอมโพเนนต์กลางที่ต้องมีตั้งแต่วันแรก** (สร้างครั้งเดียว ทุกหน้าใช้ตัวเดียวกัน — อย่าเขียนซ้ำรายหน้า)
- `SearchableSelect` — dropdown ค้นหาได้ (Radix Popover + cmdk) · เปิดช่องค้นหาอัตโนมัติเมื่อตัวเลือกเกินเกณฑ์ ·
  CTA "เพิ่มใหม่" ใน cmdk ต้อง `forceMount` ไม่งั้นหายตอนค้นไม่เจอ
- `ThaiDatetimePicker` — ปฏิทิน พ.ศ. แสดงไทย เก็บเป็น ISO (react-day-picker + date-fns)
- `DataTable` + pagination ติดล่าง (sticky) · `StatCard` ที่กดแล้วเป็นตัวกรอง · `FilterDrawer` ขวา
- `PopupLayer` / z-index กลาง — Popover/Select ที่ portal ออกไปจะถูกโมดัลบังถ้าฝัง `z-50` ตายตัว
  (jsdom จับไม่ได้ ต้องดูบนจอจริง)

> ถ้ามีโปรเจกต์อ้างอิงที่ทำคอมโพเนนต์เหล่านี้ไว้แล้ว ({{REFERENCE_PROJECT}}) ให้**คัดลอกมา**แทนการเขียนใหม่

## 3 · กราฟ

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **Recharts** | กราฟทั่วไปในแดชบอร์ด — เป็น React component ตรงๆ |
| ApexCharts (`react-apexcharts`) | ต้องการ zoom/brush/annotation/heatmap สำเร็จรูป |
| ทั้งสองตัว | ได้ แต่**กำหนดในเอกสารว่าตัวไหนใช้กับอะไร** ไม่งั้นแต่ละหน้าเลือกเอง |

กฎ: กราฟที่จัดกลุ่มตามวัน/ชั่วโมงใน MongoDB ต้องส่ง `timezone` ทุกครั้ง (ดูหมวด 6)

## 4 · Editor

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **TipTap** | rich text ในฟอร์ม (หมายเหตุ · ประกาศ · เทมเพลตเอกสาร) |
| textarea + Markdown | ข้อความสั้น ไม่ต้องจัดรูปแบบ |

กฎ: เก็บเป็น HTML ต้อง sanitize ก่อนแสดง (DOMPurify) · หรือเก็บเป็น JSON ของ TipTap

## 5 · แผนที่ / GIS

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **mapcn** (shadcn-style, MapLibre) — https://github.com/AnmolSaini16/mapcn | ปักหมุด · เส้นทาง · พื้นที่ ในธีมเดียวกับ shadcn |
| ขอบเขตจังหวัด/อำเภอ/ตำบล — https://github.com/prasertcbs/thailand_gis | ต้องการ polygon ของไทย |

กฎ: ไฟล์ GeoJSON ใหญ่ ⇒ เสิร์ฟเป็นไฟล์สถิต/lazy-load ไม่ bundle เข้า JS หลัก

## 6 · Backend

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **Fastify + TypeScript + Zod + pino** | API ทั่วไป · เร็ว · schema ชัด |
| NestJS | ทีมใหญ่ ต้องการโครงบังคับแบบ DI |

**กฎที่ต้องลง CLAUDE.md**
- **ฟิลด์ใหม่ลง Zod และ Mongoose ในคอมมิตเดียวกัน** — Mongoose `strict` ตัดคีย์ที่ไม่รู้จักจาก
  `$set` เงียบๆ แต่ `modifiedCount` ยังเป็น 1 ⇒ รายงานว่าสำเร็จทั้งที่ไม่ได้เขียน ·
  ค่าหายได้ 4 จุด: จอไม่ส่ง → Zod ไม่รับ → route parse แล้วไม่หยิบไปเขียน → Mongoose ไม่ประกาศ
- `.strict()` = คีย์เกินแล้ว 400 ทั้งใบ · `z.object()` ธรรมดา = ตัดทิ้งเงียบ ⇒ เลือกให้ชัดต่อ schema
- `TZ={{TZ}}` ต้องตั้งทั้งใน Dockerfile และ compose — ไม่งั้น backend รันเป็น UTC แล้ววันที่เพี้ยน
- ลิสต์ทุกตัวจำกัด `limit` สูงสุด (เช่น 100) ⇒ ฝั่งจอที่ต้องการ "ทั้งหมด" ใช้ตัวช่วยโหลดทุกหน้าตัวเดียว
- หลายบริษัท/สาขา (multi-tenant): ทุกการเขียนประทับ `companyId`/`branchId`/`createdBy`/`updatedBy`
  จาก JWT · ทุกการอ่านกรองด้วยค่าเหล่านั้น · ห้าม `findById` เปล่าๆ · ห้ามเชื่อ id ใน body
- ทุกการกระทำเก็บประวัติ (audit log): ใคร · ทำอะไร · กับเอกสารไหน · ค่าก่อน/หลัง · เวลา —
  ทำเป็น hook/ปลั๊กอินกลางที่เดียว ไม่ใช่เรียกเองทุก route

## 7 · Database

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **MongoDB 7 + Mongoose** | เอกสารยืดหยุ่น · หลายบริษัท/สาขาในฐานเดียว |
| PostgreSQL + Drizzle/Prisma | ข้อมูลบัญชีที่ต้องการ constraint/transaction เข้ม และ join หนัก |

**กฎ**
- ตัวดำเนินการวันที่ใน aggregation (`$dateToString` `$year` `$hour` …) **คำนวณเป็น UTC** เสมอ
  ถ้าไม่ส่ง `timezone` — แต่ Node อ่าน `TZ` ⇒ ตัวเลขผิดเงียบๆ · ส่ง `timezone: '{{TZ_OFFSET}}'` ทุกจุด
- การตัดสต็อก/ยอดเงิน: `$inc` หรือ `findOneAndUpdate` แบบมีเงื่อนไข · **ห้ามอ่านแล้ว `$set` ค่าเต็ม**
- ต้องการ transaction ⇒ ต้องรันเป็น replica set (ดู `modules/docker/deploy.md`)

## 8 · คิวงาน / แคช

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **Redis 7 + BullMQ** | งานเบื้องหลัง (ส่งออกไฟล์ใหญ่ · แจ้งเตือน · ตั้งเวลา) + แคช |
| ไม่มี | ระบบเล็ก ไม่มีงานเบื้องหลัง — อย่าเพิ่มจนกว่าจะต้องใช้ |

กฎ: Redis ใช้ `noeviction` (BullMQ ต้องการ) และเปิด AOF · Redis ไม่ใช่แหล่งความจริง — ฐานข้อมูลหลักคือ

## 9 · ภาษา (i18n)

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ **i18n แบบ namespace ของเราเอง** (`t.<ns>.<key>`, typed object `th`/`en`) | 2 ภาษา ไทยเป็นหลัก — คีย์หายเป็น TypeScript error |
| react-i18next | หลายภาษา / ต้องโหลดคำแปลจากเซิร์ฟเวอร์ |

**กฎ**
- **ห้าม** `language === 'th' ? 'ก' : 'a'` ในจอ และห้าม hardcode ข้อความไทย → ใช้คีย์ i18n เสมอ
- ถ้า `t` ถูก type เป็น `any` tsc จะจับคีย์ผิดไม่ได้ ⇒ type ให้แน่น
- ข้อมูลที่มีสองภาษาในฐาน (`{ th, en }`) ใช้ตัวช่วยเลือกภาษาตัวเดียว · ห้ามส่ง object เข้า JSX ตรงๆ

## 10 · ส่งออกไฟล์ (PDF / Excel)

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ Excel: `xlsx` (SheetJS) ฝั่งจอ | ตารางที่โหลดมาแล้ว |
| ★ PDF: พิมพ์ผ่าน HTML template + `window.print()` / ฝั่งเซิร์ฟเวอร์ (Playwright/Chromium) | ใบเสร็จ · รายงาน · เอกสารที่มีฟอนต์ไทย |
| ส่งออกฝั่งเซิร์ฟเวอร์ผ่าน BullMQ | ข้อมูลเกินหลักหมื่นแถว |

กฎ: ไฟล์ส่งออกต้องเคารพตัวกรองบนจอ และขอบเขตบริษัท/สาขาเดียวกับตาราง · ฟอนต์ไทยต้องฝังใน PDF

## 11 · เทสต์

| ตัวเลือก | เลือกเมื่อ |
|---|---|
| ★ Vitest (หน่วย/คอมโพเนนต์) + Playwright (e2e ด้วยบัญชีทดสอบจริง) | ค่าเริ่มต้น |

กฎ: jsdom ไม่เห็น z-index/เลย์เอาต์ ⇒ เรื่องหน้าตาต้องดูบนจอจริง (Playwright screenshot)
