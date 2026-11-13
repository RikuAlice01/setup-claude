# โมดูล docker — แยกคอนเทนเนอร์ · volume เก็บภาพและข้อมูล · healthcheck · คู่มือส่งของ

## ตั้งอะไรให้

Compose ไฟล์เดียวใช้ทั้งเครื่องนักพัฒนา (`up --build`) และเซิร์ฟเวอร์ (`pull` + `up`):
`mongodb` · `redis` · `backend` · `media` (nginx เสิร์ฟ volume รูป) · `frontend` (nginx SPA + proxy) ·
`mongo-backup` (profile) · volume `mongo_data` `redis_data` `media_data` `mongo_backups` ·
ทุกบริการมี healthcheck และ `depends_on: service_healthy` · DB/Redis ผูกพอร์ตแค่ `127.0.0.1`

## ไฟล์ (template → ปลายทางในโปรเจกต์)

| template | ปลายทาง |
|---|---|
| `templates/docker-compose.yml` | `docker-compose.yml` |
| `templates/.env.example` | `.env.example` (+ เพิ่ม `.env` ใน `.gitignore`) |
| `templates/infra/media-nginx.conf` | `infra/media-nginx.conf` |
| `templates/backend/Dockerfile` | `{{BACKEND_DIR}}/Dockerfile` |
| `templates/frontend/Dockerfile` | `{{FRONTEND_DIR}}/Dockerfile` |
| `templates/frontend/nginx.conf` | `{{FRONTEND_DIR}}/nginx.conf` |
| `templates/deploy.md` | `{{KNOWLEDGE_DIR}}/deploy.md` |

## ตัวแปร

| ตัวแปร | ตัวอย่าง | หมายเหตุ |
|---|---|---|
| `{{PROJECT_NAME}}` | `Acme ERP` | |
| `{{PROJECT_SLUG}}` | `acme` | ชื่อ compose project → prefix ของ volume (`acme_mongo_data`) · a-z0-9- เท่านั้น |
| `{{DB_NAME}}` | `acme` | |
| `{{BACKEND_DIR}}` / `{{FRONTEND_DIR}}` | `backend` / `frontend` | ถ้าเป็น sub repo ใส่ path ของ submodule |
| `{{BACKEND_PORT}}` / `{{FRONTEND_PORT}}` | `3001` / `3000` | |
| `{{TZ}}` | `Asia/Bangkok` | |
| `{{IMAGE_PREFIX}}` | `ghcr.io/acme` | registry สำหรับ push/pull |
| `{{PUBLIC_HOST}}` | `app.example.com` | |
| `{{KNOWLEDGE_DIR}}` | `docs/knowledge` | |

## คำถามที่ wizard ต้องถาม

1. โฟลเดอร์ backend / frontend อยู่ไหน (หรือเป็น sub repo — ถามโมดูล repos ก่อน)
2. พอร์ต · เขตเวลา · ชื่อฐานข้อมูล
3. registry ที่จะ push image (ไม่มี → build บนเซิร์ฟเวอร์ ตัด `image:` ออก และใช้ `up --build`)
4. ต้องการ Redis/BullMQ ไหม (ไม่ใช้ → ลบบริการ `redis` + `REDIS_URL` + `depends_on`)
5. มีแอดมินแยก / worker แยกไหม → คัดลอกบล็อก `backend`/`frontend` แล้วเปลี่ยนชื่อ+พอร์ต
6. เปิดสำรองรายวันตั้งแต่แรกไหม

## โปรเจกต์ที่พัฒนาแล้ว

- มี `docker-compose.yml` อยู่แล้ว → **ห้ามทับ** · เขียน `docker-compose.yml.proposed` แล้วสรุปให้ผู้ใช้
  เฉพาะ**ส่วนต่างที่มีความหมาย**: บริการไม่มี healthcheck · ข้อมูลอยู่ใน bind mount/anonymous volume
  แทน named volume · DB เปิดพอร์ตสู่สาธารณะ · ไม่มี `TZ` · secret ฝังในไฟล์แทน `.env` ·
  frontend ไม่ `depends_on` upstream ที่ nginx proxy ไป
- **ห้ามเปลี่ยนชื่อ volume หรือ `name:` ของ compose** — volume ใหม่ = ฐานว่าง ข้อมูลเดิม "หาย"
  (จริงๆ ค้างอยู่ใน volume ชื่อเก่า) · ถ้าจำเป็นต้องย้าย ใช้ `external: true` + `name:` เดิม
- มี Dockerfile แล้ว → เทียบเฉพาะ `TZ` · user ไม่ใช่ root · HEALTHCHECK · multi-stage

## ตรวจว่าเสร็จ

```bash
grep -rn "{{" docker-compose.yml .env.example infra/ */Dockerfile */nginx.conf   # ต้องว่าง
cp .env.example .env && docker compose config -q                                 # ต้องไม่มี error
docker compose up -d --build && docker compose ps                                # ทุกตัว healthy
curl -s http://localhost:<FRONTEND_PORT>/version.json
```

ตัว template ผ่าน `docker compose config` แล้ว (Docker 29, ค่าตัวอย่างข้างบน)
