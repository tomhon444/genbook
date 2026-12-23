# ยืนยันตัวตนผ่าน ronaldo-service

ขอบเขตที่ผู้ใช้อนุมัติ 18 พฤศจิกายน 2026: เพิ่ม HTTP API ใน Core identity ของ ronaldo-service และให้ genbook-no ใช้ตัวเชื่อม CENTRAL เดิม ไม่ใช้ login หรือฐานข้อมูลของ Repair ไม่เพิ่มสิทธิ์ออกเลขจากผลยืนยันตัวตน

## การเชื่อมต่อ

Browser → Next.js `/api/auth/login` → Ronaldo `/api/v1/identity/authenticate` → Core `IDENTITY_PROVIDER` → CENTRAL แบบอ่านอย่างเดียว

Next.js `/api/me` และทุก protected operation → ตรวจ session → Ronaldo `/api/v1/identity/status` → ตรวจบุคลากรและหน่วยงานที่ยัง active ทุกครั้ง

| API ของ Ronaldo | Body | ผลสำเร็จ |
| --- | --- | --- |
| POST `/api/v1/identity/authenticate` | `{ username, password }` | `{ provider, identity }` |
| POST `/api/v1/identity/status` | `{ staffId }` | `{ provider, identity }` |

`identity` มีเฉพาะ `staffId`, `displayName`, `departmentId`, `departmentName` โดยใช้ CENTRAL STAFF_ID/DEPT_ID ไม่เดาจากชื่อหรืออีเมล ผล 401 คือไม่ผ่านการยืนยัน, 429 จำกัดการลอง, 503/timeout คือบริการไม่พร้อม ไม่มี fallback ไปบัญชีจำลอง อนุญาต `provider=fake` เฉพาะ development/test

## ค่าตั้ง

ดู `.env.example` ของทั้งสองโปรเจกต์ กำหนด `AUTH_PROVIDER=central`, `AUTH_ORIGIN` เป็น origin ของเว็บ, `RONALDO_SERVICE_URL` เป็น origin ของ service, `RONALDO_IDENTITY_SECRET` ให้ตรงกับ `IDENTITY_API_SECRET` ของ service (ค่าสุ่มอย่างน้อย 32 ตัว) และ `AUTH_SESSION_DIRECTORY` เป็น absolute path ของพื้นที่ส่วนตัวที่เขียนได้ ห้ามส่ง secret ลง browser หรือใช้ `NEXT_PUBLIC_`

ใช้ HTTPS ทั้งสองฝั่งในการใช้งานจริง HTTP อนุญาตเฉพาะ loopback ใน development/test ของตัวเชื่อม genbook-no Service เลือก `IDENTITY_PROVIDER=central` และใช้ `.env.legacy`/`LEGACY_ENV_FILE` ตาม connector เดิม ไม่คัดลอก credential ของ CENTRAL เข้า genbook-no

รัน `npm.cmd run build` แล้ว `npm.cmd run start:genbookno` ใน ronaldo-service เพื่อเปิด Core identity และโมดูล genbookno โดยไม่เปิด Repair ตั้ง `GENBOOKNO_PORT` ตามต้องการ (ตัวอย่าง `.env.example` ของ genbook ใช้ 3010) และ `RONALDO_SERVICE_URL` ให้ตรง origin ของ service การรันเฉพาะ `identity-server.js` ไม่เปิด API หนังสือ

สำหรับพัฒนา genbook-no ให้ตั้ง `.env.local` แล้วใช้ `npm.cmd run dev` หรือ `npm.cmd run dev:ronaldo` ทั้งคู่เปิดเฉพาะ Next.js และเรียก service ที่เปิดไว้แล้ว ไม่ต่อฐานข้อมูลหรือรัน migration ใน genbook ข้อมูลหนังสือทั้งหมดผ่าน `lib/genbookno/client.ts` ไปยังฐาน `genbookno_db` ของ service ตาม T15 ต้องตั้ง `GENBOOKNO_API_SECRET` ให้ตรงกับ service เพิ่มจาก secret ของ identity

## เปิดเว็บในเครื่องและการทดสอบสังเคราะห์

