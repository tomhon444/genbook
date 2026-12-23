# Local authentication and MySQL runtime history

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/local-sign-in.md](#local-sign-in)
- [docs/specs/local-stack.md](#local-stack)
- [docs/specs/local-mysql-port3306.md](#local-mysql-port3306)
- [docs/specs/local-mysql-port-relocation.md](#local-mysql-port-relocation)

<a id="local-sign-in"></a>

## local-sign-in.md

ต้นฉบับ: `docs/specs/local-sign-in.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-sign-in--t04--เข้าสู่ระบบรุ่น-local"></a>
### T04 — เข้าสู่ระบบรุ่น local

ตรวจเมื่อ 12 พฤศจิกายน 2026 (Asia/Bangkok) ตามขอบเขต T04 และกฎ T02 ที่ผู้ใช้ยืนยัน

<a id="local-sign-in--วิธีใช้งาน"></a>
#### วิธีใช้งาน

รัน `npm.cmd run dev:local` จาก `genbook-no` แล้วเปิด **http://127.0.0.1:3000/login** บัญชีอยู่ใน `.local/t04-account.json` เป็นข้อมูลสังเคราะห์ที่สร้างใหม่ทุกครั้ง ไม่ใช่บัญชีคณะจริง หยุดด้วย Ctrl+C การเริ่มบริการใหม่ทำให้ session เดิมทั้งหมดใช้ไม่ได้

กรอกบัญชี → ตรวจฝั่ง server → พื้นที่ส่วนตัวแสดงตัวตน/หน่วยงาน → ออกจากระบบ การเข้า `/workspace` และ `/api/me` ตรวจ session ฝั่ง server ทุกครั้ง ไม่รับ user/role/dept จาก browser เป็นสิทธิ์

<a id="local-sign-in--การแยก-identity"></a>
#### การแยก identity

- `lib/auth/server.ts` เป็น server-only adapter ปัจจุบันรองรับเฉพาะ `NODE_ENV=development`, `AUTH_PROVIDER=local`, URL ที่เป็น `http://127.0.0.1:<port>` และ secret สุ่มใน process environment
- ตัวจำลอง `tools/local-auth/provider.mjs` ทำงานเป็นบริการ loopback แยก ไม่มี import เข้า runtime ของ Next.js ใช้ secret ระหว่าง server กับ server และปฏิเสธ browser Origin
- `run.mjs` สร้างรหัสผ่าน/secret แบบสุ่ม เปิด Next.js บน 127.0.0.1 เท่านั้น ไม่พิมพ์รหัสผ่าน/cookie/secret ใน log บัญชีสังเคราะห์เขียนเฉพาะ `.local/` ที่ ignore ไว้
- production ยังไม่มี faculty adapter จึงปฏิเสธการสร้าง session; `next.config.ts` และ instrumentation ปฏิเสธ local config ไม่ fallback ไปบัญชีจำลอง
- ไม่แตะ sandbox PHP, MySQL หรือ central คณะ และไม่เพิ่ม SSO/สิทธิ์ผู้ดูแล/สิทธิ์ชุดเลขจาก login

<a id="local-sign-in--session-และความปลอดภัย"></a>
#### Session และความปลอดภัย

token สุ่ม 256 บิต ใช้เป็น opaque cookie; บริการเก็บเฉพาะ SHA-256 ของ token ในหน่วยความจำ พร้อมชื่อบัญชีและเวลา expiry ไม่ใส่ตัวตนหรือ role ใน cookie ตรวจสถานะบุคลากรภายในคณะและข้อมูลที่จำเป็นก่อนสร้าง/ใช้ session ส่งออกเพียงรหัสบุคลากร ชื่อ รหัสหน่วยงาน และชื่อหน่วยงาน

cookie เป็น HttpOnly, SameSite=Lax, Path=/ และไม่มี Domain; `Secure=false` ใช้เฉพาะ HTTP loopback ใน development โดย production ไม่สามารถสร้าง cookie นี้ได้ ข้อมูล session/API ใช้ no-store ไม่มี cache ของการตรวจสิทธิ์; หน้า Server Component อ่าน cookies หลัง Suspense ตาม cacheComponents

POST login/logout ต้องมี Origin และ Host เป็น literal 127.0.0.1 พร้อมพอร์ตตรงกัน ไม่เชื่อ forwarded headers Next.js แปลง hostname ภายในเป็น localhost จึงตรวจ port และ loopback Host/Origin โดยตรง การ login ซ้ำหมุน token และถอน token เดิม; logout ถอนบน server ก่อนล้าง cookie หาก provider ล่มไม่รายงานว่า logout สำเร็จ

เวลาอายุ session **30 นาทีแบบ absolute** เป็นค่าทางเทคนิคเฉพาะ local ไม่ใช่นโยบายที่เจ้าของรับรอง ไม่มี sliding renewal หน้าเปิดค้างเปลี่ยนกลับ login เมื่อหมดอายุ และโหลดใหม่เมื่อกลับจาก browser back cache ทุก protected request ยังตรวจ server แยกต่างหาก บริการจำกัด login รวม 30 ครั้งต่อนาทีและมี timeout ฝั่ง adapter 3 วินาที

ข้อจำกัด: ตัวจำลองเป็น process เดียว บัญชีเป็น snapshot ตอนเริ่ม ไม่มี interface แก้สถานะ/grant ระหว่างรัน ต้อง restart เพื่อเปลี่ยนข้อมูลซึ่งถอนทุก session ใช้สำหรับ local เท่านั้น การตรวจสถานะสด การพ้นสภาพ ย้ายหน่วยงาน durable revocation store, HTTPS/cookie จริง, TTL จริง และ outage contract ต้องตรวจใน T13 ก่อนเปิดใช้ การทดสอบนี้ไม่พิสูจน์ faculty integration หรือสิทธิ์หนังสือ P01–P18 ทั้งหมด

<a id="local-sign-in--หลักฐานตรวจรับ"></a>
#### หลักฐานตรวจรับ

| Check | ผล |
|---|---|
| `npm.cmd run test:auth` | ผ่าน 9 กลุ่ม: narrow identity, ปฏิเสธ credentials/eligibility, logout replay, rotation, absolute expiry, secret/Origin/method, malformed/forged input, rate limit, production guard |
| `npm.cmd run test:e2e` | ผ่าน 6 กลุ่ม: anonymous/spoofed identity web+HTTP, credentials/eligibility/Origin, rotation/logout replay, expiry web+HTTP, mobile/keyboard/loading/error/focus/login/logout, provider outage |
| `npm.cmd run test:production-auth` หลัง build | ผ่าน 3 กลุ่ม: build traces ไม่รวมตัวจำลอง/fixtures, startup ปฏิเสธ local config, production ปฏิเสธ synthetic credentials และ identity ปลอมทั้ง web/HTTP |
| `npm.cmd run typecheck` / `npm.cmd run build` | ผ่าน |
| `npm.cmd run lint` | ผ่าน exit 0; มี warnings เดิมใน `.agents/skills` 96 รายการ ไม่มี errors; scoped lint ของ app/lib/tests/tools/local-auth/config ไม่มี warnings |

ภาพตรวจหน้าจอ desktop login, mobile login และ mobile workspace อยู่ `.local/t04-*.png` ไม่รวมใน Git ทดสอบด้วยข้อมูลสังเคราะห์เท่านั้น ไม่มี migration หรือ deployment

QA อิสระตรวจ backend/frontend และรันทดสอบ provider ซ้ำ 9/9 ไม่พบประเด็น Critical/High/Medium ที่ต้องแก้ในขอบเขต local รุ่นนี้ การเชื่อมบัญชีจริงยังรอ T13

dependency เพิ่ม CoreUI React 5.13.1, CoreUI CSS 5.9.1, server-only 0.0.1 และ Playwright 1.65.0 ไม่เปลี่ยนรุ่นเดิมของ Next/React `npm install` รายงาน moderate advisories 7 รายการ ต้องประเมินแยกก่อนเปิดจริง ไม่รัน audit fix เพื่ออัปเกรดโดยอัตโนมัติ


<a id="local-stack"></a>

## local-stack.md

ต้นฉบับ: `docs/specs/local-stack.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-stack--เปิดเว็บและบริการบัญชีด้วยคำสั่งเดียว"></a>
### เปิดเว็บและบริการบัญชีด้วยคำสั่งเดียว

ใช้ `npm.cmd run dev` สำหรับเครื่องพัฒนา การใช้ `npm.cmd start` เป็นโหมด production ซึ่งไม่รับค่า HTTP loopback สำหรับการยืนยันตัวตนแบบนี้ หากฐานในเครื่องตั้ง host เป็น `localhost` ตัวเปิดระบบจะใช้ `127.0.0.1` ให้ตรงกับ MySQL ที่เปิดรับ IPv4 โดยไม่เปลี่ยนบัญชีหรือฐานข้อมูล

สำหรับพัฒนาในเครื่อง ใช้บัญชีบุคลากรจริงผ่าน CENTRAL และเชื่อมฐานหนังสือที่กำหนดใน `.env` ของ ronaldo-service:

```powershell
cd C:\Users\dench\Desktop\work1\my-app
npm.cmd run dev
```

คำสั่งนี้ตรวจ source/build ของ `../ronaldo-service`, ตรวจ secret ระหว่างไฟล์ private ของสองโปรเจกต์ เปิด MySQL เดิมด้วยตัวตรวจ receipt/instance เดิม เปิดบริการ Genbookno บน 3001 แล้วรอให้ฐานหนังสือและ CENTRAL พร้อมก่อนเปิด Next.js บน 3000 เปิด http://127.0.0.1:3000/login และใช้บัญชีจริง ไม่ใช้ `demo.staff`

เปิด Terminal ค้างไว้ระหว่างใช้งาน กด Ctrl+C เพื่อหยุดเว็บและบริการที่คำสั่งนี้เปิดก่อนปิด MySQL อย่างเรียบร้อย หากใช้บริการที่เปิดอยู่แล้ว ตัวเปิดระบบจะไม่ปิดบริการนั้น หากบริการที่เปิดเองหยุด ตัวเปิดระบบจะหยุดเว็บและแจ้งให้รันใหม่ หาก CENTRAL ขาดการเชื่อมต่อระหว่างใช้งาน Terminal จะแจ้งสถานะและแจ้งอีกครั้งเมื่อเชื่อมกลับได้

`npm.cmd run dev:stack` เป็นชื่ออีกแบบของคำสั่งเดียวกัน ไม่ต้องรันคำสั่งใน `ronaldo-service` เพิ่ม หากต้องการเปิดเฉพาะ Next.js ใช้ `npm.cmd run dev:web` และดูแลบริการอื่นเอง

<a id="local-stack--เตรียมเครื่องครั้งแรก"></a>
#### เตรียมเครื่องครั้งแรก

รองรับ `GENBOOKNO_DATABASE_URL` แบบ URL เต็ม หรือ host แยกกับ `GENBOOKNO_DATABASE_PORT`, `GENBOOKNO_DATABASE_USERNAME`, `GENBOOKNO_DATABASE_PASSWORD` และ `GENBOOKNO_DATABASE_DATABASE` (หรือ `GENBOOKNO_DATABASE_NAME`) โดยชื่อฐานต้องเป็น `genbookno_db` เมื่อกำหนด host ระยะไกล ตัวเปิดระบบจะไม่เปิด MySQL สำเนาในเครื่อง การเริ่มระบบตรวจด้วย health query เท่านั้น ไม่รัน migration หรือ seed ส่วนการยืนยันตัวตนยังใช้ CENTRAL ผ่าน `LEGACY_ENV_FILE` ตามเดิม

- ใช้ Node/dependencies ตาม lockfile ของแต่ละโปรเจกต์
- `ronaldo-service` ต้องอยู่บน revision ที่มี `src/modules/genbookno/server.ts` และ Core identity HTTP API ณ 24 พฤศจิกายน 2026 โค้ดนี้อยู่ใน `master` แต่ไม่มีใน `dev-genbook` ตรวจงานค้างก่อนสลับสาขา ตัวเปิดระบบจะไม่สลับ Git หรือแก้ Core ให้เอง
- Build service จาก source ที่ตรงกัน คำสั่งปกติคือ `npm.cmd run build` ใน service; หาก prebuild ขอ `REPAIR_DATABASE_URL` ต้องใช้ค่าพัฒนาเดิมของ service อย่าสร้าง credential หรือเชื่อมฐาน Repair เพิ่มเพื่อเปิดเว็บหนังสือ หาก generated client เดิมพร้อมอยู่แล้ว ใช้ `node node_modules/@nestjs/cli/bin/nest.js build` เพื่อ compile โดยตรงได้
- `.env.local` ของเว็บ: `BOOK_DATA_PROVIDER=ronaldo`, `RONALDO_SERVICE_URL=http://127.0.0.1:3001`, secret สองชุดตรงกับ `.env` ของ service
- `.env` ของ service: `PORT=3001`, `IDENTITY_PROVIDER=central`, `GENBOOKNO_DATABASE_URL` ชี้ฐานเดิม `127.0.0.1:3306/genbookno_db` และค่า CENTRAL เดิมใน `.env.legacy`
- เชื่อมเครือข่ายคณะหรือ VPN ที่เข้าถึง CENTRAL ได้ การเปิดบริการอัตโนมัติไม่สามารถทดแทนเครือข่าย CENTRAL ได้ ไม่มีการ fallback ไปบัญชีจำลอง

หากเว็บเดิมใช้พอร์ต 3000 อยู่ ให้กด Ctrl+C ใน Terminal เดิมก่อนเริ่มคำสั่งใหม่ ไม่ควรเปิด `dev:ronaldo` และ `dev:stack` พร้อมกัน ตัวเปิดระบบไม่ยึดหรือหยุด MySQL/เว็บอื่น และไม่ลบ runtime.lock อัตโนมัติ ดูข้อกำหนดของฐานเดิมใน [local-mysql-port3306.md](#local-mysql-port3306)

โหมดนี้เป็นเครื่องมือพัฒนา ยังต้องเปิดคำสั่งหลังเปิดเครื่อง หากต้องการระบบใช้งานจริงตลอดเวลาต้องจัดโฮสต์ที่เข้าถึง CENTRAL และตัวดูแลบริการแยกต่างหาก


<a id="local-mysql-port3306"></a>

## local-mysql-port3306.md

ต้นฉบับ: `docs/specs/local-mysql-port3306.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-mysql-port3306--local-mysql-port-3306"></a>
### Local MySQL: port 3306

> **24 November 2026 — single local database.** genbook now uses only `genbook_db` on 127.0.0.1:3306. `genbookno_db`, `t05_synthetic`, Ronaldo's Genbookno module and `BOOK_DATA_PROVIDER=ronaldo` were removed; sign-in goes through ronaldo-service Core identity against CENTRAL `STAFF_INFO`. The sections below are historical records.

19 November 2026 (Asia/Bangkok): the owner changed the requested local endpoint from 3336 to **127.0.0.1:3306**. The target port was confirmed unused before cutover. This relocates the existing MySQL **8.0.30** instance and its existing data directory `.local/t12-persistent/genbook-db/data/`; it does not import into, upgrade, or alter Laragon's separate MySQL 5.6 data directory/configuration.

| Database | Tables | Exact rows |
| --- | ---: | ---: |
| `genbook_db` | 21 | 726,492 |

<a id="local-mysql-port3306--current-operation"></a>
#### Current operation

Run `npm.cmd run dev:ronaldo` in this project. It requires `ISSUANCE_DATABASE_URL` in `.env.local` to point at `127.0.0.1:3306/genbook_db` and refuses any other target. Run ronaldo-service (full service or `node dist/core/identity/identity-server.js`) for CENTRAL sign-in; it has no book-database connection.

The runtime metadata and private `genbook-local8.json` receipt record port 3306. No passwords/users/grants were changed. The app reads and writes `genbook_db` directly (the former read-only `BOOK_DATA_PROVIDER=ronaldo` mode was removed). Files outside MySQL under `.local/private-pdf` remain at the same path.

The persistent launcher allows 3306 only for reopening the exact `genbook-db` runtime with `createIfMissing: false`. It still requires its private ready metadata, correct data directory, port and instance UUID, and refuses an occupied port. Other runtimes and all new-instance creation on 3306 are refused. Generic test/legacy runtimes keep their previous port rules; they cannot silently attach to this instance. The managed migration capability additionally verifies `genbook_db` and its instance marker.

Only one MySQL server may listen on 3306. Keep Laragon's separate MySQL service stopped while this managed instance is running. A collision is refused; the runner never stops or adopts Laragon automatically. Use `127.0.0.1`, port `3306`, and the existing private MySQL 8 account credentials in HeidiSQL. Credentials are not the unrelated Laragon default account.

<a id="local-mysql-port3306--backup-and-verification"></a>
#### Backup and verification

Before cutover, shut down MySQL cleanly and confirm its processes and ports stopped. A new offline physical backup was made at `.local/port3306-backup-20261119/`; all 276 runtime files (768,560,903 bytes) passed SHA-256 copy verification. It also contains the original private environment/receipt files and external PDFs when present. Keep this backup private. The earlier 3338-to-3336 backup is retained separately.

`.local/port3306-before.json` and `.local/port3306-after.json` match for all 62 tables: exact counts, extended table checksums, schema hashes, server UUID, users/grants fingerprints, routines, triggers and events. All 91 PDF BLOBs (7,818,787 bytes) passed length/SHA-256 checks and link status totals matched. Counters, audits, unique/FK constraints and migration gates are included in these comparisons.

Validation: lint/typecheck passed; target/native/runner regression tests 10 passed; retained database integration tests 3 passed. Service health returned API/database/CENTRAL up, and `/login` returned 200.

<a id="local-mysql-port3306--rollback"></a>
#### Rollback

Stop the web app; cleanly shut down MySQL and confirm 3306/mysqld are stopped. Restore the previous runtime `connection.json` and receipt from the 3306 backup, then revert only the active endpoint/guard changes to 3336 and restart the same data directory. Do not restore the older data files over later writes; configuration-only rollback preserves them. Restoring a physical backup requires reconciling any later writes first. Retire runtime locks only after their owning process is confirmed stopped.

Historical import receipts retain the ports recorded when imports happened. CENTRAL, production data and other Ronaldo modules are outside this move.


<a id="local-mysql-port-relocation"></a>

## local-mysql-port-relocation.md

ต้นฉบับ: `docs/specs/local-mysql-port-relocation.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-mysql-port-relocation--local-mysql-port-3336"></a>
### Local MySQL: port 3336

Superseded later on 19 November 2026: the owner requested **127.0.0.1:3306**. See [the current endpoint and rollback notes](#local-mysql-port3306). The report below records the earlier 3338-to-3336 move.

> **24 November 2026 — single local database.** genbook now uses only `genbook_db` on 127.0.0.1:3306. `genbookno_db`, `t05_synthetic`, Ronaldo's Genbookno module and `BOOK_DATA_PROVIDER=ronaldo` were removed; sign-in goes through ronaldo-service Core identity against CENTRAL `STAFF_INFO`. The sections below are historical records.

19 พฤศจิกายน 2026 (Asia/Bangkok): ย้าย endpoint ของ MySQL 8.0.30 ตัว local จาก `127.0.0.1:3338` เป็น `127.0.0.1:3336` ตามคำขอเจ้าของ ใช้ data directory เดิม `.local/t12-persistent/genbook-db/data/` และคง server UUID เดิม ไม่มีการสร้างข้อมูลใหม่หรือรวมข้อมูลกับฐานอื่น

| Database | Tables | Exact rows | Purpose |
| --- | ---: | ---: | --- |
| `genbook_db` | 21 | 726,492 | Preservation/staging, PDF LONGBLOB, numbering/audit structures |
| `genbookno_db` | 22 | 429,780 | Native legacy clone read by Ronaldo Genbookno |
| `t05_synthetic` | 19 | 2 | Existing bootstrap marker and synthetic structures |

<a id="local-mysql-port-relocation--runtime-and-configuration"></a>
#### Runtime and configuration

- Start the retained MySQL runtime and Next.js with `npm.cmd run dev:ronaldo` from this project. Current `BOOK_DATA_PROVIDER=ronaldo` keeps book access read-only.
- Start Ronaldo's existing standalone entry `node dist/modules/genbookno/server.js` from `ronaldo-service`. Its private `.env` has `GENBOOKNO_DATABASE_URL` pointing at `127.0.0.1:3336/genbookno_db`. The service needs network access to CENTRAL as before.
- Runtime `connection.json`, `.local/genbook-local8.json` and `.local/genbookno-service.json` now record port 3336. These private files contain credentials and must stay outside Git.
- Local guards in `managed-local.mjs`, `local-target.mjs` and `import-native.mjs` require port 3336 plus the same instance identity. Port alone never authorizes writes.
- Use `127.0.0.1` in connection URLs (the local host), matching the existing bind address and accounts. It avoids an IPv6 `localhost` resolution mismatch.
- The old, stopped `.local/t12-persistent/legacy-78629b14` archive also records port 3336. Its files remain untouched. Do not start that historical runtime alongside the current application; the port-occupied check refuses a second server.
- Generic `migration:local` commands for the old archive and `dev:ronaldo` are mutually exclusive on port 3336. Use the managed `migration:local:files` workflow for `genbook_db` after stopping the app, with the required verified snapshot/archive; do not repoint the older archive at this instance.
- Historical import receipts mentioning port 3338 remain historical evidence. Future imports use 3336.
- CENTRAL, Repair and production databases were not migrated. PDF files in `.local/private-pdf` remain at their existing path.

<a id="local-mysql-port-relocation--backup-and-reconciliation"></a>
#### Backup and reconciliation

Stopped the app/service, requested MySQL `SHUTDOWN`, and confirmed both ports and all mysqld processes were stopped before the physical backup. `.local/port3336-backup-20261119/` contains the complete runtime, original private configurations/receipts and the external PDF folder if present. SHA-256 comparison verified all 275 runtime files (768,559,395 bytes). This backup contains private data and credentials; do not publish it.

Before/after reports `.local/port3336-before.json` and `.local/port3336-after.json` match for all 62 tables: exact row counts, `CHECKSUM TABLE ... EXTENDED`, schema hashes, server UUID, user authentication fingerprints, grants, routines, triggers and events. Numbering counters, audit rows, migration gates and constraints are included in these comparisons.

All 91 unique PDF blobs (7,818,787 bytes) passed length and SHA-256 validation; attachment link status totals matched. The move retains the same MySQL system tables/users/grants and the same database files. No SQL data transformations or restored table overwrites were needed.

Validation after cutover: `lint` and `typecheck` passed; destination/native import tests 8 passed; persistent local database integration tests 3 passed; Ronaldo auth/book/runner tests 12 passed; issuance rules/backdated tests 12 passed. Live service health reported API/database/CENTRAL up. A service-authenticated overview read for an existing active session returned 200/readOnly; its service account connected to `genbookno_db` on 3336 and a no-op UPDATE was rejected with `ER_TABLEACCESS_DENIED_ERROR`. Independent QA found no remaining blockers. No Ronaldo source/Core changes or schema migrations were required; only the module's private connection URL changed.

<a id="local-mysql-port-relocation--rollback"></a>
#### Rollback

Stop the web and Genbookno service, cleanly shut down the relocated MySQL runtime, and confirm port 3336/mysqld are stopped. Restore only the original connection metadata, two receipts and service configuration from the private backup, and revert the scoped runtime port/guard changes to 3338. Then start the same data directory on 3338 and verify the service URL and health.

Preserve the current data directory for a configuration-only rollback. Restoring the older physical data backup would lose later writes; reconcile those first if an actual data restore is needed. Never remove a runtime lock while its process is still running. The offline backup contains the complete instance for recovery; it is not a second runtime to start concurrently.


<a id="legacy-sandbox-readme"></a>

## Legacy synthetic sandbox README (Git evidence)

ต้นฉบับ `tools/legacy-sandbox/README.md` ถูก staged delete ก่อนเริ่มงานนี้ กู้เฉพาะข้อความจาก Git HEAD `4bfd330f91023fcb179eea01aa216a2136dd13e2` เป็นหลักฐาน เครื่องมือถูกถอดแล้ว คำสั่งด้านล่างใช้กับรุ่นเดิมเท่านั้น ไม่คืน source code หรือยกเลิก staged deletion

### Local synthetic login sandbox

ใช้โค้ด login/query/session เดิมกับบัญชีสังเคราะห์ เพื่อทดสอบ compatibility ของ `STAFF_ID`, `DEPT_ID` และ role โดยไม่ติดต่อฐานบัญชีคณะ เครื่องมือนี้ไม่ใช่ระบบล็อกอิน production และไม่พิสูจน์ faculty integration

#### เปิดใช้

เตรียม Laragon/MySQL ในเครื่องที่ port 3306 และ runtime ที่ติดตั้งอยู่แล้ว:

- PHP 5.3.29 CGI สำหรับโค้ดเดิม
- PHP 8.1 CLI สำหรับเตรียม fixture/ตรวจ DB
- Node.js สำหรับ HTTP wrapper และ tests

รันครั้งแรกจาก root โปรเจกต์:

```powershell
node tools/legacy-sandbox/start.mjs
```

เปิด **http://127.0.0.1:18082/** ใช้ username `t02_owner` กับรหัสที่สร้างใน `.local/legacy-sandbox/test-accounts.txt` ไม่ใช้บัญชีคณะจริง Browser ต้องใช้ URL นี้ตรง ๆ เพราะ Host/Origin อื่นถูกปฏิเสธ CSS/JS/ภาพ/font โหลดจากโฟลเดอร์ static เดิมแบบอ่านอย่างเดียว โดยตรวจชนิดไฟล์และ real path ไม่เปิด PHP/config/upload ผ่านเส้นทาง static

มี compatibility alias เฉพาะ `css/table-images/` → `images/table-images/` และ `js/jquery-1.7.1.js` → `js/jquery-1.7.1.min.js` เพราะชื่อที่ template/CSS เดิมอ้างไม่ตรงกับไฟล์ที่มีอยู่ ไม่แก้ไฟล์ต้นฉบับ หลัง restart ต้องล็อกอินใหม่เพราะ sandbox หมุน session key

มีบัญชี `t02_other`, `t02_manager` และบัญชีที่ตั้งใจให้เข้าไม่ได้ `t02_inactive`, `t02_no_start`, `t02_no_prefix` รหัสทุกบัญชีสุ่มใหม่และเก็บเฉพาะ `.local` ที่ Git ignore ไม่อยู่ใน source/issue tracker

หยุดหรือเปิดใหม่โดยไม่ seed ซ้ำ:

```powershell
node tools/legacy-sandbox/start.mjs --stop
node tools/legacy-sandbox/start.mjs --resume
```

`--resume` ตรวจ fixture/read-only grants ก่อนเปิดเว็บ หมุน encryption key ของ sandbox เพื่อไม่ใช้ session ก่อน restart ส่วน start ปกติปฏิเสธ directory/schema/user ที่มีอยู่ ไม่เขียนทับหรือ reset ข้อมูลเดิม หากการเตรียมครั้งแรกไม่ครบให้ตรวจผลก่อนแก้ ห้ามลบฐานข้อมูลอัตโนมัติ

#### การแยกข้อมูล

- สร้างเฉพาะฐานใหม่ `t02_central`, `t02_genbook` และ user ใหม่ `t02_fixture` บน MySQL ในเครื่อง ไม่คัดลอกข้อมูลจาก `GenBookno_DB` หรือ `CENTRAL`
- bootstrap ใช้ credential ของ group `genbook` ใน config เดิมเฉพาะในหน่วยความจำและตรวจ loopback ก่อนเชื่อม ไม่ใช้ group `central` ของเดิม ไม่บันทึกค่า credential เดิม
- เว็บสำเนาใช้ config สร้างใหม่สอง group ที่ชี้ `127.0.0.1:3306` เท่านั้น โดย user มี `SELECT` เฉพาะฐานทดสอบ ไม่มีสิทธิ์เขียน แม้เรียก model mutation ก็เขียนไม่ได้
- เก็บสำเนา application และ config ที่สร้างใหม่ใต้ `.local/legacy-sandbox/web`; อ้าง framework จากระบบเดิมแบบอ่านอย่างเดียว ไม่แก้ `C:/laragon/www/book-number` และไม่เปลี่ยน Apache/Laragon settings
- HTTP ฟังเฉพาะ `127.0.0.1:18082` ตรวจ Host/Origin, ปฏิเสธ endpoint แก้ข้อมูล/ออกเลข/debug/config, บังคับ username ทดสอบ และ CSP ปิดการส่ง form/โหลด resource ไป origin อื่น
- SOAP adapter ที่ไม่ได้ใช้ถูกแทนด้วยตัวปฏิเสธในสำเนาทดสอบ ถ้า source เปลี่ยนกลับมาเรียก SOAP จะ login ไม่ผ่านแทนการติดต่อภายนอก ไม่ใช่ mock ที่ยืนยันตัวตนสำเร็จ
- `/sandbox_identity` อ่านเฉพาะ session ที่มี synthetic `T02-` ID ใช้เก็บหลักฐาน mapping ไม่สร้าง session และไม่มีใน Next.js app
- launcher ปฏิเสธ `NODE_ENV=production`; test-only controller/config ปฏิเสธนอก `ENVIRONMENT=testing` เครื่องมือและ `.local` ต้องไม่ติดตั้งใน production

#### ตรวจผล

```powershell
node tools/legacy-sandbox/test.mjs
node tools/legacy-sandbox/test-assets.mjs
& C:/laragon/bin/php/php-8.1.10-Win32-vs16-x64/php.exe tools/legacy-sandbox/verify.php .local/legacy-sandbox/private-settings.json
```

ทดสอบ login สำเร็จ/mapping/role, รหัสผิด, inactive, ไม่มีวันเริ่มงาน, ไม่มี prefix, ปฏิเสธคนไม่ login และ route อันตราย, production guard และ read-only grants ทดสอบ INSERT ที่ต้องถูกปฏิเสธภายใน transaction และ rollback ใน fixture เท่านั้น ไม่ทดสอบจัดสรรเลข

**ข้อค้นพบ session เดิม:** พบว่า cookie เก่าก่อน logout replay แล้วเข้าได้ใน legacy cookie session จึงไม่อ้างว่าระบบเดิม revoke session ได้ Wrapper sandbox ปฏิเสธ cookie ที่ logout แล้วในหน่วยความจำ ส่วน production ต้องทำ server-side revocation ใน T04; mitigation sandbox ไม่ใช่การแก้ระบบเดิม

DDL fixture เป็น compatibility subset ที่สร้างตาม query ไม่ใช่ schema dump ที่คณะรับรอง ใช้ `utf8mb4_unicode_ci` เพราะ runtime จริงเป็น MySQL 5.6.51 รูปแบบ `PASSWORD` ใน fixtureมีไว้รองรับ query เดิมเท่านั้น ไม่ใช่คำแนะนำการเก็บรหัสผ่านสำหรับระบบใหม่

#### การหยุดและย้อนกลับ

ใช้ `--stop` เพื่อหยุดเฉพาะเว็บ sandbox MySQL เดิมยังทำงานตามเดิม ฐานและบัญชีสังเคราะห์คงไว้สำหรับตรวจสอบ/เปิดซ้ำ ไม่มี DROP/DELETE/TRUNCATE อัตโนมัติ การลบ fixture schemas/user ภายหลังต้องได้รับอนุมัติแยก ไม่ลบ `.local` ก่อนหยุดเว็บและตัดสินใจว่าจะเก็บผลทดสอบหรือไม่

