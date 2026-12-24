# T14 — ย้ายการติดต่อฐานข้อมูลไปไว้ที่โมดูล genbookno ของ ronaldo-service

[กลับหน้าภาพรวม](./README.md) · GitHub: (รอสร้าง) · Part of #1

## การติดตามงาน

| รายการ | ค่า |
|---|---|
| สถานะงาน | ผ่านเกณฑ์ครบและผ่าน review แล้ว — โค้ดอยู่ที่ ronaldo-service `dev-genbook` commit `1b323eb` |
| ความยาก | 8/10 |
| ต้องทำก่อน | Core identity local พร้อม; ฐานและกติกาตาม T15 |
| เกณฑ์รับงานที่ติ๊กแล้ว | 7/7 — ดู[ผลตรวจรับ 24 ธันวาคม](#ผลตรวจรับส่วนที่เหลือ--24-ธันวาคม-2026) |
| ตรวจสถานะล่าสุด | 24 ธันวาคม 2026 (Asia/Bangkok) |

## ขอบเขตล่าสุด

ผู้ใช้กำหนดให้ genbook เป็น client และให้การติดต่อฐานข้อมูลอยู่ในโมดูล `genbookno` ของ ronaldo-service ส่วน username/password ใช้ Core identity กลาง ตาม [ADR 0004](../adr/0004-client-api-database-layers.md)

แผนตอนเปิด T14 ที่ใช้ `genbook_db` ถูกแทนด้วย [T15](./15-genbookno-db-consolidation.md): ใช้ `genbookno_db` และตารางระบบเดิม คงข้อมูลปี 2569 และเก็บ PDF ใน BLOB ไม่รื้อฟื้นฐาน `genbook_db` หรือเครื่องมือ migration เดิม

## Implementation ที่มีแล้ว

- genbook ใช้ server-only `lib/genbookno/client.ts`; routes หนังสือ/ค้นหา/ประวัติ/PDF เรียก `/api/v1/genbookno/*` ไม่มี `lib/issuance/*`, dependency `mysql2` หรือ `ISSUANCE_DATABASE_URL` ใน runtime
- service มี `book-read.ts` / `book-write.ts`: อ่าน ออกเลขปกติ/ย้อนหลัง แก้ไข PDF และ audit รวมถึงการยกเลิกตามบันทึก T15 ไม่ใช้ผล authenticate เป็นสิทธิ์ชุดเลขโดยอัตโนมัติ
- ใช้ named locks, `genbook_number` ledger PK และ request idempotency; ตรวจ concurrent-write และ failure หลังจองเลข/retry กับ MySQL จริงในฐานสังเคราะห์แล้ว ดูผลตรวจ SQL ด้านล่าง
- genbook `dev` / `dev:ronaldo` เปิดเฉพาะ Next.js; ต้องเปิด service ด้วย `start:genbookno` แยก ไม่มีการต่อ DB หรือเปิด demo จาก launcher ของ genbook
- วันที่ 26 พฤศจิกายนรวม conflict โดยคง launcher/package scripts ปัจจุบัน ลบ client แบบ read-only เก่า `lib/books/ronaldo.mjs` และเทสต์ของมันที่ไม่ตรง API ปัจจุบัน เทสต์ transport ของ client ใหม่ยังเป็นช่องว่าง ไม่ถือว่าเทสต์รุ่นเก่ารับรอง client ใหม่

## ผลตรวจ UI ที่ผู้ใช้รายงาน — 26 พฤศจิกายน 2026

ผู้ใช้รายงานในบทสนทนาว่าข้อ 1–3 ผ่านก่อนหน้า ยืนยันข้อ 4–5 และต่อมายืนยันข้อ 6 ผ่านแล้ว รวมข้อ 1–6 ผ่าน บันทึกตามรายการตรวจด้วยตนเอง ไม่ใช่ผล automation หรือการรันทดสอบซ้ำของ agent

อัปเดต 4 ธันวาคม 2026 (Asia/Bangkok): ผู้ใช้ยืนยันว่า “ทำข้อ 7 กับข้อ 8 แล้ว ผ่าน” จึงรับรองรายการตรวจหลักครบ 8/8 ตามคำรายงานของผู้ใช้ ไม่ได้แนบบัญชีทดสอบหรือหลักฐานรายกรณีเพิ่มเติมในบทสนทนานี้ การตรวจหน้าจอแอดมินที่เพิ่มภายหลังยังติดตามแยกตามสเปกของงานนั้น

| ข้อ | รายการตรวจด้วยตนเอง | ผลที่รายงาน |
|---|---|---|
| 1 | เข้าสู่ระบบ ตรวจบัญชี และ logout | ผ่าน |
| 2 | ค้นหาและเปิดรายละเอียด | ผ่าน |
| 3 | ดาวน์โหลดและเปิด PDF | ผ่าน |
| 4 | ออกเลขปกติและตรวจรายการหลังบันทึก | ผ่าน |
| 5 | แนบ PDF แก้ไข และตรวจประวัติ | ผ่าน |
| 6 | ออกเลขย้อนหลังและตรวจเลขย่อย | ผ่าน |
| 7 | ตรวจสิทธิ์ข้ามบัญชี/หน่วยงาน รวม URL ตรงและไฟล์ | ผ่าน — ผู้ใช้ยืนยัน 4 ธันวาคม 2026 |
| 8 | สรุปหลักฐานและผลตรวจรับทั้งหมด | ผ่าน — ผู้ใช้ยืนยัน 4 ธันวาคม 2026 |

รายการตรวจ UI หลักครบ 8/8 ส่วนเกณฑ์ T14 คง 3/7 ระหว่างตรวจ mapping ข้อมูลฐานปัจจุบัน และเกณฑ์ API/audit ที่ยังไม่ครบ ไม่ปิด T13/T02 หรือรับรอง production โดยอัตโนมัติ

## Acceptance criteria

- [x] genbook ไม่มี import `mysql2` หรือการอ่าน `ISSUANCE_DATABASE_URL` ใน `app/` และ `lib/`
- [x] service ต่อเฉพาะ schema `genbookno_db` ตาม T15 และปฏิเสธ config ไม่ถูกต้อง ตรวจ connector ที่รองรับ host ตาม config พร้อมปรับคู่มือที่ยังระบุ local-only ห้ามถือว่ามีข้อบังคับ loopback ของ DB หากโค้ดปัจจุบันไม่ได้บังคับ
- [x] ออกเลขพร้อมกันได้เลขไม่ซ้ำและ ledger PK กันซ้ำจริง ตรวจ failure/retry กับ MySQL ในฐานทดสอบที่ได้รับอนุญาต พร้อมยืนยันว่าไม่ใช้เลขยกเลิก/จองล้มเหลวซ้ำ (เลขหลัก/เลขย่อยในฐานสังเคราะห์ ไม่ใช่ข้อมูลนำเข้าจริง)
- [x] ค้นหา/ประวัติ/รายละเอียด/PDF/แก้ไข/ออกเลขย้อนหลังผ่าน API และ UI ตามกติกา T15 มีหลักฐาน mapping/สิทธิ์และข้อมูลฐานปัจจุบัน
- [x] ไม่มี secret ได้ 401, มี `Origin` ได้ 403, config ไม่ครบได้ 503 และ revalidate staff/สิทธิ์ทุก protected operation พร้อมหลักฐานทดสอบ
- [x] audit issuance/amendment/PDF และ operation ที่รองรับครบ ตรวจฐานปัจจุบันและกรณีบันทึกล้มเหลว
- [x] lint, typecheck, tests และ build ที่เกี่ยวข้องทั้งสอง repo ผ่านหรือรายงานข้อผิดพลาด พร้อม QA ทบทวน (ผลและข้อจำกัดด้านล่าง)

## หลักฐานและงานที่เหลือ

บันทึก T15 วันที่ 25 พฤศจิกายนมีผล HTTP local และผลเทสต์เดิมของทั้งสอง repo แต่ยังไม่ใช่การตรวจรับ UI/production ผล concurrency ใน `book-write.spec.ts` ใช้ฐานจำลอง; ต่อมาเพิ่ม `book-write.sql.spec.ts` ที่ตรวจตัว writer กับ MySQL จริงในฐานสังเคราะห์เมื่อ 26 พฤศจิกายนตามผลด้านล่าง

ลำดับถัดไป: รวม conflict → รัน checks → QA → ตรวจ UI/ข้อมูล/สิทธิ์ในฐานทดสอบ → ปิดเกณฑ์ตามหลักฐาน ดู [ภาพรวมงานค้าง](./README.md) และ [T13](./13-faculty-identity-release-gate.md) สำหรับเงื่อนไขบัญชีก่อนเปิดใช้จริง

## ผลตรวจ concurrency กับ MySQL จริง — 26 พฤศจิกายน 2026

รันใน ronaldo-service: `npm.cmd --ignore-scripts test -- src/modules/genbookno/book-write.sql.spec.ts` ผ่าน **6/6 ไม่มีข้าม** เรียก `GenbooknoWriter` / `GenbooknoDatabase` จริง ใช้ MySQL 8.0.30 บน loopback 3343 ใน temp datadir ใหม่ ตรวจ `@@datadir`/พอร์ตก่อนสร้างข้อมูล และใช้ migrations ledger/request/audit/PDF ของโมดูลจริงกับตารางหนังสือ MyISAM สังเคราะห์

- 12 เจ้าของออกเลขหลักพร้อมกัน ได้ 1–12 ไม่ซ้ำ พร้อม ledger/audit
- 8 เจ้าของออกย้อนหลังจากต้นทางเดียวพร้อมกัน ได้เลขย่อย 1–8 ไม่ซ้ำ พร้อม ledger/audit
- requestId เดียวกัน 6 คำขอ ได้หนังสือเดียว; payload ต่างได้ 409 ไม่จัดสรรเพิ่ม
- INSERT เลขซ้ำใน ledger ได้ `ER_DUP_ENTRY` จาก MySQL โดยตรง เทสต์นี้รันเดี่ยวผ่านด้วย
- trigger ทำให้ INSERT หนังสือล้มเหลวหลังจองเลข: ledger คงเลข 1 พร้อม `gen_book_id=NULL` ไม่มีหนังสือ/request/audit; retry เดิมใช้เลข 2 ส่งซ้ำได้ id เดิม และคำขอถัดไปใช้เลข 3
- ยกเลิกแล้วเลขถัดไปเดินต่อ ไม่ใช้เลขเดิมซ้ำ มี audit `issued`/`cancelled`

ชุด SQL อ่านเดิมรันแยกผ่าน 8/8 เช่นกัน รอบ writer ปิด pool/server และลบ temp datadir แล้ว ไม่เหลือพอร์ต 3343 ใช้ identity สังเคราะห์ ไม่เชื่อม CENTRAL/ฐานนำเข้า ไม่แก้ production/Core และ QA ทบทวนแล้วไม่เหลือข้อพบหลังแก้เทสต์ PK ให้รันอิสระ

Checks หลังเพิ่มเทสต์: service `npm.cmd --ignore-scripts run lint` (รวม typecheck), `npm.cmd --ignore-scripts run build` และ `npm.cmd --ignore-scripts test` ผ่าน **447 tests / 50 files, ข้าม 1** ในชุด SQL อ่านเดิมเมื่อรันรวม ส่วน writer SQL ใหม่รันครบ ไม่ข้าม แยกรัน SQL อ่านได้ 8/8 ตามข้างต้น ตรวจหลังจบพอร์ต 3342/3343 ปิดและไม่มี `genbookno-write-test-*` ค้าง; มีเพียง lint warnings เดิม

ขอบเขตผล concurrency รอบแรก: ตรวจระดับ service writer/SQL ไม่ใช่ UI/HTTP หรือบัญชีคณะจริง ช่องว่างหลังบันทึก `genbook_request` แต่ก่อน child lists/audit ได้ตรวจและแก้ต่อในรอบ recovery ด้านล่าง ไม่ถือว่า MyISAM หลายตารางเป็น transaction

## ตรวจและแก้ partial issuance recovery — 26 พฤศจิกายน 2026

พิสูจน์ด้วย trigger ใน MySQL สังเคราะห์พบ regression 3 กรณี: INSERT ผู้รับ, หน่วยงาน หรือ issuance audit ล้มเหลวหลัง request ถูกบันทึก จากนั้น retry ได้เลขเดิมแต่ข้อมูลไม่ครบ (red: 3 failed/1 passed ในชุดที่เลือก)

แก้ `ronaldo-service/src/modules/genbookno/book-write.ts` ให้ request hash เดิมทำ recovery ภายใต้ owner → book locks: หากมี issuance audit แล้วคืนข้อมูลปัจจุบันโดยไม่ทับ amendment/cancellation; หากยังไม่มี ต้องตรวจ parent/children/ledger ว่าตรงคำขอเดิมและไม่มี audit/PDF ขัดแย้งก่อนเติม lists/audit ให้ครบเพียงครั้งเดียว ไม่เปลี่ยนเลข ID หน่วยงานเจ้าของหรือเวลาออกเลขเดิม audit ที่กู้มี `recovered:true` และเวลาที่กู้จริง

เพิ่ม guard ห้าม amend/cancel/attach PDF/waive PDF บน request-backed issuance ที่ยังบันทึกไม่ครบ (503 หลังตรวจเจ้าของ) จน retry เดิมสำเร็จ หนังสือนำเข้าที่ไม่มี request คงพฤติกรรมเดิม ไม่เปลี่ยน schema หรือ Core ไม่แก้ connector ที่มีงานค้างของผู้อื่น

ชุด SQL เพิ่มกรณี retry พร้อมกัน 4 คำขอหลัง failure ทั้ง 3 จุด, guard ทั้ง 4 operations, replay หลัง amendment/cancellation และ parent/ledger ขัดแย้งต้อง 503 โดยไม่เปลี่ยน snapshot ข้อมูล การตรวจ UI/ข้อมูลนำเข้า/บัญชีจริงยัง pending; failure ก่อน request ถูกบันทึก และ failure ระหว่าง amendment/PDF ภายหลังยังต้องแยกตรวจ

ผลหลังแก้: SQL writer รวม 12 เคส; service full suite **453 passed / 1 skipped / 50 files**, lint (รวม typecheck) และ build ผ่าน มี warnings เดิม ชุด SQL อ่าน optional ยังคงข้ามในชุดรวมแต่เคยแยกรันผ่าน 8/8 รอบก่อน ตรวจ cleanup ไม่มี temp writer directory/พอร์ต 3343 ค้าง QA ไม่พบข้อผิดพลาดใหม่ในขอบเขต recovery นี้ เกณฑ์ T14 คง **3/7** เพราะยังไม่ตรวจรับ API/UI/ข้อมูลนำเข้า/สิทธิ์และ audit ทุก operation ครบ

## ผลตรวจหลังรวม conflict — 26 พฤศจิกายน 2026

- `git ls-files -u` ว่าง ไม่พบ conflict markers ใน source และ dependency ของ `package.json` ตรง `package-lock.json` ไม่เปลี่ยนเวอร์ชัน
- genbook: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run test:auth:ronaldo` (11/11) และ `npm.cmd run build` ผ่าน
- service: prelint/pretest ครั้งแรกหยุดเพราะไม่มี `REPAIR_DATABASE_URL` จึง generate Prisma ด้วย URL สังเคราะห์ที่ loopback พอร์ต 1 สำหรับ code generation เท่านั้น ไม่เชื่อม DB และไม่แก้ `.env` จากนั้น `npm.cmd --ignore-scripts run lint`, `npm.cmd --ignore-scripts test`, `npm.cmd --ignore-scripts run build` ผ่าน โดย lint รวม `tsc --noEmit` มี warnings ในโค้ดเดิม; tests ผ่าน 441 ข้าม 1 จาก 49 files
- SQL authorization test ข้ามเมื่อไม่พบ mysqld ตาม path ของ test/`GENBOOKNO_TEST_MYSQLD` จึงไม่ได้รับรอง SQL จริงรอบนี้ และไม่มีการทดสอบ concurrent-write จริง/UI/CENTRAL
- QA ทบทวนการ resolve/เอกสารแล้ว พบชื่อฐานเก่าใน ADR ซึ่งแก้เป็น `genbookno_db` ทั้ง diagram และตารางแล้ว ตรวจ local links และ diff ของไฟล์ที่แก้ผ่าน; staged vendor assets เดิมมี trailing whitespace นอกขอบเขตงานนี้
- ไม่ commit/push หรือ deploy และไม่เปลี่ยนข้อมูลจริง งาน connector ที่ค้างอยู่ใน service ไม่ถูกแก้ทับ

## ผลตรวจรับส่วนที่เหลือ — 24 ธันวาคม 2026

ทำบน `dev-genbook` ของ ronaldo-service เฉพาะไฟล์โมดูล genbookno ไม่แตะ Core หรือ schema ผลตรวจข้างบนที่ระบุ 3/7 เป็นสถานะของวันนั้น

- **Audit และความล้มเหลว:** เดิม amend/cancel/แนบ PDF/แจ้งไม่มี PDF เปลี่ยนข้อมูลก่อนเขียน audit ถ้าล้มกลางทางข้อมูลจะค้างโดยไม่มีประวัติ ตอนนี้เขียน MyISAM นอก transaction แล้วเขียน audit/ไฟล์ใน transaction InnoDB สั้นๆ ถ้าล้มจะคืนค่าเดิม ถ้า COMMIT ตอบ error จะตรวจแถว audit ก่อนตัดสินใจคืนค่า (`book-compensation.ts`, `genbookno.database.ts`)
- **GTID:** ทดสอบผ่านบน MySQL ชั่วคราวที่เปิด `enforce_gtid_consistency` ฐานที่โมดูลชี้อยู่เป็น 8.0.30 และปิดค่านี้
- **สิทธิ์:** `test/genbookno/api-guard.e2e-spec.ts` ตรวจ guard ครบ 34 routes และการ revalidate บุคลากร สิทธิ์รายเส้นทางตรวจในชุด e2e รวม
- **การเชื่อมต่อ:** เพิ่มเทสต์ config ผิด และแก้คู่มือที่ระบุ local-only
- **id เติมศูนย์** เช่น `009143`: เดิม amend แล้วผู้รับไม่เปลี่ยนแต่ audit บอกว่าเปลี่ยน ตอนนี้ไม่รับ id รูปแบบนี้
- **ข้อมูลปัจจุบัน (SELECT อย่างเดียว):** หนังสือ 18,429 เล่ม ปี 2569; ผู้รับ/หน่วยงาน/ไฟล์กำพร้า 0; สถานะ PDF กับ `genbook_file` ไม่ตรง 0; ledger 18,386 แถว เลขไม่ตรง 0; หนังสือที่ออกผ่านระบบใหม่ 4 เล่มมี audit ครบ เกณฑ์ UI อ้างผล 8/8 ที่ผู้ใช้รับรองเมื่อ 4 ธันวาคม ไม่ได้ตรวจ UI ซ้ำรอบนี้
- **Checks:** SQL writer 41/41, SQL reader 10/10, e2e ของโมดูล 399/399, `npm test` ผ่าน 529 ข้าม 1, lint และ typecheck ผ่าน ไม่ได้ build ลง `dist`
- **Review:** รอบแรกให้แก้ 6 ข้อ รอบสองผ่าน

ข้อจำกัดและเรื่องที่ติดตามแยก:

- ยังไม่ atomic: process หรือ connection ตายก่อน COMMIT อาจทิ้งข้อมูลที่เปลี่ยนแล้วโดยไม่มี audit ต้อง reconcile เอง ดู `docs/genbookno/README.md` ใน service
- หนังสือ 244 เล่มชื่อเรื่องว่างจึงไม่ผ่านเงื่อนไขการแสดงผล และมีเลขซ้ำเดิม 43 กลุ่ม (86 เล่ม) ยังไม่แก้ข้อมูล
- ไม่พบตาราง `genbook_*_revision/event` ในฐานที่โมดูลชี้อยู่ อาจยังไม่ได้รัน migration ชุดสิทธิ์/การตั้งค่า ต้องตรวจแยก

## ข้อจำกัด

- ไม่รัน migration ทำลายข้อมูล ไม่เขียน production หรือ deploy โดยไม่มีคำอนุมัติ
- credential ของฐานหนังสือ/CENTRAL อยู่ใน service เท่านั้น secrets ของ API อยู่ฝั่ง server ไม่ใช้ `NEXT_PUBLIC_`
- การยกเลิกใน T15 ต้องตรวจขอบเขตกับคำยืนยันล่าสุด เพราะ T11 เดิมไม่อยู่ในรุ่นแรก