1. เปิด service ที่ตั้งค่า Core identity และ genbookno ตามหัวข้อก่อนหน้า
2. ใน genbook-no: `npm.cmd run dev:ronaldo`
3. เปิด `http://127.0.0.1:3000/login` หรือ URL ตาม `GENBOOK_HOST`/`GENBOOK_PORT` ที่ตั้งไว้ใน `.env.local` runner ยอมรับ host เฉพาะ 127.0.0.1/localhost และตั้ง `AUTH_ORIGIN` ตาม host/port นั้น

ไม่มีคำสั่ง `dev:ronaldo:demo` ใน package scripts ปัจจุบัน การทดสอบ identity แบบสังเคราะห์ใช้ `test:auth:ronaldo` และ injected fixtures ในเทสต์ของ service แยกจากบัญชีจริง ผลเทสต์สังเคราะห์ไม่ใช่การตรวจรับบัญชีคณะจริง

## Session

genbook-no สร้าง token สุ่ม 256 บิต เก็บ cookie แบบ HttpOnly/SameSite=Lax และ Secure เมื่อ `AUTH_ORIGIN` เป็น HTTPS เก็บเฉพาะชื่อไฟล์ SHA-256 ของ token และ record STAFF_ID/expiry ในพื้นที่ส่วนตัว ไม่มี password หรือ token ดิบในไฟล์ อายุ absolute 30 นาทีเป็นค่าทางเทคนิคเดิมสำหรับการพัฒนา ยังต้องรับรองก่อนเปิดใช้จริง

session คงอยู่ข้ามการเริ่ม Next.js ใหม่ภายใน 30 นาที หมุนและลบ session เดิมเมื่อ login สำเร็จ logout เพิกถอนใน genbook-no ได้แม้ Ronaldo ล่ม; ถ้าลบไฟล์ไม่สำเร็จจะรายงาน 503 และไม่อ้างว่า logout สำเร็จ การย้ายหน่วยงานอัปเดตจากสถานะล่าสุด; บุคลากร/หน่วยงานที่ไม่ผ่านจะเพิกถอน session การตรวจ remote ล่มจะปฏิเสธ request แต่ไม่แปลงเป็นผู้ใช้อื่น

พื้นที่ session ต้องเป็น private local disk ของ deployment เดียว ห้ามเผยแพร่ผ่าน static server หรือติด Git หากรันหลายเครื่องต้องจัด shared session store/ทบทวนการเพิกถอนก่อน deploy มีการกวาด record หมดอายุขณะ login และขีดจำกัด 10,000 record เพื่อปฏิเสธเมื่อพื้นที่เต็ม ไม่ใช่การกำหนดนโยบายเก็บข้อมูลทางกฎหมาย

## ตรวจสอบ

`npm.cmd run test:auth:ronaldo`, `npm.cmd run lint`, `npm.cmd run typecheck` และ `npm.cmd run build`; Core HTTP tests ใน ronaldo-service ใช้ injected fixtures ไม่เชื่อม CENTRAL จริง T13 ยังต้องมีผลบัญชีคณะจริง/การจับคู่รหัส/สิทธิ์/การตรวจรับก่อน deploy

สคริปต์ smoke/browser-smoke รุ่น demo เดิมถูกลบตาม T15 แล้ว การตรวจผ่าน browser กับบัญชี CENTRAL ยังเป็นงานตรวจรับแยก ห้ามใช้ผล unit tests แทน

ผลตรวจ 18 พฤศจิกายน 2026: ตั้งค่า local ให้ Core ใช้ `IDENTITY_PROVIDER=central` แล้ว ตรวจ `/api/v1/identity/status` ของบุคลากรเป้าหมายที่ผู้ใช้ระบุได้ 200/provider central และยืนยันว่ารหัสบุคลากรตรงกับ login และยัง active โดยใช้ connector แบบอ่านอย่างเดียว หน้า login ของแอปตอบ 200 และเปิดให้กรอกบัญชีได้ ยังไม่ได้ทดสอบรหัสผ่านบัญชีบุคคลจริงหรือรับรองสิทธิ์ออกเลข ไม่เก็บ credential หรือข้อมูลบุคคลจากผลตรวจในเอกสารนี้ และยังไม่ถือว่า T13 ผ่านครบ

