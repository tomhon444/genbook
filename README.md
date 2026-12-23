# ระบบออกเลขหนังสือราชการ

Next.js App Router + TypeScript + CoreUI สำหรับบุคลากรภายในคณะวิศวกรรมศาสตร์ มหาวิทยาลัยสงขลานครินทร์

## โครงสร้างระบบ

```text
Client (genbook) → API Service (ronaldo-service โมดูล genbookno) → genbookno_db
                → Core identity ของ ronaldo-service → CENTRAL (อ่านอย่างเดียว)
```

- genbook เป็น client: UI, Route Handlers และ API client ฝั่งเซิร์ฟเวอร์ ไม่ต่อฐานข้อมูลเอง
- ข้อมูลหนังสือ เลขหนังสือ ประวัติ การแก้ไขและ PDF เรียกผ่าน `lib/genbookno/client.ts` ไปยัง `/api/v1/genbookno/*`
- Login ใช้ Core identity (`/api/v1/identity/authenticate`, `/status`) ไม่เก็บ credential ของ CENTRAL ใน genbook
- `RONALDO_IDENTITY_SECRET` และ `GENBOOKNO_API_SECRET` อยู่ฝั่งเซิร์ฟเวอร์เท่านั้น ดู [ADR 0004](docs/adr/0004-client-api-database-layers.md) และ [T15](docs/tickets/15-genbookno-db-consolidation.md)

## รันในเครื่อง

ฐานข้อมูลที่ใช้ล่าสุดคือ Laragon MySQL 8.0.30 ที่ `127.0.0.1:3306` ใช้ config `C:/laragon/bin/mysql/mysql-8.0.30-winx64/my.ini` และ datadir `C:/laragon/data/mysql-8` (server UUID `cb812a43-dbe4-11f1-acec-089798b0c67a`) เปิด MySQL ชุดนี้ก่อน service ห้ามใช้ `.local/t12-persistent/genbook-db` แทน เพราะเป็นข้อมูลเก่าคนละ instance แม้จะใช้พอร์ตเดียวกัน ดู [ผลตรวจ runtime](docs/specs/ronaldo-auth.md)

1. ตั้งค่าและเปิด ronaldo-service ก่อน: `npm.cmd run build` แล้ว `npm.cmd run start:genbookno` ใน repo ของ service โดยใช้ config ของฐาน `genbookno_db` และ Core identity ตามคู่มือของ service
2. คัดลอก `.env.example` เป็น `.env.local` ตั้ง `RONALDO_SERVICE_URL` ให้ตรง origin ของ service และตั้ง secrets ให้ตรงกับ `IDENTITY_API_SECRET` / `GENBOOKNO_API_SECRET` ของ service ดู [รายละเอียดการเชื่อมต่อ](docs/specs/ronaldo-auth.md)
3. รันใน repo นี้:

```powershell
npm.cmd ci
npm.cmd run dev
```

เปิด **http://127.0.0.1:3000/login** ตามค่าเริ่มต้น `npm.cmd run dev:ronaldo` เป็นคำสั่งเดียวกับ `dev` และเปิดเฉพาะ Next.js ไม่เปิด service, ฐานข้อมูล หรือรัน migration ให้

หากพอร์ตชน ตั้ง `GENBOOK_HOST` (127.0.0.1 หรือ localhost) และ `GENBOOK_PORT` ใน `.env.local` แล้วเข้า URL ตาม host/port ที่ตั้งไว้ ตัว runner ตั้ง `AUTH_ORIGIN` ให้ตรง URL นั้น สำหรับ `dev:web` ซึ่งเปิด Next.js โดยตรง ต้องตั้ง `AUTH_ORIGIN` ให้ตรง origin เอง

## ตรวจสอบ

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:auth:ronaldo
npm.cmd run build
```

เทสต์ identity ใช้ข้อมูลสังเคราะห์ ไม่ใช่การตรวจรับบัญชี CENTRAL จริง ไม่มีคำสั่ง demo หรือชุด E2E เดิมใน package scripts ปัจจุบัน ตรวจงานค้างที่ [ภาพรวม tickets](docs/tickets/README.md) การเปิดใช้งานจริงยังรอ [T13](docs/tickets/13-faculty-identity-release-gate.md) และการตรวจรับข้อมูล/สิทธิ์ตามขอบเขตล่าสุด

## เอกสารตามงาน

เริ่มที่ [สารบัญเอกสาร](docs/README.md) แล้วอ่านเฉพาะงานที่เกี่ยวข้อง เอกสารการทดลองและผลตรวจรุ่นเก่ารวมอยู่ใน `docs/archive/`
