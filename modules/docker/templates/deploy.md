# การรันและส่งขึ้นเซิร์ฟเวอร์ — {{PROJECT_NAME}}

> เขียนโดย project-wizard · แก้ให้ตรงกับของจริงเมื่อวิธีส่งของเปลี่ยน

## โครง

หนึ่งบริการ = หนึ่งคอนเทนเนอร์ · ข้อมูลทุกอย่างอยู่ใน **named volume** (ลบคอนเทนเนอร์ได้ ข้อมูลไม่หาย)

| บริการ | หน้าที่ | volume |
|---|---|---|
| `mongodb` | ฐานข้อมูลหลัก (แหล่งความจริง) | `mongo_data` |
| `redis` | แคช + คิว BullMQ (AOF เปิด) | `redis_data` |
| `backend` | API (`/health` ต้องตอบ 200) | `media_data` (เขียน) |
| `media` | เสิร์ฟรูป/ไฟล์จาก `media_data` แบบอ่านอย่างเดียว | `media_data` (อ่าน) |
| `frontend` | nginx เสิร์ฟ SPA + proxy `/api` `/media` | — |
| `mongo-backup` | `mongodump` ทุกวัน (profile `backup`) | `mongo_backups` |

## เครื่องนักพัฒนา

```bash
cp .env.example .env          # แล้วเปลี่ยนรหัสผ่าน/secret
docker compose up -d --build
curl -s http://localhost:{{FRONTEND_PORT}}/version.json   # ต้องได้เวอร์ชันล่าสุด
```

## ส่งขึ้นเซิร์ฟเวอร์ (ลำดับนี้ทุกครั้ง)

1. เครื่อง build: `docker compose build && docker compose push` (ตั้ง `IMAGE_PREFIX` + `TAG` ใน `.env`)
2. ถ้า `docker-compose.yml` เปลี่ยน → คัดลอกไฟล์ใหม่ไปที่เซิร์ฟเวอร์ **ก่อน** ข้อ 3
3. เซิร์ฟเวอร์: `docker compose pull && docker compose up -d`
4. รันสคริปต์ประจำรอบ (ถ้ามี — ดู prod-maintenance)
5. ตรวจ: `curl -s https://{{PUBLIC_HOST}}/version.json` ได้เวอร์ชันที่เพิ่งส่ง

> **Claude ไม่ deploy เอง** — เตรียมคำสั่งให้ · การเขียน/รีสตาร์ตบนเซิร์ฟเวอร์ต้องได้รับอนุญาตทุกครั้ง
> และบันทึกคำสั่งที่รันลง devlog

## กับดักที่เจอจริง

| อาการ | สาเหตุ | ทางแก้ |
|---|---|---|
| footer ขึ้นเวอร์ชันใหม่ แต่โค้ดยังเก่า | layer cache ของ `COPY . . && npm run build` | `docker compose build --no-cache frontend` · ตรวจด้วย `docker compose exec frontend grep -rl '<ข้อความใหม่>' /usr/share/nginx/html/assets` |
| `redis` restart วน · log `Bad file format reading the append only file` | AOF เสียหลังปิดเครื่องไม่สะอาด | `docker run --rm -it -v {{PROJECT_SLUG}}_redis_data:/data redis:7-alpine sh -c "cd /data && redis-check-aof --fix appendonlydir/appendonly.aof.manifest"` แล้ว `up -d redis` (โหลด AOF ใหญ่ใช้เวลาเป็นนาที รอ healthy) |
| frontend restart วน · `host not found in upstream` | nginx proxy ไปบริการที่ยังไม่ขึ้น | `depends_on` ต้องมีทุก upstream (ใน template มีแล้ว) · `docker compose up -d` ทั้งชุด |
| Windows: พอร์ตที่เคยใช้ได้ จู่ๆ refuse / `socket forbidden` | WinNAT (Hyper-V) จองช่วงพอร์ต | `netsh interface ipv4 show excludedportrange protocol=tcp` · แก้ถาวร (Admin): `net stop winnat` → `netsh int ipv4 add excludedportrange protocol=tcp startport=<port> numberofports=<n> store=persistent` → `net start winnat` · หรือย้ายพอร์ตใน `.env` |
| วันที่/รายงานเพี้ยน 7 ชม. | คอนเทนเนอร์รัน UTC | `TZ` ตั้งทั้ง Dockerfile และ compose (มีแล้ว) · aggregation Mongo ส่ง `timezone` |
| `.bat` รันแล้วทุกบรรทัดพัง | ไฟล์เป็น LF | `.gitattributes`: `*.bat text eol=crlf` |
| เปิด `localhost:27017` แล้วได้ฐานของเซิร์ฟเวอร์ | VS Code Remote-SSH forward พอร์ตมาทับ | ปิด port forward ก่อนทดสอบในเครื่อง |

## ต้องการ transaction ของ MongoDB

transaction ใช้ได้เฉพาะ replica set · single-node replica set ที่เปิด auth ต้องมี keyFile:
เพิ่ม `--replSet rs0 --keyFile <file>` ใน `mongodb` + บริการ init ที่รัน `rs.initiate()` ครั้งเดียว +
`&replicaSet=rs0` ใน `MONGODB_URI` · ทำเมื่อมีโค้ดที่ใช้ transaction จริงเท่านั้น

## สำรอง/กู้คืน

```bash
docker compose --profile backup up -d mongo-backup                       # เริ่มสำรองรายวัน
docker compose run --rm --no-deps -v {{PROJECT_SLUG}}_mongo_backups:/backups mongodb sh -c \
  'mongorestore --host mongodb -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" \
   --authenticationDatabase admin --gzip --archive=/backups/<ไฟล์>.gz'    # กู้คืน (ทับข้อมูล — ถามก่อน)
```