## รูปผู้ใช้ในแถบบน (19 พฤศจิกายน 2569)

รูปข้างชื่อผู้ใช้และปุ่มออกจากระบบใช้ `https://apis.eng.psu.ac.th/personnel/v1/photo/{user}.jpg` โดย `{user}` มาจาก `CENTRAL.STAFF_INFO.UNI_STAFF_ID` เท่านั้น ไม่ใช้ `STAFF_ID` หรือ username แทน

Core identity ของ ronaldo-service แนบ `uniStaffId` (จาก `STAFF_INFO.UNI_STAFF_ID` เฉพาะเมื่อมีค่า) ไปกับ identity ที่ตอบตอน login/status และ genbook เก็บไว้ใน session; client เรียก `GET /api/profile` หลังแสดงหน้า Route ตรวจ session แล้วคืน `{ uniStaffId: string | null }` จาก session โดยไม่เรียก service เพิ่ม การเรียกโดยไม่มี session คืน 401; ทุก response ใช้ `no-store`

รูปโหลดโดยตรงจาก URL ที่กำหนดโดย encode รหัสเป็น path segment และไม่ส่ง referrer หากไม่มีรหัส รูปเสีย หรือบริการไม่พร้อม จะแสดงอักษรแรกของชื่อเดิมโดยไม่ขัดขวางการใช้งานระบบ โหมด local สังเคราะห์ไม่เรียก CENTRAL

ตรวจด้วย `npm.cmd run test:auth:ronaldo` (validation ของ `uniStaffId` ใน identity) และเทสต์ Core identity ของ ronaldo-service




## ตรวจการเชื่อมต่อ login — 2 ธันวาคม 2569

- หน้าเว็บ `http://127.0.0.1:3000/login` ใช้ Core identity ของ ronaldo-service ที่ `http://127.0.0.1:3001` ตาม `.env.local` โดย secrets ของทั้งสองฝั่งตรงกัน
- สาเหตุที่ login ได้ 503 คือ service ไม่ได้เปิด และเมื่อเปิดใน sandbox การเชื่อมต่อ CENTRAL ถูกปฏิเสธด้วย `EACCES` เปิด standalone server เดิม (`node dist/modules/genbookno/server.js` ใน repo service) ด้วยสิทธิ์เครือข่ายที่อนุญาตแล้ว ไม่แก้โค้ดหรือค่าบัญชี CENTRAL
- ตรวจผ่านเว็บจริง: บัญชีสังเคราะห์ที่ไม่มีอยู่ได้ 401 โดยไม่ออก session cookie; Origin ที่ไม่ตรงได้ 403 แทนการยอมรับคำขอ
- `npm.cmd run test:auth:ronaldo`: 11 ผ่าน; lint และ typecheck ผ่าน เทสต์ Core identity ฝั่ง service: 15 ผ่าน
- ยังไม่ได้ตรวจ login สำเร็จด้วยบัญชีจริง จึงยังไม่รับรอง T13/production การตรวจ health ก่อนหน้านี้พบฐานข้อมูลหนังสือไม่พร้อมใช้งาน แยกจากผลตรวจ CENTRAL login นี้
- การเปิด service ครั้งนี้เป็นการรันในเครื่อง เมื่อปิด process ต้องเปิด service ตาม README อีกครั้ง

### แก้ workspace โหลดข้อมูลไม่ได้ (วันเดียวกัน)

