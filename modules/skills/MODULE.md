# modules/skills — สกิลที่แนะนำ + ตัวติดตั้ง

ตั้งชุดสกิลของ Claude Code ให้โปรเจกต์ และเขียน**ตารางสกิลพร้อมจุดที่ชนกับกฎ**ลง `CLAUDE.md`
(สกิลที่ไม่บอกว่าชนกับกฎตรงไหน จะสร้างไฟล์หรือพฤติกรรมของมันเองทับกฎของโปรเจกต์)

| ไฟล์ | หน้าที่ |
|---|---|
| `catalog.json` | **แหล่งเดียว** — ชื่อ · URL · ใช้ทำอะไร · ชนกับกฎตรงไหน · คำสั่งติดตั้งตาม README |
| `install.py` | ติดตั้งรายการที่เลือก · ถาม `y/N` ทีละตัวก่อนรันอะไรทั้งนั้น · `--dry-run` พิมพ์อย่างเดียว |
| `claude-md-skills.md` | บล็อกตารางสกิลสำหรับวางใน `CLAUDE.md` |

## แคตตาล็อก (ตรวจ URL + คำสั่งจาก README เมื่อ 14 พ.ย. 2569)

| สกิล | ที่มา | ใช้ตอนไหน | ติดตั้งแบบ |
|---|---|---|---|
| task-tracker | `setup-claude/skills/task-tracker` | แผนงาน + เว็บติดตามงาน/รีวิว UI | junction/symlink |
| project-wizard | `setup-claude/skills/project-wizard` | ตั้งโปรเจกต์ใหม่/รับโปรเจกต์เดิม | junction/symlink |
| ponytail | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | ทุกงานโค้ด — เขียนให้น้อยที่สุด | plugin |
| caveman | [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | ตอบสั้น | plugin |
| planning-with-files | [OthmanAdi/planning-with-files](https://github.com/OthmanAdi/planning-with-files) | งานยาวหลายขั้น | `npx skills add` (skill อย่างเดียว) |
| strategic-compact | [affaan-m/ECC](https://github.com/affaan-m/ECC/tree/main/skills/strategic-compact) | เตือน /compact ตอนจบเฟส | `npx skills add --skill` ¹ |
| skill-router | [hussi9/skill-router](https://github.com/hussi9/skill-router) | ไม่แน่ใจว่าควรใช้สกิลไหน | `git clone` |
| ui-ux-pro-max | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | ออกแบบหน้าจอ | plugin |
| stack-diagram | [caru-ini/stack-diagram](https://github.com/caru-ini/stack-diagram) | แผนภาพสแตกใน README | `npx skills add` |
| security-audit | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | ตรวจช่องโหว่ทั้งเรพอ | `npx skills add --skill` |
| open-code-review | [alibaba/open-code-review](https://github.com/alibaba/open-code-review) | รีวิว diff ระดับบรรทัด | npm CLI + plugin |

¹ README ของ ECC ไม่ได้พิมพ์คำสั่งนี้ตรงตัว — ประกอบจากธง `--skill` ของ skills CLI · ตรวจแล้วว่า
`npx skills add affaan-m/ECC --list` มี `strategic-compact` จริง (เรพอเดิม `everything-claude-code` ย้ายชื่อเป็น `ECC`)

จุดชนกับกฎของแต่ละตัว → ช่อง `conflict` ใน `catalog.json` (`python install.py --list` พิมพ์ให้ครบ)

## คำถามที่ wizard ต้องถาม

1. ติดตั้งสกิลไหนบ้าง — ค่าเริ่มต้นที่แนะนำ: `task-tracker` · `ponytail` · `caveman` · `strategic-compact`
   (ตัวอื่นเลือกตามงาน: หน้าจอเยอะ → `ui-ux-pro-max` · มีข้อมูลลูกค้า/เงิน → `security-audit`)
2. ระดับ: **ผู้ใช้** (`~/.claude`, ทุกโปรเจกต์ได้) หรือ **โปรเจกต์** (`<root>/.claude/skills`, ติดไปกับเรพอ)
3. มี `npx` / `claude` / `git` ใน PATH ไหม — ไม่มี ตัวติดตั้งจะข้ามและบอกว่าขาดอะไร
4. เครื่องมี `sh` ใน PATH ไหม (Windows) — ไม่มี ⇒ ห้ามลงปลั๊กอินที่มี hook แบบ exec-form `sh`

## ไฟล์ที่เขียน

- ลิงก์สกิลใน `~/.claude/skills/` หรือ `{{PROJECT_ROOT}}/.claude/skills/`
- บล็อกจาก `claude-md-skills.md` → เติมเข้า `CLAUDE.md` หัวข้อ "สกิล"

Placeholders: `{{PROJECT_ROOT}}` · `{{PLAN_FILE}}` (ค่าปกติ `PLAN.md`) · `{{DEVLOG_FILE}}` (ค่าปกติ `support/devlog.txt`)
· `{{USER_SKILLS}}` (ใช้ภายใน `install.py` เท่านั้น — แทนด้วย `~/.claude/skills`)

## โปรเจกต์ที่มีอยู่แล้ว

- `python install.py --list` ก่อน แล้วเทียบกับ `~/.claude/skills`, `.claude/skills`, `~/.claude/plugins/installed_plugins.json`
- ตัวที่ลงแล้ว — ตัวติดตั้งเห็นลิงก์เดิมแล้ว**ข้าม** ไม่ทับ · ปลั๊กอินที่ลงซ้ำ `claude plugin install` ไม่ทำลายอะไร
- `CLAUDE.md` มีตารางสกิลอยู่แล้ว ⇒ เติมเฉพาะแถวที่ขาด (เขียนเป็น `CLAUDE.md.proposed`) ไม่แทนทั้งตาราง

## ตรวจว่าเสร็จ

```bash
python modules/skills/install.py --dry-run <ชื่อ...>     # ดูคำสั่งก่อน
python modules/skills/install.py <ชื่อ...>               # y ทีละตัว
claude plugin list                                        # ปลั๊กอินขึ้น
ls ~/.claude/skills                                       # ลิงก์ขึ้น (Windows: dir แสดง <JUNCTION>)
```
เปิดเซสชันใหม่ แล้วดูว่าสกิลอยู่ในรายการ · ลบ junction บน Windows ด้วย `rmdir <ลิงก์>` (**ห้าม** `rm -rf` — อาจลบต้นฉบับ)
