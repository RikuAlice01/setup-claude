# โมดูล repos — repo หลัก + repo ย่อย (git submodule)

ตั้งโครง repo หลักที่ชี้ repo ย่อยหลายตัว + สคริปต์ส่งงานทีละชั้น (cascade) + กฎที่กันงานหาย
มาจากโปรเจกต์จริงที่ใช้ repo หลัก + 7 repo ย่อย (บางตัวซ้อนกันสองชั้น)

## เลือกโครงแบบไหน — ถามผู้ใช้ก่อน

| แบบ | เหมาะกับ | โมดูลนี้ |
|---|---|---|
| **A · repo เดียว (monorepo)** | ทีมเดียว deploy พร้อมกันทุกส่วน | **ข้ามทั้งโมดูล** |
| **B · repo หลัก + repo ย่อย** | แต่ละแอปมี repo/สิทธิ์/CI ของตัวเอง · repo หลักตรึงชุดเวอร์ชันที่ไปด้วยกัน | ใช้ทั้งหมด |
| **C · แบบ B + repo ซ้อน** | แอปหนึ่งฝังอีกแอปไว้ข้างใน (เช่น desktop ฝัง frontend) | ใช้ทั้งหมด + กฎข้อ 4 ใน `repos.md` |

## คำถามที่ wizard ต้องถาม

1. แบบ A / B / C?
2. repo ย่อยมีอะไรบ้าง — ชื่อ · path · URL · push branch ไหน (`{{ROOT_BRANCH}}` หรือ `{{MAIN_BRANCH}}`)
3. ชื่อ branch ทำงาน / branch หลัก (ค่าตั้งต้น `dev` / `main`)
4. `main` ของ repo หลักขยับผ่าน Pull Request ใช่ไหม (ค่าตั้งต้น: ใช่ — สคริปต์ไม่แตะ main ของ repo หลัก)
5. CI checkout submodule ไหม · repo ย่อย private ไหม (ต้องใช้ token)

## ไฟล์ที่เขียน

| ต้นแบบ | ปลายทาง |
|---|---|
| `templates/tools/cascade.sh` | `tools/cascade.sh` — ส่งงาน ลูกก่อนแม่ (bash · Git Bash บน Windows ใช้ได้) |
| `templates/tools/cascade.bat` | `tools/cascade.bat` — ตัวห่อสำหรับ cmd · **ต้องเป็น CRLF** (ไฟล์ต้นแบบเป็น CRLF แล้ว — ห้ามแปลงตอนคัดลอก) |
| `templates/.gitmodules` | `.gitmodules` — บล็อกตัวอย่างหนึ่งบล็อก (ทางที่ง่ายกว่าคือ `git submodule add -b <branch> <url> <path>`) |
| `templates/{{DOCS_DIR}}/knowledge/repos.md` | กฎ 6 ข้อ + ตารางโครง repo |

เพิ่มแถว `cascade.sh` / `cascade.bat` ในทะเบียน `tools.md` (โมดูล knowledge มีแถวรอไว้แล้ว)

## ตัวแปร

| ตัวแปร | ค่าตั้งต้น | ใช้ที่ |
|---|---|---|
| `{{ROOT_BRANCH}}` | `dev` | cascade.sh · .gitmodules · repos.md (ถ้าไม่ถูกแทน สคริปต์ใช้ `dev`) |
| `{{MAIN_BRANCH}}` | `main` | เหมือนกัน (ถ้าไม่ถูกแทน ใช้ `main`) |
| `{{SUB_PATH}}` · `{{SUB_URL}}` | — | .gitmodules (หนึ่งบล็อกต่อ repo ย่อย) |
| `{{SUBREPO_ROWS}}` | — | repos.md — แถวตาราง `\| <ชื่อ> \| \`<path>\` \| \`<branch>\` \| <หมายเหตุ> \|` หนึ่งแถวต่อ repo ย่อย |
| `{{DOCS_DIR}}` | `docs` | path ของ repos.md |

⚠️ `repos.md` มี `${{ secrets.SUBMODULES_TOKEN }}` ของ GitHub Actions — ตัวแทนค่าต้องแทนเฉพาะ `{{UPPER_CASE}}` ที่ไม่มีช่องว่าง

## โปรเจกต์ที่มีอยู่แล้ว — รวม ไม่ทับ

- มี `.gitmodules` อยู่แล้ว ⇒ **ไม่เขียน** · ตรวจว่าทุกบล็อกมี `branch =` ถ้าขาด เสนอคำสั่ง
  `git config -f .gitmodules submodule.<name>.branch <branch>` ให้ผู้ใช้ยืนยัน
- มีสคริปต์ release/push ของตัวเองอยู่แล้ว ⇒ เขียน `tools/cascade.sh.proposed` แล้วเทียบกับของเดิมให้ผู้ใช้ดู
- ตรวจสภาพตอนนี้ก่อนเสนออะไร: `git submodule foreach --recursive 'git symbolic-ref -q --short HEAD || echo DETACHED'`
  — repo ย่อยที่ detached อยู่ต้องแก้ก่อน (กฎข้อ 1)
- ตรวจว่า `main` ของ repo ย่อยค้างไหม: `git -C <path> rev-list --count origin/main..origin/dev` (มากกว่า 0 = CI อาจ build ของเก่า)

## ตรวจว่าใช้ได้

1. `bash -n tools/cascade.sh` ไม่มี error
2. `file tools/cascade.bat` ต้องขึ้น `CRLF line terminators`
3. `DRY_RUN=1 tools/cascade.sh "test"` — พิมพ์ลำดับ repo ลูกก่อนแม่ และ branch ตรงกับ `.gitmodules`
4. ทำให้ repo ย่อยตัวหนึ่ง detached แล้วรัน ⇒ ต้องหยุดพร้อมบอกคำสั่งแก้ ก่อนแตะอะไร
