# repo หลัก + repo ย่อย (git submodule)

> **อ่านไฟล์นี้เมื่อ** จะ commit/push งานที่แตะ repo ย่อย · เพิ่ม repo ย่อยใหม่ ·
> CI build ได้ของเก่าทั้งที่ push แล้ว · commit หายหลัง push

---

## โครงของโปรเจกต์นี้

| repo | path | branch ที่ push | หมายเหตุ |
|---|---|---|---|
| repo หลัก | `.` | `{{ROOT_BRANCH}}` | `{{MAIN_BRANCH}}` ขยับผ่าน Pull Request เท่านั้น |
{{SUBREPO_ROWS}}

`branch =` ใน `.gitmodules` คือแหล่งความจริงของคอลัมน์ที่สาม — สคริปต์ cascade อ่านจากตรงนั้น

## ส่งงานด้วยคำสั่งเดียว

```bash
tools/cascade.sh "feat: ข้อความสั้น"        # Windows: tools\cascade.bat "feat: ..."
DRY_RUN=1 tools/cascade.sh "feat: ..."     # ดูก่อนว่าจะรันอะไร ไม่เขียนอะไรเลย
```

ลำดับที่สคริปต์ทำ (ลูกก่อนแม่ รวม submodule ซ้อน): ตรวจว่าไม่ detached และอยู่ branch ถูก →
fast-forward ตาม origin ถ้าไม่มีงานค้างของตัวเอง → commit ถ้ามีของแก้ → push →
repo ย่อย: ดัน `{{MAIN_BRANCH}}` ให้ตาม `{{ROOT_BRANCH}}` → repo แม่ commit pointer → push

## กฎ

### 1 · ห้าม `git checkout <sha>` ใน repo ย่อย

ทำแล้ว repo ย่อยค้างเป็น **detached HEAD** ⇒ commit ถัดไปไม่ได้อยู่บน branch ไหนเลย ⇒
`git push origin {{ROOT_BRANCH}}` **ไม่ push อะไรแต่ก็ไม่ error** ⇒ งานดูเหมือนหาย (กู้ได้จาก reflog เท่านั้น)

pointer ใน repo แม่บันทึก **SHA ที่ repo ย่อยชี้อยู่** — branch ไม่เกี่ยว ⇒ ให้ repo ย่อยอยู่บน
branch ของมันที่ commit ที่ถูก แล้ว `git add <path>` ที่ repo แม่ก็พอ

เจอ detached อยู่แล้ว ⇒ `git -C <path> checkout <branch>` แล้ว fast-forward **ก่อน** commit อะไรเพิ่ม

### 2 · `{{MAIN_BRANCH}}` ของ repo ย่อยต้องตาม `{{ROOT_BRANCH}}`

CI ที่ checkout submodule แบบ recursive ดึงได้แน่นอนแค่ SHA ที่ไปถึงได้จาก branch หลักของ repo ย่อย ·
ถ้า `{{MAIN_BRANCH}}` ค้าง ⇒ CI ได้ commit เก่าแบบเงียบๆ และ build ของเก่า (เวอร์ชันบนจอไม่ตรงกับชื่อไฟล์ที่ build)

⇒ ทุกรอบ: `git push origin {{ROOT_BRANCH}}:{{MAIN_BRANCH}}` ใน repo ย่อย (สคริปต์ทำให้) ·
ถ้าถูกปฏิเสธเพราะไม่ใช่ fast-forward = มีคนทำงานบน `{{MAIN_BRANCH}}` ตรงๆ — แก้ด้วยมือ **ห้าม force**

### 3 · repo หลัก push แค่ `{{ROOT_BRANCH}}`

`{{MAIN_BRANCH}}` ของ repo หลักขยับผ่าน Pull Request · `merge --ff-only` เองที่เครื่องจะถูกปฏิเสธ
แล้วทิ้ง `{{MAIN_BRANCH}}` ในเครื่องค้างผิดที่ ⇒ ถ้าเผลอทำ: `git checkout {{MAIN_BRANCH}} && git reset --hard origin/{{MAIN_BRANCH}} && git checkout {{ROOT_BRANCH}}`

### 4 · repo ที่ถูกฝังซ้อนอยู่ใน repo ย่อยอีกตัว ต้องดึงตามทุกครั้ง

ถ้า repo A ถูกใช้ทั้งที่ราก และซ้อนอยู่ใน repo B (`B/A`) ⇒ แก้ A เมื่อไร ต้องดึง `B/A` ตามด้วย
ไม่งั้น build ของ B ได้ A รุ่นเก่า · สคริปต์ fast-forward ให้เอง — ถ้า B อยู่ก่อน A ใน `.gitmodules`
สำเนาซ้อนจะช้าไปหนึ่งรอบ **รันสคริปต์ซ้ำอีกครั้ง** (รอบสองไม่เปลี่ยนอะไรนอกจาก pointer)

dependency ของ A เปลี่ยน ⇒ `npm install` ใน `B/A` ด้วย — สำเนาซ้อนมี `node_modules` ของตัวเอง

### 5 · CI ต้อง checkout submodule

```yaml
- uses: actions/checkout@v4
  with:
    submodules: recursive
    token: ${{ secrets.SUBMODULES_TOKEN }}   # repo ย่อยเป็น private ⇒ ต้องใช้ token ที่อ่านได้ทุก repo
```

### 6 · repo เอกสาร/บันทึก อยู่บน `{{MAIN_BRANCH}}` อย่างเดียว

repo ที่เก็บ devlog · TasksSummary · คลังความรู้ ไม่ต้องมี `{{ROOT_BRANCH}}` — ตั้ง `branch = {{MAIN_BRANCH}}` ใน `.gitmodules`
