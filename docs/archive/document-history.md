# Document details and amendment implementation history

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/local-document-details.md](#local-document-details)
- [docs/specs/local-document-amendments.md](#local-document-amendments)

<a id="local-document-details"></a>

## local-document-details.md

ต้นฉบับ: `docs/specs/local-document-details.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-document-details--t06--รายละเอียดหนังสือและสิทธิ์อ่าน-รุ่น-local"></a>
### T06 — รายละเอียดหนังสือและสิทธิ์อ่าน รุ่น local

พัฒนาเมื่อ 12 พฤศจิกายน 2026 (Asia/Bangkok) ต่อจาก T05 ใช้บัญชีสังเคราะห์และ MySQL แยกเดิม ไม่เปลี่ยน schema หรือเปิด production

- รองรับผู้รับหนึ่งคนต่อบรรทัดสูงสุด 20 คน คนละ 200 ตัวอักษร และปลายทางภายในหลายหน่วยงานหรือหน่วยงานภายนอกแบบข้อความอย่างใดอย่างหนึ่ง
- `POST /api/issuance` เพิ่ม `published` boolean ไม่ส่งมีค่า false ปฏิเสธ null/string; รวมค่าที่ normalize แล้วใน idempotency hash และ audit ภายใน transaction เดียวกับเลขและหนังสือ
- รองรับ hash ของคำขอ T05 เดิมเฉพาะ published=false และคง fingerprint ใน browser โดยละค่าตั้งต้น false เพื่อให้ retry หลังอัปเกรดใช้ requestId เดิม
- ผู้ขอเลขและหน่วยงาน ณ วันออกมาจาก identity ฝั่ง server ผู้ลงนามเป็นข้อมูลแยก ไม่รับการกำหนดเจ้าของหรือเลขจาก client
- แยก `allocationStatus: allocated`, `confidential`, `published` และสถานะค้าง PDF ใน response และหน้ารายละเอียด
- `GET /api/issuance` คง `documents` ล่าสุดของเจ้าของ เพิ่ม `sharedDocuments` ล่าสุดของผู้อื่นที่อ่านได้ จำกัดส่วนละ 10 รายการ กรองสิทธิ์ใน SQL ก่อน LIMIT ไม่มีการส่งรายการหรือยอดที่ถูกซ่อน
- `GET /api/issuance/:id` เจ้าของอ่านได้เสมอ ผู้อื่นอ่านเมื่อไม่ลับและ (เผยแพร่หรือหน่วยงานปัจจุบันตรงกับหน่วยงานเดิมของหนังสือ) ใช้กฎ T02 ไม่อิงสิทธิ์ชุดเลขหรือหน่วยงานผู้รับ ไม่พบและไม่มีสิทธิ์คืน 404 ข้อความเดียวกัน ทุก response ใช้ no-store
- รายละเอียดแสดงผู้ขอเลขด้วย stable ID หน่วยงานเดิม ชื่อหน่วยงานรับเรื่องรวมหน่วยงานที่ปิดใช้แล้ว ผู้ลงนาม วันที่/ปีเลข เวลาไทย ความลับ การเผยแพร่ และสถานะจัดสรร/ไฟล์
- Audit เฉพาะเจ้าของ ผู้อ่านร่วมไม่ได้รับ field audit; เจ้าของอ่านเหตุการณ์ทั้งหมดของหนังสือตนได้
- UI มีสถานะ loading/error ที่ประกาศต่อ screen reader และล้างรายละเอียดเก่าเมื่อเปิดรายการใหม่แล้วถูกปฏิเสธ

การแก้ไขหลังออกเลข/version conflict อยู่ T09 และแนบไฟล์อยู่ T07 เทสต์ใช้ fixture แนบ PDF/เปลี่ยนความลับเฉพาะฐานสังเคราะห์เพื่อทดสอบสิทธิ์ การเชื่อม identity จริงและเปิดใช้ยังต้องผ่าน T13/T12

<a id="local-document-details--การตรวจสอบ"></a>
#### การตรวจสอบ

ตรวจรับ local และ QA อิสระผ่านเมื่อ 12 พฤศจิกายน 2026 ไม่พบประเด็นค้าง:

- `npm.cmd run test:e2e`: 20/20 (T04 6 และ T05/T06 14) ครอบคลุมตารางอ่านทั้งสี่สถานะ ข้ามเจ้าของ/หน่วยงาน ลับเหนือเผยแพร่ audit เฉพาะเจ้าของ การเดา ID ข้อมูลผิด รายละเอียดครบ และรายการที่ซ่อนมากกว่า LIMIT
- หลังเพิ่ม compatibility T05 รัน `npm.cmd run test:e2e -- tests/issuance.spec.mjs --grep 'T06 invalid|lost committed'`: 2/2 ทั้ง legacy hash และ browser fingerprint ไม่สร้างเลข/audit ซ้ำ
- `npm.cmd run test:issuance`: 7/7 รวมเวลา/ปี การรอ lock การจัดสรร และ replay
- `npm.cmd run test:auth`: 9/9; `npm.cmd run test:production-auth`: 3/3
- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`: ผ่าน
- ตรวจภาพ `.local/t06-document-details.png` และ regression มือถือจาก T05 แล้ว

ไม่รัน migration หรือใช้ข้อมูลจริง GitHub #7 ยัง OPEN เพราะรอบนี้บันทึกผลใน workspace เท่านั้น


<a id="local-document-amendments"></a>

## local-document-amendments.md

ต้นฉบับ: `docs/specs/local-document-amendments.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-document-amendments--t09--แก้ไขหนังสือและตรวจประวัติ-รุ่น-local"></a>
### T09 — แก้ไขหนังสือและตรวจประวัติ รุ่น local

พัฒนา 13 พฤศจิกายน 2026 (Asia/Bangkok) ตามกฎ T02/T03 โดยใช้บัญชีและ MySQL สังเคราะห์ ไม่มี schema ใหม่ ไม่มี migration หรือ production write

<a id="local-document-amendments--วิธีใช้งาน"></a>
#### วิธีใช้งาน

เจ้าของเปิดรายละเอียดจากรายการล่าสุดหรือผลค้นหา T08 แล้วกด “แก้ไขข้อมูล” แก้เรื่อง ผู้รับ หน่วยงานรับเรื่อง ผู้ลงนาม ความลับ และการเผยแพร่ กดบันทึกเพื่อเปลี่ยนข้อมูลพร้อมบันทึกประวัติ PDF ใช้ส่วนแนบไฟล์ T07 เดิม ซึ่งใช้ version เดียวกัน

ในประวัติ เจ้าของดูผู้ดำเนินการด้วยรหัสบุคลากร วันเวลาไทย และ version ได้ กด “ดูค่าก่อนและหลัง” เพื่ออ่านฟิลด์ที่เปลี่ยน การแทน PDF แสดง hash/ขนาด/version ก่อน–หลัง ไม่มีการเผยแพร่ private blob path

ถ้าข้อมูลถูกแก้จากอีกแท็บหรือมีการแนบ PDF หลังเปิดฟอร์ม คำขอ version เก่าคืน 409 ต้องกด “โหลดข้อมูลล่าสุดเพื่อแก้ไข” แล้วเริ่มใหม่ ฟอร์มจับ version ณ เวลาเริ่มแก้ ไม่เปลี่ยน version เงียบ ๆ เมื่อ PDF ในหน้าเดียวกันโหลดรายละเอียดใหม่

เมื่อ server/network ขัดข้องจนยังยืนยันผลไม่ได้ ให้โหลดข้อมูลล่าสุดก่อนลองบันทึกใหม่ ไม่ส่งแก้ซ้ำอัตโนมัติ หากบันทึกสำเร็จแต่โหลดรายการไม่สำเร็จ ยังคงแสดงผลสำเร็จและให้โหลดใหม่

<a id="local-document-amendments--api-และ-validation"></a>
#### API และ validation

`PATCH /api/issuance/:id` ต้องมี session และผ่าน same-origin แบบเดียวกับคำขอออกเลข รับ JSON สูงสุด 16,384 ตัวอักษร พร้อมทุกฟิลด์ต่อไปนี้:

| ฟิลด์ | กฎ |
|---|---|
| `version` | จำนวนเต็ม 1–4294967295 ต้องตรงค่าปัจจุบัน (เมื่อเต็มคืน 409 โดยไม่เขียน) |
| `subject` | เรื่อง 1–500 ตัวอักษร |
| `recipient` | ผู้รับหนึ่งคนต่อบรรทัด สูงสุด 20 คน คนละ 200 ตัวอักษร ข้อความรวมสูงสุด 3000 |
| `recipientDepartmentIds` | อาร์เรย์รหัสหน่วยงานภายใน สูงสุด 20 ค่า normalize ไม่ซ้ำและเรียงลำดับ |
| `externalOrganization` | ข้อความหน่วยงานภายนอก สูงสุด 500 ตัวอักษร ต้องเลือกภายในหรือภายนอกอย่างใดอย่างหนึ่ง |
| `signer` | ผู้ลงนาม 1–200 ตัวอักษร |
| `confidential`, `published` | boolean ทั้งคู่ |

ตัดช่องว่างหัวท้ายแบบเดียวกับ T05/T06 ใช้ตัวตรวจข้อมูลเนื้อหาร่วมกัน ปฏิเสธฟิลด์อื่นทั้งหมดแม้ส่งปนกับฟิลด์ที่ถูกต้อง รวม owner/หน่วยงานเจ้าของ/ชุด/prefix/ปี/เลขหลัก/ย่อย/วันที่/เวลาออกจริง/source/request key/hash/PDF pointer/สถานะยกเลิก

400 สำหรับ input ผิด, 401 เมื่อไม่มี session, 403 เมื่อ origin ไม่ผ่าน, 404 สำหรับไม่พบหรือไม่ใช่เจ้าของ, 409 เมื่อ version เก่าหรือเต็ม, 503 เมื่อยังยืนยันผลไม่ได้ Response ใช้ no-store คืนรายละเอียดปัจจุบันพร้อม audit เฉพาะเจ้าของ

<a id="local-document-amendments--ความถูกต้องและสิทธิ์"></a>
#### ความถูกต้องและสิทธิ์

- เจ้าของเท่านั้นที่แก้ได้ ไม่ให้ผู้ดูแล/ผู้จัดการชุดเลขหรือผู้อ่านร่วมแก้แทน ไม่ต้องมี grant ออกเลขหรือชุดเลขเปิดอยู่เพื่อแก้หนังสือของตน
- ล็อก owner mutex ก่อนแถวหนังสือ เหมือนการออกเลขและการแนบ PDF ตรวจเจ้าของ/version อีกครั้งภายใต้ lock เปลี่ยนเนื้อหาและเพิ่ม version พร้อม `amended` audit ใน transaction เดียวกัน หาก audit ล้มเหลว rollback ข้อมูลและ version ทั้งคู่
- Audit เก็บ `actor_id`, UTC timestamp, ค่าก่อน/หลังครบฟิลด์เนื้อหา, previousVersion/version หน้า UI แสดงเวลาที่ Asia/Bangkok และเฉพาะค่าที่ต่าง การบันทึกค่าเดิมยังเพิ่ม version และเก็บประวัติว่าไม่มีการเปลี่ยนค่า
- ไม่เปลี่ยนเลขหรือหลักฐานคำขอเดิม `request_key`/`payload_hash` การ retry คำขอออกเลขเดิมยังคืนเลขเดิมพร้อมข้อมูลปัจจุบัน ไม่สร้างเลขหรือ audit ออกเลขใหม่
- เปลี่ยนลับเป็นไม่ลับโดยไม่มี PDF ทำให้ค้างไฟล์ กฎนี้ serialize กับการขอเลขผ่าน owner mutex คำขอปกติ/ย้อนหลังถัดไปถูกบล็อกจนแนบครบ ไม่มีการคืนเลข
- ใช้หน่วยงานรับเรื่องเดิมที่ปิดแล้วต่อได้ แต่เพิ่มหน่วยงานที่ปิดใหม่ไม่ได้ ตรวจหน่วยงานภายใต้ shared lock
- ผู้ที่อ่านหนังสือได้ไม่ได้รับ audit แม้เจ้าของเปลี่ยนจากลับเป็นเผยแพร่ จึงไม่เห็นค่าลับในประวัติก่อนเปลี่ยน กฎอ่าน/ค้นหา/ดาวน์โหลดเดิมใช้สถานะปัจจุบันบน server
- ประวัติ normalized legacy ยังอ่านอย่างเดียว เพราะยังไม่มี version/ประวัติแก้ไขและข้อมูลเนื้อหาครบแบบ issuance การเชื่อมข้อมูลจริงติดตาม T12/T13 ไม่แก้ raw หรือ reservations

<a id="local-document-amendments--การตรวจสอบและขอบเขต"></a>
#### การตรวจสอบและขอบเขต

เทสต์อยู่ `tests/amendments.spec.mjs` ใช้ Next.js พอร์ต 3112, MySQL สังเคราะห์ 3326 และ identity provider แยก Log อยู่ `.local/t09-e2e-server.log` ภาพมือถือ `.local/t09-amendment-mobile.png` ผลตรวจรับล่าสุดอยู่ [ticket T09](../tickets/Done-09-amendments-audit.md)

ตรวจรับ local และ QA อิสระผ่าน 13 พฤศจิกายน 2026:

- T09 browser/HTTP 13/13 และรันซ้ำหลังแก้ sibling key ของ editor/PDF ผ่าน 13/13 พร้อม browser console/pageerror ว่าง
- E2E ทั้งระบบ 65/65 (52 regression เดิมและ 13 T09)
- MySQL issuance rules 12/12 รวม concurrency/rollback/retry/วันเวลา/ปี และ production isolation 3/3
- lint/typecheck/build ผ่าน ตรวจภาพมือถือและคีย์บอร์ดแล้ว
- QA อิสระไม่เหลือ finding หลังแก้ validation วันที่ที่ไม่ใช่ string และเพิ่ม malformed-object HTTP regression

ครอบคลุมการแก้ครบฟิลด์และข้อมูลห้ามแก้, คำขอผิดรูปแบบ, สิทธิ์ owner/peer/outsider, ประวัติลับหลังเผยแพร่, concurrent edits/PDF, rollback audit, pending PDF และ owner-lock race, เลขย้อนหลัง, disabled recipients/grants, idempotent issuance replay, สองแท็บ มือถือ คีย์บอร์ด loading/error/reload และการแก้จากผลค้นหา

การเปิดจริงยังต้องผ่าน migration/cutover และบัญชีคณะของ T12/T13 ไม่เพิ่มนโยบายยกเลิกหรือสิทธิ์แก้แทนเจ้าของ