- หลังเข้าสู่ระบบพบ `ระบบเลขหนังสือไม่พร้อมใช้งาน`: MySQL ของ local runtime เดิมที่พอร์ต 3306 ปิดอยู่ เปิด MySQL 8.0.30 ด้วย data directory เดิมและตรวจ UUID ตรงกับหลักฐานเดิม (`504ba763-e31c-11f1-9404-089798b0c67a`)
- พบต่อว่า `genbookno_db` ยังไม่มี `genbook_file`, `genbook_audit`, `genbook_number`, `genbook_request`; คำสั่งสรุปข้อมูลล้มเหลวด้วย `ER_NO_SUCH_TABLE` (1146)
- สำรองฐาน local ด้วย mysqldump สำเร็จที่ `ronaldo-service/.local/genbookno-before-support-20261202.sql` แล้ว apply migration เดิมเฉพาะ `20261125100000_genbook_file` และ `20261125120000_genbook_write_support` (เพิ่มตารางและเติม ledger จากเลขเดิม) ไม่รัน manager/usage migration
- จำนวนแถว `genbook` ก่อน/หลังเท่าเดิม; QA ตรวจตารางใหม่ทั้งสี่เป็น InnoDB และ ledger มี 170,807 รายการ
- Health ตอบ 200 (`api`, `db`, `central` เป็น `up`); ทดสอบ API จริงด้วย staff ID จาก active server session โดยไม่บันทึกข้อมูลบุคคล: `books/overview` และ `search` scope mine พร้อมกันตอบ 200 ภายในประมาณ 8.4 วินาที ซึ่งยังอยู่ใน timeout 10 วินาทีของ client ทั้งนี้การอ่านรอบแรกหลังเปิดฐานข้อมูลอาจช้ากว่ารอบที่ทดสอบ
- รอบนี้แก้ runtime/schema local ด้วย migration เดิม ไม่แก้ application source; ใช้ผล lint/typecheck/test ก่อนหน้า ไม่มีการออกเลขหรือแก้หนังสือเพื่อทดสอบ

### แก้ไขผลวินิจฉัย: เลือก MySQL instance ผิดชุด

**บันทึกหัวข้อ workspace ข้างต้นเป็นการแก้ผิด instance และไม่ใช่ฐานข้อมูลที่ใช้งานล่าสุด** ผู้ใช้แจ้งว่าบัญชีเดียวกันเป็นแอดมินเมื่อวาน จึงตรวจหลักฐาน rollout 30 พฤศจิกายนใน `ronaldo-service/docs/genbookno/manager-mutation-schema.md` พบว่า runtime ปัจจุบันต้องใช้ `C:/laragon/data/mysql-8` ตาม `C:/laragon/bin/mysql/mysql-8.0.30-winx64/my.ini` ไม่ใช่ `.local/t12-persistent/genbook-db` ที่เป็นข้อมูลเก่า

- ปิด instance เก่าที่เปิดผิดชุดด้วย SHUTDOWN หลังตรวจ UUID แล้ว เปิด Laragon MySQL ด้วย config เดิมที่พอร์ต 3306; datadir ที่ถูกต้องมี support tables และ permission migrations อยู่แล้ว จึงไม่รัน migration หรือแก้สิทธิ์ใด ๆ บนชุดนี้
- API ตรวจ active session เดิมตอบ `administrator: true, canAccess: true`; `books/overview` ตอบ 200 ประมาณ 0.9 วินาที สิทธิ์แอดมินไม่ได้หาย แต่คำตอบก่อนหน้าอ่านจากข้อมูลเก่าคนละชุด
- การเพิ่ม support tables และ ledger ที่บันทึกข้างต้นเกิดเฉพาะ instance เก่า ซึ่งหยุดไว้แล้ว ไม่ใช่การเปลี่ยนฐาน Laragon ปัจจุบัน สำรองก่อนเพิ่มยังเก็บไว้ที่ตำแหน่งเดิม ไม่ลบตารางหรือย้อนข้อมูลอัตโนมัติ
- การเริ่มระบบครั้งถัดไปต้องตรวจ `@@datadir` และ `@@server_uuid` ให้ตรง Laragon (UUID `cb812a43-dbe4-11f1-acec-089798b0c67a`) ไม่ยึดเพียงพอร์ต 3306 หรือคำแนะนำ runtime ในเอกสารเก่า

## เปิดระบบยืนยันตัวตนอีกครั้ง — 4 ธันวาคม 2569

