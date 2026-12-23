# Normal and backdated issuance implementation history

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/local-normal-issuance.md](#local-normal-issuance)
- [docs/specs/local-backdated-issuance.md](#local-backdated-issuance)

<a id="local-normal-issuance"></a>

## local-normal-issuance.md

ต้นฉบับ: `docs/specs/local-normal-issuance.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-normal-issuance--t05--ออกเลขปกติในเครื่อง"></a>
### T05 — ออกเลขปกติในเครื่อง

> ปรับล่าสุด 1 ธันวาคม 2569: ตัดตัวเลือกเผยแพร่/ไม่เผยแพร่ออกจากแบบออกเลขและแก้ไขแล้ว ใช้ [สิทธิ์การอ่านเอกสาร](../specs/document-read-permissions.md) เป็นกฎปัจจุบัน ข้อความเกี่ยวกับเผยแพร่ด้านล่างเป็นบันทึกรุ่นก่อน

รุ่นนี้ใช้บัญชีและข้อมูลสังเคราะห์เท่านั้น ไม่เปิดใช้กับบุคลากรหรือหนังสือจริงก่อนผ่าน T12/T13

<a id="local-normal-issuance--ทดลองใช้งาน"></a>
#### ทดลองใช้งาน

ใช้ Node.js 24.16 ขึ้นไป และ MySQL 8.0 executable ที่ `C:/laragon/bin/mysql/mysql-8.0.30-winx64/bin/mysqld.exe` หรือกำหนด `GENBOOK_TEST_MYSQLD` ให้ชี้ executable จากนั้นรัน `npm.cmd run dev:local`

Runner สร้าง MySQL ชั่วคราวบน `127.0.0.1:3315` (ฐาน `genbook_test`, settings ที่ `.local/test-database.json`) และบัญชีจำลองใน `.local/t04-account.json` เปิด `http://127.0.0.1:3000/login` แล้วขอเลขจากพื้นที่ส่วนตัวได้ หากพอร์ตถูกใช้จะหยุด ไม่เชื่อมฐานที่พอร์ตนั้นแทน ไม่มีการ import ฐานเดิมหรือใช้พอร์ต 3306

ทุกครั้งที่เริ่ม runner เป็นข้อมูลทดสอบชุดใหม่ มีชุดเลขร่วม ชุดแยก และคำสั่งจำลอง พร้อม grants ของบัญชีตัวอย่าง ชุด `00047` พักไว้ ข้อมูลเหล่านี้ไม่ใช่ configuration เปิดระบบจริง รหัสผ่านสร้างใหม่และเก็บเฉพาะ `.local/` ที่ Git ไม่ติดตาม หยุด runner เมื่อเลิกใช้ ฐานสังเคราะห์เป็นข้อมูลชั่วคราว; log คงไว้สำหรับตรวจสอบ

<a id="local-normal-issuance--พฤติกรรมที่รองรับ"></a>
#### พฤติกรรมที่รองรับ

<a id="local-normal-issuance--ปรับฟอร์มออกเลข-27-พฤศจิกายน-2026"></a>
##### ปรับฟอร์มออกเลข 27 พฤศจิกายน 2026

คืนตัวเลือก “เผยแพร่ / ไม่เผยแพร่” ในฟอร์มออกเลขปกติและย้อนหลัง พร้อมแสดงการเผยแพร่และขอบเขตผู้อ่านในสรุปก่อนยืนยัน ค่าเริ่มต้นและค่าหลังล้างฟอร์มเป็น “ไม่เผยแพร่” โดยไม่ส่ง `published` เพื่อคง fingerprint สำหรับ retry ของคำขอไม่เผยแพร่เดิม เมื่อเลือกเผยแพร่จะส่ง `published: true` หนังสือไม่ลับที่เผยแพร่อ่านได้ทั้งคณะ หากไม่เผยแพร่อ่านได้เฉพาะเจ้าของและบุคลากรหน่วยงานเดียวกัน หนังสือลับอ่านได้เฉพาะเจ้าของเสมอ เอกสารเดิม สิทธิ์อ่าน แบบแก้ไข และประวัติการเผยแพร่ยังคงเดิม การเพิ่มแท็บ “เลขของคณะ” พักไว้ก่อน

- เรื่อง ผู้รับหลายคน ผู้ลงนาม และปลายทางภายในหลายหน่วยงานจากรายการจำลอง หรือภายนอกแบบข้อความ วันที่ปกติใช้วันที่ปัจจุบันของไทย การเผยแพร่เลือกได้โดยค่าเริ่มต้นเป็น false
- server ตรวจ session, Origin, input, grants และเวลาไทย ณ จุดจัดสรร ทั่วไปทุกวัน 07:00:00–22:30:59 รหัสหน่วยงาน 204 ได้ตลอดเวลา ไม่ห้ามวันหยุด
- ล็อกเจ้าของก่อนตรวจ PDF ค้างทั้งประวัติ แล้วล็อก counter ตามชุดเลข+ปี พ.ศ. หนังสือไม่ลับค้าง PDF บล็อกคำขอใหม่ทุกชุด หนังสือลับยกเว้น PDF
- เลข หนังสือ และ audit บันทึกใน transaction เดียว พร้อม unique constraints รายชุด/ปี/เลขหลัก/เลขย่อย และเจ้าของ/รหัสคำขอ
- คำขอเดิมที่สำเร็จแล้วคืนรายการเดิมหลังตรวจสิทธิ์ปัจจุบัน แม้มีไฟล์ค้างหรือเวลาปิด หากเปลี่ยนข้อมูลภายใต้รหัสเดิมปฏิเสธ ก่อน commit ล้มเหลวจะ rollback ทั้งชุด
- browser เก็บเพียง fingerprint และรหัสคำขอใน sessionStorage แยกตามเจ้าของ เพื่อ retry หลังการตอบกลับหาย ไม่เก็บเนื้อหาหนังสือ การใช้ HTTP ต้องเก็บ requestId เดิมไว้เอง
- แสดงเลขที่ได้ รายละเอียด และ 10 รายการล่าสุดเฉพาะเจ้าของ พร้อมสถานะรอ PDF การแนบ PDF จริงอยู่ใน T07 รุ่นนี้ทดสอบปลด gate ด้วย fixture เท่านั้น

<a id="local-normal-issuance--api"></a>
#### API

`GET /api/issuance` คืนชุดเลขที่มีสิทธิ์ หน่วยงานรับเรื่อง วันที่ไทย และรายการส่วนตัวล่าสุด `GET /api/issuance/{id}` คืนรายละเอียดและ audit เฉพาะเจ้าของ

`POST /api/issuance` รับ `requestId` UUID v4, `seriesId`, `subject`, `recipient` (หนึ่งคนต่อบรรทัด), `recipientDepartmentIds`, `externalOrganization`, `signer`, `confidential`, `documentDate` และ `published` แบบ optional (ค่าเริ่มต้น false) ต้องเลือกปลายทางภายในหรือภายนอกอย่างเดียว ไม่รับ owner/year/number จาก client คืน `{document,replayed}` สถานะ 201 เมื่อสร้าง และ 200 เมื่อ replay ทุก response ใช้ no-store

<a id="local-normal-issuance--ตรวจสอบและ-schema"></a>
#### ตรวจสอบและ schema

รัน `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run test:auth`, `npm.cmd run test:issuance`, `npm.cmd run test:e2e`, `npm.cmd run build`, `npm.cmd run test:production-auth`

Rule tests ใช้ MySQL แยกพอร์ต 3317 ส่วน HTTP/browser ใช้ MySQL 3315 และเว็บ 3106; T04 ใช้เว็บ 3104 แต่ละชุดใช้ Next output แยกจาก dev ที่เปิดอยู่ ห้ามรัน T05 หลายชุดพร้อมกัน ภาพ/log อยู่ใน `.local/` และ trace เมื่อผิดพลาดใน `test-results/`

Schema เพิ่มใหม่ที่ `tools/issuance/schema.sql` ใช้ InnoDB/utf8mb4 เก็บ timestamp UTC และวันธุรกิจไทย Runner ใช้เฉพาะฐานสังเคราะห์ใหม่ ไม่ใช่ migration สำหรับ production ก่อนเปิดจริงต้องตรวจ mapping/grants/หน่วยงานและยอด counter รายชุด+ปีกับ T12 และเชื่อมบัญชีคณะตาม T13 ห้ามกำหนด counter เปิดจริงจาก fixture หรือ snapshot โดยอัตโนมัติ

<a id="local-normal-issuance--ผลตรวจรับ-12-พฤศจิกายน-2026"></a>
#### ผลตรวจรับ 12 พฤศจิกายน 2026

lint/typecheck/build ผ่าน; provider 9/9; MySQL rules 7/7; HTTP/browser T05 9/9 และ regression โหลดรายการล้มเหลว 1/1; T04 regression 6/6; production isolation 3/3 รวมการปฏิเสธ API ออกเลขด้วยบัญชีปลอม QA อิสระรับรองรุ่น local ไม่มี Critical/High/Medium ค้าง ตรวจภาพมือถือ `.local/t05-mobile-issuance.png` แล้ว

แก้จากผลทดสอบจริง: owner/counter ใช้ exclusive upsert เพื่อเลี่ยง shared-lock upgrade deadlock; เรียกคืนรายการเดิมก่อน gate/time; คงผลสำเร็จหากโหลดรายการล่าสุดล้มเหลว; แก้ spinner nesting เพื่อไม่เกิด hydration error ฐานสังเคราะห์ลดขนาด redo/buffer และ cleanup data หลัง process หยุด ป้องกันสะสมจนพื้นที่เต็ม

ไฟล์งานหลัก: `lib/issuance/*`, `app/api/issuance/*`, `app/workspace/issuance-panel.tsx`, workspace/CSS, `tools/issuance/*`, local runner, `tests/issuance.spec.mjs`, การแยก output ของ T04/T05 ใน Next config/test harness, lint ignores สำหรับ artifact/skill, scripts/lockfile และเอกสารติดตาม


<a id="local-backdated-issuance"></a>

## local-backdated-issuance.md

ต้นฉบับ: `docs/specs/local-backdated-issuance.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-backdated-issuance--t10--ขอเลขย้อนหลัง-รุ่น-local"></a>
### T10 — ขอเลขย้อนหลัง รุ่น local

พัฒนา 13 พฤศจิกายน 2026 (Asia/Bangkok) ต่อจาก T06/T07 ใช้บัญชีสังเคราะห์และ MySQL แยก ไม่เชื่อมบัญชีคณะหรือฐานใช้งานจริง

<a id="local-backdated-issuance--การใช้งาน"></a>
#### การใช้งาน

ในหน้าขอเลข เลือกวิธี “ย้อนหลัง” กำหนดวันที่แล้วค้นหาต้นทาง เลือกหนังสือในชุดที่ตนมีสิทธิ์ใช้ กรอกรายละเอียดและยืนยัน ระบบออกเลขย่อยทันที ไม่ต้องอนุมัติ จากนั้นเปิดรายการเดิมเพื่อแนบ/ดาวน์โหลด PDF ตาม T07 ได้

ต้นทางต้องเป็นหนังสือใหม่ที่ออกแล้ว หรือประวัติ normalized ที่ตรวจรับ mapping แล้วและไม่ยกเลิก ผู้ขอต้องอ่านต้นทางได้ตาม T02 และมี grant ชุดเลขที่ยังใช้งานอยู่ กรองสิทธิ์ก่อนแบ่งหน้า 20 รายการ ไม่แสดง raw/disposition/reservation เป็นตัวเลือก ไม่เพิ่มสิทธิ์อ่านจากการใช้ชุดเลข

รองรับทุกปีที่มีต้นทางที่อ่านได้ ไม่จำกัดปีปัจจุบัน ไม่มีต้นทางวันที่เลือกจะไม่ออกเลข ไม่สร้างเลขว่างหรือเติมช่องว่าง ห้ามใช้ต้นทางอนาคต วันที่ปัจจุบันที่มีต้นทางอยู่แล้วใช้ได้ตามกฎไม่ใช้อนาคต

<a id="local-backdated-issuance--api-และข้อมูล"></a>
#### API และข้อมูล

- `GET /api/backdated?date=YYYY-MM-DD&page=1` คืน `sources`, `hasMore`, `page`, `today` เฉพาะต้นทางที่ใช้ได้ ตรวจวันที่/หน้าฝั่ง server
- `POST /api/backdated` รับฟิลด์รายละเอียดเหมือนคำขอปกติ และ `source: {kind: "issuance", id}` หรือ `{kind: "legacy", snapshot, id}` เท่านั้น ไม่รับเลขหลัก เลขย่อย ปี prefix เจ้าของ หรือเวลาออกจาก client
- `seriesId` และ `documentDate` ต้องตรงกับต้นทางที่ server อ่านซ้ำใน transaction ต้นทางไม่มี/อ่านไม่ได้/ยกเลิก/ข้อมูลไม่ตรง คืน 404 แบบเดียวกัน ไม่มีสิทธิ์ใช้ชุดคืน 403
- คงชุด ปี วันที่ prefix และเลขหลักของต้นทาง เพิ่มเลขย่อยจำนวนเต็ม `.1`, `.2`, … `.10` ภายในชุด+ปี+เลขหลักเดียวกัน เลือกต้นทางที่มีเลขย่อยแล้วก็เพิ่มใน scope เลขหลักเดิม
- `issuedAt` เป็นเวลาออกจริง UTC แยกจาก `documentDate` แสดงเวลาตาม Asia/Bangkok รายละเอียดมี `issuanceKind`, `seriesId`, `mainNumber`, `subNumber` และแสดงวิธีออกเลข
- Audit `issued_backdated` บันทึก source reference, ชุด/ปี/เลขหลัก/ย่อย, วันที่ และรายละเอียดที่กรอก ใน transaction เดียวกับหนังสือ/ตัวนับ เจ้าของอ่าน audit ได้ตามเดิม

<a id="local-backdated-issuance--การจัดสรรและกู้คืน"></a>
#### การจัดสรรและกู้คืน

ใช้ lock order เดิม migration gate → owner → series แล้ว share-lock ต้นทางและ exclusive-lock แถว `issuance_subcounters` ของชุด+ปี+เลขหลัก ใช้ร่วมกับ owner mutex ของคำขอปกติ/PDF เพื่อให้กฎไฟล์ค้างทำงานข้ามเส้นทาง

ตัวนับเลขย่อยแยกจาก `issuance_counters` และไม่แก้ตัวนับเลขหลัก ก่อนเพิ่มใช้ค่าสูงสุดระหว่าง high-water mark, หนังสือใหม่ทั้งหมด, normalized history ทั้งหมดรวมยกเลิก และ legacy reservations ที่มี reviewed mapping รวมรายการที่ผู้ขอมองไม่เห็น `MAX` ทำหน้าที่เป็น floor ภายใต้ scope lock ไม่ใช่ allocator ลำพัง มี unique constraint เดิม `(series_id,number_year,main_number,sub_number)` ใน MySQL กำกับอีกชั้น ปฏิเสธเมื่อเลขย่อยเกิน unsigned INT

ตรวจวันเวลาขณะได้ lock จัดสรรแล้ว ตาม T01 ทุกวัน 07:00:00–22:30:59 ยกเว้นหน่วยงาน 204 ได้ตลอดเวลา ไม่เพิ่มวันหยุดหรือขั้นอนุมัติ

ใช้ `(owner_id,request_key)` เดียวกับคำขอปกติ hash รวม source reference ที่ normalize แล้ว คำขอเดิมคืนรายการเดิมหลังตรวจสิทธิ์ก่อน gate ไฟล์/เวลา คำขอเดิมแต่ข้อมูลหรือ source ต่างกันได้ 409 รวมการใช้ key ข้ามเส้นทาง Browser เก็บเฉพาะ key/fingerprint ใน sessionStorage เพื่อรองรับ response หายและ reload โดยไม่เก็บรายละเอียดหนังสือ หากล้มเหลวก่อน commit rollback หนังสือ/ตัวนับเลขย่อย/audit ทั้งชุด retry ที่รายการเดิม ไม่คืนเลขที่ออกสำเร็จแล้ว

ไม่ลับค้าง PDF บล็อกคำขอใหม่ทั้งปกติและย้อนหลัง รวมประวัติเดิมที่ยังค้าง ไม่ลับออกเลขก่อนแนบ PDF ได้ หนังสือลับยกเว้นไฟล์ แต่ไฟล์ที่แนบยังผ่าน validation/authorization ของ T07 แนบล้มเหลวไม่ย้อนเลข

<a id="local-backdated-issuance--schema-และขอบเขตเปิดจริง"></a>
#### Schema และขอบเขตเปิดจริง

เพิ่มตาราง `issuance_subcounters` แบบ additive ใน `tools/issuance/schema.sql` และสิทธิ์ SELECT/INSERT/UPDATE ให้ app user ใน runner ฐานสังเคราะห์ใหม่ เมื่อใช้ `npm.cmd run dev:local` จะสร้างฐานใหม่พร้อม schema นี้ ไม่รัน base schema ซ้ำบนฐานที่มีข้อมูลอยู่ และไม่แก้หรือลบฐานเดิมโดยอัตโนมัติ

ฐานที่เก็บไว้จากรุ่นก่อนยังไม่มีตารางใหม่นี้ ต้องเตรียม additive migration ตาม schema และตรวจรับแยกก่อนใช้ ฐานจริงยังรอ T12 mapping/cutover/กระทบยอดตัวนับ และ T13 identity; ไม่มีการรัน migration/deploy จริง งานนี้ไม่เปิด PDF ประวัติเดิมที่ยังไม่ผ่าน inventory และไม่ทำการแก้ไข/ยกเลิกของ T09/T11

<a id="local-backdated-issuance--ผลตรวจ"></a>
#### ผลตรวจ

ตรวจรับ 13 พฤศจิกายน 2026:

- T10 `npm.cmd run test:e2e -- tests/backdated.spec.mjs`: 10/10 ผ่าน ทั้ง source ปีเก่า/prefix เดิม/เลือกเลขย่อยต้นทาง, พร้อมกัน 12 คำขอ `.1`–`.12`, เลขหลักถัดไปไม่เปลี่ยน, replay/เปลี่ยน source/ใช้ key ข้ามเส้นทาง, audit rollback, ไม่พบ/อนาคต/ปลอม tuple/ถอน grant, normalized legacy/ยกเลิก/hidden reservation floor, pagination และสิทธิ์ก่อน LIMIT, PDF จริงผ่าน T07, migration gate/overflow และมือถือ
- `npm.cmd run test:e2e` ทั้งชุด: 44/44 ผ่าน รวม T04/T05/T06/T07/T10/T12
- `npm.cmd run test:issuance`: 12/12 ผ่าน รวมขอบเวลา 07:00/22:30:59/22:31 รอ subcounter แล้วหมดเวลา วันเสาร์ หน่วยงาน 204 ปีเปลี่ยนตอนเที่ยงคืนไทย และ retry หลังเวลาปิด/ถอนสิทธิ์
- `npm.cmd run test:migration`: 23/23 ผ่าน รวม preservation gate/floor และข้อมูลคงเดิม
- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`: ผ่าน; `npm.cmd run test:production-auth`: 3/3 ผ่าน
- QA แยกตรวจ implementation และผลทดสอบ ไม่พบ Critical/High/Medium ค้าง ภาพ `.local/t10-mobile-backdated.png` ผ่าน ไม่มี horizontal overflow

เกณฑ์ T10 ผ่าน 7/7 สำหรับ local; GitHub #11 ยัง OPEN เพราะบันทึกเฉพาะ workspace ไม่ได้อัปเดตภายนอก ไม่มี migration/deploy ฐานจริง