- ตรวจซ้ำ: เว็บพอร์ต 3000 ตอบ 200 แต่ service พอร์ต 3001 ไม่ทำงาน (`ECONNREFUSED`) ทำให้ POST login ตอบ 503; secrets ที่ตั้งไว้ของเว็บและ service ตรงกัน ไม่ได้เปลี่ยนค่า
- เปิด standalone service เดิมแล้วพบ CENTRAL ถูก sandbox ปฏิเสธด้วย `EACCES` จึงหยุด process ที่เปิดทดสอบและเปิด service เดิมเป็น background แบบซ่อนหน้าต่างด้วยสิทธิ์เครือข่ายที่ผ่านการอนุมัติของเครื่องมือ ไม่แก้ Core identity หรือใช้ fake provider
- MySQL ปิดอยู่ จึงเปิด binary/config Laragon เดิม ตรวจด้วย SELECT ว่า `@@datadir=C:/laragon/data/mysql-8`, `@@server_uuid=cb812a43-dbe4-11f1-acec-089798b0c67a` และ `DATABASE()=genbookno_db` ตรงกับ runtime ที่รับรองไว้ ไม่ใช้ฐานซ้อมเก่า
- หลังเปิด: GET `/api/v1/health` ตอบ 200 พร้อม `api/db/central=up`; POST login ผ่านเว็บด้วยชื่อสังเคราะห์ที่ไม่มีบัญชีจริงตอบ 401 และไม่ออก cookie; Origin ที่ไม่ตรงตอบ 403 และไม่ออก cookie แทน 503 ก่อนแก้
- `npm.cmd run test:auth:ronaldo` ผ่าน 11/11 เป็นหลักฐาน regression ของ session/identity จากข้อมูลสังเคราะห์ ยังไม่ได้ทดสอบ login สำเร็จด้วยรหัสผ่านบัญชีจริง ไม่ถือว่า T13 ผ่านครบ
- รอบนี้แก้ runtime เท่านั้น ไม่มี migration แก้สิทธิ์หรือข้อมูลหนังสือ และไม่แก้ application source เมื่อหยุด service/MySQL หรือรีสตาร์ตเครื่อง ต้องเปิดตาม README อีกครั้ง

## เปิดระบบยืนยันตัวตนอีกครั้ง — 9 ธันวาคม 2569

- ก่อนแก้: เว็บพอร์ต 3000 และ service พอร์ต 3001 ไม่เปิดอยู่ เมื่อเปิด service ภายใต้ sandbox แล้ว POST login ตอบ 503 เพราะการเชื่อม CENTRAL ถูกปฏิเสธด้วย `EACCES`; MySQL ยังไม่เปิดด้วย
- เปิด Next.js ด้วย runner เดิม และเปิด standalone genbookno service แบบซ่อนหน้าต่างด้วยสิทธิ์เครือข่ายที่เครื่องมืออนุมัติ เปิด MySQL ด้วย config Laragon เดิม ตรวจ SELECT ได้ datadir `C:/laragon/data/mysql-8`, UUID `cb812a43-dbe4-11f1-acec-089798b0c67a` และฐาน `genbookno_db` ตรงกับ instance ล่าสุด
- หลังแก้: `/login` ตอบ 200, health ตอบ 200 พร้อม `api/db/central=up`; บัญชีสังเคราะห์ที่ไม่มีอยู่ตอบ 401, Origin อื่นตอบ 403 และ `/api/me` ที่ไม่มี session ตอบ 401 โดยไม่ออก cookie
- QA ตรวจเส้นทาง login/session/logout ไม่พบปัญหาระดับ critical/high ในขอบเขตที่ตรวจ; auth tests ผ่าน 11/11, lint และ typecheck ผ่าน ไม่รัน build รอบนี้เพราะแก้เฉพาะ runtime และบันทึกผล
- ไม่มีการเปลี่ยน application source, secrets, สิทธิ์ หรือ schema และไม่มีการทดสอบออกเลข ยังไม่ได้ทดสอบ login สำเร็จด้วยบัญชีจริง ผู้ใช้ต้องกรอกบัญชีผ่านหน้าเว็บเอง; ผลนี้ไม่ใช่การรับรอง T13/production เมื่อปิด process หรือรีสตาร์ตเครื่องต้องเปิด runtime ใหม่
