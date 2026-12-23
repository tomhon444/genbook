# T12 mapping and acceptance review

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/t12-mapping-review.md](#t12-mapping-review)
- [docs/specs/t12-central-mapping-evidence.md](#t12-central-mapping-evidence)
- [docs/specs/t12-mapping-proposal-review.md](#t12-mapping-proposal-review)
- [docs/specs/t12-ac2-review.md](#t12-ac2-review)
- [docs/specs/t12-decision-review.md](#t12-decision-review)
- [docs/specs/t12-reference-names.md](#t12-reference-names)

<a id="t12-mapping-review"></a>

## t12-mapping-review.md

ต้นฉบับ: `docs/specs/t12-mapping-review.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-mapping-review--t12--ตารางตรวจรับ-mapping-และรายการผิดปกติ"></a>
### T12 — ตารางตรวจรับ mapping และรายการผิดปกติ

จัดทำ 13 พฤศจิกายน 2026 (Asia/Bangkok) · [Ticket T12](../tickets/12-legacy-migration.md) · [ผลซ้อมและแผน cutover](migration-preservation.md#local-legacy-migration)

สถานะ: **ร่างรอตรวจรับ** ช่องผู้รับรองที่ว่างไม่ได้หมายถึงอนุมัติ การทำตารางนี้ยังไม่เพิ่มเกณฑ์ผ่านจาก 3/6 และไม่ทำให้ข้อมูลจริงเข้าแอปหรือตั้งตัวนับ

อัปเดต 13 พฤศจิกายน 2026: [ตรวจเจาะปัญหา 55 รายการครบแล้ว](migration-investigations.md#t12-anomaly-investigation) เติมข้อเสนอพร้อมหลักฐานในตาราง A02–A07 ของชุดเฉพาะเครื่อง ทั้งหมดยังรอตรวจรับ ไม่เปลี่ยนค่าต้นทาง

ตรวจ [กลุ่มเลขซ้ำ 1,308 กลุ่ม](migration-investigations.md#t12-duplicate-investigation) และเติมข้อเสนอรายกลุ่มครบแล้วด้วย ผู้ใช้ยืนยันว่าไม่มี backup เพิ่ม ข้อเสนอเก็บข้อมูลที่กู้ไม่ได้แยกและกันเลขเดิมอยู่ในรายงานปัญหา 55 รายการ ยังไม่ใช่การรับรอง mapping/counter

ผู้ใช้ยืนยันแนวทางเก็บแยกเมื่อ 13 พฤศจิกายน 2026 แล้ว และ [ซ้อม preservation/reservation ผ่าน](migration-preservation.md#local-legacy-preservation) ช่องตรวจรับ mapping บัญชี/หน่วยงาน/ชุด/สิทธิ์ในชุดตารางนี้ยังคงรอ เพราะเป็นคนละการตัดสินใจกับนโยบายเก็บข้อมูลที่กู้ไม่ได้

รอบต่อจาก T09 เพิ่ม [ตัวตรวจ mapping และ promotion จาก preservation](migration-preservation.md#local-legacy-promotion) พร้อมแบบ JSON เฉพาะเครื่อง `.local/t12/mapping-78629b14-c361d059/` ตรวจพบเรื่องว่างอีก 1,845 รายการที่ไม่ผ่านเงื่อนไข metadata ของ importer ใหม่ ไม่แต่งเรื่องหรือทิ้งแถว ผู้ใช้ยังไม่ทราบความตรงกันของรหัสบัญชีคณะเดิม/ใหม่ จึงยังไม่กรอก approvals และคง 3/6

<a id="t12-mapping-review--ชุดตารางข้อมูลจริงสำหรับกรอกผลตรวจ"></a>
#### ชุดตารางข้อมูลจริงสำหรับกรอกผลตรวจ

สร้างจาก snapshot เดิมที่อนุญาตให้ซ้อม SHA-256 `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82` รายละเอียดรหัสบุคคลและรายการหนังสือเก็บเฉพาะ `.local/t12/review-78629b14-1bfc23be/` ซึ่งไม่เข้า Git เริ่มเปิด `README.md` ในโฟลเดอร์นี้แล้วกรอก Markdown แต่ละตารางได้โดยตรง

| ไฟล์ในชุดตรวจรับ | จำนวนแถว | สิ่งที่เตรียมให้แล้ว | ช่องที่ต้องกรอก |
|---|---:|---|---|
| 01-series.md | 155 | ชุดเดิม prefix ปี หน่วยงาน จำนวนประวัติ และข้อเสนอการจับคู่ | series_id ที่รับรอง เปิด/พัก ผู้รับรอง/วันที่ |
| 02-owners.md | 322 | user_request เดิม จำนวนประวัติ หน่วยงานที่พบ | staffId บัญชีคณะ หลักฐาน วิธีจัดการบัญชีเลิกใช้ ผู้รับรอง/วันที่ |
| 03-departments.md | 46 | user_dept เดิม จำนวนประวัติ | departmentId ณ วันออก หลักฐาน กรณียุบ/เปลี่ยนรหัส ผู้รับรอง/วันที่ |
| 04-duplicates.md | 1,308 กลุ่ม | ชุด/ปี/เลขหลัก/เลขแทรก และ source ID กับสถานะของทุกแถวในกลุ่ม | ผลพิจารณา หลักฐาน ผู้รับรอง/วันที่ |
| 05-anomalies.md | 55 รายการปัญหา | source ID ตาราง และข้อเท็จจริงของแต่ละปัญหา | ค่า mapping หรือแนวทางเก็บที่รับรอง หลักฐาน ผู้รับรอง/วันที่ |
| 06-counters.md | 492 ชุด/ปี | จำนวนประวัติ ยกเลิก เลขหลักสูงสุด และเลขถัดไปเชิงคำนวณ | mapping ชุด ยอดรอบสุดท้าย เลขถัดไปที่รับรอง ผู้รับรอง/วันที่ |

322 และ 46 รวมกลุ่มค่าว่าง/NULL ที่พบไว้สำหรับตรวจ ไม่ใช่จำนวนบุคลากรหรือหน่วยงานที่ยืนยันตัวตนแล้ว ปัญหา 55 รายการอาจอยู่บนหนังสือเดียวกัน และไม่รวมกลุ่มเลขซ้ำหรือชุด 00047 ห้ามรวมยอดนี้เป็นจำนวนหนังสือที่จะลบ

ตารางชุดเลขที่พบรวมประวัติ 171,504 แถว อีก 2 แถวอ้างชุดที่ไม่มีและแสดงใน A02 ส่วนตารางตัวนับ/ผู้ขอ/หน่วยงานรวม 171,506 แถวครบ เพื่อให้เห็นช่องว่างนี้ก่อนรับรอง mapping

สร้างชุดใหม่ได้ด้วยคำสั่งต่อไปนี้ จะอ่านไฟล์อย่างเดียว ไม่เชื่อม DB และสร้างโฟลเดอร์ใหม่เพื่อรักษาแบบที่กรอกแล้ว:

```powershell
node tools/migration/review-tables.mjs C:/Users/dench/Desktop/GenBookno_DB.sql.gz
```

<a id="t12-mapping-review--ตาราง-mapping-ระดับฟิลด์"></a>
#### ตาราง mapping ระดับฟิลด์

| รหัส | ต้นทาง | ปลายทาง / วิธีเก็บ | หลักฐานหรือการตรวจที่ต้องผ่าน | สถานะตรวจรับ | ผู้รับรอง / วันที่ |
|---|---|---|---|---|---|
| M01 | genbook.gen_book_id | source_id ร่วมกับ snapshot SHA | คง ID เดิมและเทียบทุกแถว ห้ามใช้เลขหนังสือแทน ID | กลไก local ผ่าน; รอรับรองข้อมูลจริง | — |
| M02 | genbook.bookdept → bookdept.bookdept_id | series_id จาก 01-series | ตรวจรหัส normalize/ศูนย์นำหน้า แยกชุดเดิมครบ ไม่จับคู่ด้วยหน่วยงานหรือประเภทอย่างเดียว | รอ 155 แถว | — |
| M03 | bookdept.book_number | prefix | ตรวจ prefix ตามชุด รวมประวัติการแก้ prefix; ห้ามใช้ genbook.book_number เป็น prefix | รอรับรองรายชุด | — |
| M04 | bookdept.book_year และข้อยกเว้นชุด 00006 | calendar / document_date ตาม T01 | calendar สำหรับกติกาปีปฏิทิน; 00006 อิงวันที่หนังสือ; ค่า b หรือว่างห้าม default เอง | กติกา T01 ยืนยัน; mapping รายชุดรอรับรอง | — |
| M05 | gen_book_year | number_year | คงปี พ.ศ. ของประวัติ ไม่คำนวณใหม่จากวัน import | รอรับรองรายชุด/ปี | — |
| M06 | genbook.book_number | main_number | คงเลขหลัก ตรวจจำนวนเต็มบวกและขอบเขตชนิดข้อมูล | local ตรวจผ่าน; รอข้อมูลจริง | — |
| M07 | book_number_insert | sub_number | ร่างใช้ NULL=0; ต้องรับรองความหมาย โดย raw คง NULL/0 เดิม | รอรับรองการ normalize | — |
| M08 | user_request | owner_id จาก 02-owners | ยืนยัน stable staffId กับบัญชีคณะ/T13 รวมผู้พ้นสภาพและรหัสขาด ไม่สร้างเจ้าของรวมอัตโนมัติ | รอ mapping | — |
| M09 | user_login | ผู้กรอกเดิมใน staging | เก็บแยกจากเจ้าของ ยังไม่มีฟิลด์ผู้กรอกเดิมบนหน้า metadata ขั้นต่ำ | เก็บ raw แล้ว; รอรับรองการแสดง/ประวัติ | — |
| M10 | user_dept | owner_department_id จาก 03-departments | หน่วยงาน ณ วันออก ไม่แทนด้วยหน่วยงานปัจจุบันของผู้ขอ | รอ mapping | — |
| M11 | secret | confidential | 0=false, 1=true เมื่อค่าตรง enum; ค่าอื่นหยุดตรวจแถวนั้น ไม่เปิดอ่านสาธารณะ | รอจัดการ A03 | — |
| M12 | publish | published | 0=false, 1=true; NULL/ค่าอื่นต้องมีผลพิจารณา explicit | รอจัดการ A03 | — |
| M13 | status_genbook | cancelled | n=false, c=true; เลขยกเลิกยังคงอยู่และรวมในการกันเลข | local ผ่าน; รอรับรองข้อมูลจริง | — |
| M14 | reason_cancel | raw staging | เก็บเหตุผลเดิมครบ ไม่ส่งให้ client ผ่าน history API ปัจจุบัน | เก็บ raw แล้ว; รอรับรองขอบเขตการอ่าน | — |
| M15 | date_request | document_date | ตรวจวันจริง รักษาวันหนังสือเดิม ไม่แทนด้วยวัน import | รอตรวจรับ | — |
| M16 | user_datetime / lastupdate | raw staging; ยังไม่แปลง UTC | ยืนยัน timezone runtime เดิมและจัดการค่าว่าง/ปีศูนย์ การมี SET time_zone ใน dump ไม่ใช่หลักฐาน timezone แอป | รอหลักฐานและ A05 | — |
| M17 | title | subject | คงข้อความ ตรวจ NULL/ว่าง/ความยาวก่อน normalized import ไม่มีเนื้อหาในตาราง review นี้ | พบเรื่องว่าง 1,845 แถวนอก restricted เดิม; รอวิธีรักษา/แสดงหรือ hold ที่รับรอง | — |
| M18 | genbook_inform | raw child rows; promotion ผู้รับยังไม่ implement | ตรวจ parent ทุกแถวและลำดับผู้รับ ห้ามทิ้ง orphan อัตโนมัติ | รอ A06 และ implementation | — |
| M19 | genbook_dept | raw child rows; promotion ปลายทางยังไม่ implement | ยืนยัน dept_status/รหัส/ข้อความปลายทางและความสัมพันธ์ | รอ A07 และ implementation | — |
| M20 | endorser_type / endorser | raw staging; promotion ผู้ลงนามยังไม่ implement | จับคู่ตำแหน่ง/บุคคลกับ reference ที่ตรวจรับ | รอ reference mapping | — |
| M21 | document_file / document_extension | raw staging; inventory ไฟล์แยก | ตรวจไฟล์มีจริง ชนิด/ความสัมพันธ์/สิทธิ์ ห้ามเปิด path เดิมเป็น URL หรือถือว่าชื่อไฟล์แปลว่ามี PDF | รอ inventory/T07 | — |
| M22 | ความลับ + สถานะ + ผลตรวจไฟล์ | pdf_pending | ไม่ลับ สถานะปกติ และยังไม่มี PDF ที่ยืนยันแล้วต้อง block เจ้าของ; ไม่ใช้ false เพียงเพื่อเดินเลขต่อ | local ผ่าน; รอตรวจไฟล์จริง | — |
| M23 | สิทธิ์ชุดเดิม | issuance_grants แยกจากสิทธิ์อ่าน | ตรวจผู้ใช้/ชุด/สถานะกับบัญชีที่รับรองแล้ว ไม่อนุมานจากการอ่านประวัติ | รอรายการสิทธิ์ | — |

<a id="t12-mapping-review--ตารางผลพิจารณาข้อมูลผิดปกติ"></a>
#### ตารางผลพิจารณาข้อมูลผิดปกติ

| รหัส | สิ่งที่พบจาก snapshot | จำนวน | แนวทางเสนอให้ตรวจรับ | สิ่งที่ต้องลงผลพิจารณา | สถานะ / ผู้รับรอง |
|---|---|---:|---|---|---|
| A01 | เลขซ้ำภายใต้ชุด normalize/ปี/หลัก/แทรก NULL=0 | 1,308 กลุ่ม / 1,324 แถวเกิน | เก็บ source ID และเลขเดิมทุกแถวใน archive แยก ไม่ renumber/dedupe | เหตุผลที่เกิดหรือหลักฐานที่มี การแสดงประวัติและการกันเลขของทั้งกลุ่ม ใน 04-duplicates | รอ / — |
| A02 | หนังสืออ้างชุดที่ไม่พบ | 2 แถว | พัก normalized import ของแถวที่ยังจับคู่ไม่ได้ | ชุดที่ถูกต้องพร้อมหลักฐาน หรือวิธีเก็บที่รับรองโดยยังไม่ให้สิทธิ์ออกเลข | รอ / — |
| A03 | status/secret/publish นอก enum ที่รู้จัก | 4 แถว | รักษา raw; ไม่แปลงเป็น nonsecret/published โดยปริยาย | ค่าแต่ละ flag ที่รับรองพร้อมหลักฐาน | รอ / — |
| A04 | ผู้ขอหรือหน่วยงานขาด | 4 แถว | ไม่เดาเจ้าของหรือสิทธิ์อ่าน | เจ้าของ/หน่วยงานจากหลักฐาน หรือแนวทางเก็บแบบจำกัดสิทธิ์ที่อนุมัติ | รอ / — |
| A05 | datetime ขาดหรือปีศูนย์ | 6 แถว | เก็บค่าต้นฉบับ ไม่ใส่เวลา import แทน | ความหมายเวลาที่อนุญาตให้แสดง และวิธีบันทึกไม่ทราบเวลา | รอ / — |
| A06 | genbook_inform อ้างหนังสือไม่พบ | 35 แถว | แยกตรวจ child; ไม่ลบหรือย้าย parent อัตโนมัติ | parent ที่รับรองหรือวิธีเก็บ orphan พร้อมหลักฐาน | รอ / — |
| A07 | genbook_dept อ้างหนังสือไม่พบ | 4 แถว | แยกตรวจ child; ไม่สร้างหนังสือปลอมเพื่อให้สัมพันธ์ผ่าน | parent ที่รับรองหรือวิธีเก็บ orphan พร้อมหลักฐาน | รอ / — |
| A08 | prefix/กติกาปีไม่ครบ | ชุด 00047 | คงพักชุดตาม T01 เก็บประวัติแยกจากสิทธิ์ออกเลข | mapping ประวัติและข้อมูลอ้างอิงที่ขาด; การเปิดชุดต้องรับรองต่างหาก | พักตาม T01 / mapping ยังรอ |
| A09 | รายการยกเลิกเดิม | 1,369 แถว | เป็นสถานะประวัติที่ต้องรักษา ไม่ถือว่าทุกแถวผิด; รวมเลขในการกันชน | ยอดยกเลิกรายชุด/ปีเทียบต้นทาง ไม่ reuse | รอรับรองยอด / — |
| A10 | เรื่องว่าง นอกแถว restricted เดิม | 1,845 แถว | เก็บ title เดิมครบ ไม่ใส่เรื่องแทนหรือสรุปว่าเป็นเลขจอง | รับรองการแสดงค่าว่าง หรือ hold ราย source ID; ไม่ให้เรื่องว่างทำเลขหลุดจาก reservation | รอ / — |

<a id="t12-mapping-review--ตารางตรวจสิทธิ์อ่านสำหรับข้อมูลจริง"></a>
#### ตารางตรวจสิทธิ์อ่านสำหรับข้อมูลจริง

| กรณี | ข้อมูลที่ต้องเลือกเป็นตัวอย่างหลัง mapping | ผลคาดหวังตาม T02 | source ID ตัวอย่าง / ผล HTTP-หน้าเว็บ | ผู้ตรวจ / วันที่ |
|---|---|---|---|---|
| P01 | เจ้าของอ่านประวัติตัวเอง | อ่านได้ รวมลับ/ไม่เผยแพร่ | — | — |
| P02 | ผู้อื่นในหน่วยงานเดียวกับหน่วยงานเจ้าของ ณ วันออก; ไม่ลับ/ไม่เผยแพร่ | อ่านได้ | — | — |
| P03 | ผู้อื่นข้ามหน่วยงาน; ไม่ลับ/ไม่เผยแพร่ | ไม่อยู่ในผลค้น; detail 404 | — | — |
| P04 | บุคลากรภายในคณะข้ามหน่วยงาน; ไม่ลับ/เผยแพร่ | อ่านได้ | — | — |
| P05 | ผู้อื่นอ่านหนังสือลับแม้ publish=1 | ไม่อยู่ในผลค้น; detail 404 | — | — |
| P06 | เจ้าของย้ายหน่วยงานแล้ว | เจ้าของยังอ่านได้; ผู้อื่นใช้หน่วยงานปัจจุบันของผู้อ่านเทียบหน่วยงานเดิมบนหนังสือ | — | — |
| P07 | มี grant ออกเลข แต่ไม่มีสิทธิ์อ่านเอกสาร | grant ไม่ทำให้เห็นประวัติเพิ่ม | — | — |
| P08 | ไม่เข้าสู่ระบบ | API 401; หน้า workspace ขอเข้าสู่ระบบ | — | — |

<a id="t12-mapping-review--ตารางลงนามก่อนซ้อม-normalized-import-จากข้อมูลจริง"></a>
#### ตารางลงนามก่อนซ้อม normalized import จากข้อมูลจริง

| เรื่องที่ต้องรับรอง | เงื่อนไขผ่าน | หลักฐาน / ผลพิจารณา | ผู้รับรอง / วันที่ | สถานะ |
|---|---|---|---|---|
| แหล่งข้อมูล | ระบุไฟล์/hash/วัน export และขอบเขต; รอบซ้อมแยกจากรอบตัดจริง | hash รอบซ้อมข้างต้น; รอบสุดท้ายยังไม่กำหนด | — | รอบซ้อมยืนยันแล้ว; รอบจริงรอ |
| ชุดเลขและปี | 155 แถวมี mapping/เปิดหรือพักที่รับรอง และ A02/A08 มีคำตอบ | — | — | รอ |
| เจ้าของ/หน่วยงาน/สิทธิ์ | ครอบคลุมทุกค่าต้นทาง รวมบัญชีเลิกใช้/ค่าว่าง/รายการสิทธิ์ | — | — | รอ |
| เลขซ้ำและข้อมูลขาด | 04-duplicates และ 05-anomalies มีผลพิจารณาครบ ไม่มีการเปลี่ยนเลขเงียบ ๆ | — | — | รอ |
| วันเวลาและข้อความ | วันที่/ความยาว/ค่าว่างผ่าน; timezone มีหลักฐานและวิธีจัดการเวลาที่ไม่ทราบ | — | — | รอ |
| ผู้รับ/ผู้ลงนาม/ไฟล์ | child/reference mapping พร้อม; inventory PDF และรายการค้างตรวจแล้ว | — | — | รอ |
| ตัวนับรายชุด/ปี | 492 scope ของรอบซ้อมกระทบยอดครบ; รอบสุดท้ายยืนยันอีกครั้ง รวมยกเลิกและเลขแทรก | — | — | รอ |
| หลักฐานอ่านและเดินเลข | P01–P08 จากข้อมูลจริงผ่าน; concurrent/retry เดินต่อยอดที่รับรองในฐานแยก | — | — | รอ |

เมื่อกรอกครบจึงนำผลไปทำ normalized mapping/promotion และซ้อมใหม่ในฐานแยก การตรวจรับตารางยังแยกจากการอนุมัติ production migration และวัน cutover ตามแผนเดิม


<a id="t12-central-mapping-evidence"></a>

## t12-central-mapping-evidence.md

ต้นฉบับ: `docs/specs/t12-central-mapping-evidence.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-central-mapping-evidence--t12--central-identity-mapping-evidence"></a>
### T12 — CENTRAL identity mapping evidence

Checked 19 November 2026 (Asia/Bangkok). This is read-only evidence for review, not approval of mapping, permissions, promotion, number counters or cutover.

<a id="t12-central-mapping-evidence--source-and-scope"></a>
#### Source and scope

The current native book snapshot is SHA-256 `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb`. It contains 172,131 main book records and 384,725 rows across the six core migration tables. Earlier T12 reports used snapshot `78629b14…` with 171,506 books; their counts must not be used to certify this snapshot.

A fresh source-bound review workbench was generated at `.local/t12/workbench-d5f97eb2-668b4dee/`. Existing approvals were not copied or overwritten. Native read APIs and the normalized migration importer are separate paths: being able to search the local native clone does not certify normalized migration readiness.

CENTRAL was queried through Ronaldo's existing Core read-only connector and SQL guard. Only referenced `STAFF_ID`, `DEPT_ID`, `ACTIVE` and department `DEPT_ID`, `STATUS` were selected. No passwords, names, login credentials, emails or broad personnel dump were queried. There were no source/target database writes or Ronaldo source changes.

The connector confirmed its read-only session flag and utf8mb4 results. Both CENTRAL reference tables use MyISAM, so the read-only transaction does **not** establish a consistent point-in-time snapshot. The evidence records collection times and must be rechecked before cutover.

<a id="t12-central-mapping-evidence--findings"></a>
#### Findings

| Owner reference result | Groups | Book records |
|---|---:|---:|
| Exact CENTRAL match, active | 224 | 135,391 |
| Exact CENTRAL match, not active | 94 | 36,731 |
| No exact CENTRAL match | 3 | 5 |
| Missing source owner | 1 | 4 |
| Ambiguous CENTRAL match | 0 | 0 |
| Total | 322 | 172,131 |

Inactive references remain historical identity evidence; they are not discarded or assigned to a replacement owner. Staff status alone does not establish valid login, an active department or number-series permission.

- The 46 historical department groups comprise 40 active exact matches, four inactive exact matches, one missing match and one missing source value.
- For 73 owner references, at least one recorded historical department differs from the current CENTRAL department. This is a discrepancy to review, not proof of a transfer or authority to rewrite historical departments.
- Current CENTRAL departments for the 318 uniquely matched owners comprise 312 active department matches and six inactive matches. Four owner groups remain unresolved. Current department status is retained separately on owners, actors and other staff references.
- There are 155 unique series references and two referenced series absent from `bookdept`. Prefix, year basis and enabled/held state still require review.
- `bookdept_user` contains 1,844 legacy permission rows; 37 lack one unique series reference in the audited source namespace. These are pending source evidence, not imported grants. Manager and numeric role tables do not create issuance grants.
- Source metadata checks report 1,860 empty subjects and six held books. The remaining 170,265 books await mapping; zero are currently ready for normalized promotion. The unreviewed workbench reports 2,389 blockers and 492 unmapped reservation scopes.

<a id="t12-central-mapping-evidence--private-artifacts-and-commands"></a>
#### Private artifacts and commands

Detailed source identifiers remain only under ignored `.local/t12/central-evidence-d5f97eb2-*/` directories. Each run creates exclusive files and never overwrites an earlier review:

The final packet for this round is `.local/t12/central-evidence-d5f97eb2-64ae62e7-reviewed/`. It retains the collected evidence unchanged and uses the final Markdown escaping for safe review. The earlier `d2d06057` packet predates the additional current-department evidence. Final evidence SHA-256: `c334440db80eabe3a06eb901129b43e0b83100d9bd5726df29d3a8591bb0cc61`.

- `evidence.json`: exact matches, status, current/historical department distinction, source references and source SHA.
- `summary.json`: aggregate counts, collection times, engines and evidence hash.
- `review-proposals.json`: identity candidates, series and legacy grant rows. All decisions remain pending and reviews are null; this is not an executable mapping file.
- `REVIEW.md`: owner exceptions, historical department matches and current/historical discrepancies for review.

```powershell
node tools/migration/prepare-workbench.mjs .local/legacy-import/native-d5f97eb2131c/source.sql.gz
node tools/migration/audit-central-mapping.mjs .local/legacy-import/native-d5f97eb2131c/source.sql.gz ../ronaldo-service
node --test tools/migration/identity-evidence.test.mjs tools/migration/audit-central-mapping.test.mjs
```

The audit requires `IDENTITY_PROVIDER=central` and a service source SHA matching the supplied snapshot. It uses the service's private existing configuration without printing credentials. Database collation comparisons are filtered back to exact identifiers; leading zeroes and source whitespace are never silently repaired.

<a id="t12-central-mapping-evidence--remaining-decisions"></a>
#### Remaining decisions

1. Review the missing owner references affecting five books and the four books without an owner; retain restricted records/reservations rather than inventing a replacement identity.
2. Confirm inactive identities and historical department evidence; never replace the recorded department with the current one automatically.
3. Review series definitions, missing series references and legacy permission rows separately from ownership and read access.
4. Decide the treatment of empty subjects and other source metadata, and finish the file/time checks.
5. Record genuine reviewer/date/evidence in the workbench's source-bound `mapping.json`, then run `migration:check` against the same snapshot before any local promotion rehearsal.

T12 remains **3/6**. This work does not import normalized history, seed counters, grant permissions, open issuance or approve production migration. Counter reconciliation, actual-data permission tests and approved cutover remain required.

<a id="t12-central-mapping-evidence--validation"></a>
#### Validation

The existing mapping/workbench suite plus the initial five identity tests passed 28 tests, including synthetic MySQL promotion rollback/replay. The final six identity tests and review-artifact regression passed seven tests. Lint and typecheck passed; targeted lint and the review regression passed again after escaping source Markdown/HTML. QA's current-department evidence and report-rendering findings were addressed. The actual CENTRAL run is evidence of referenced IDs/status only, not a password-login test or permission/cutover approval.


<a id="t12-mapping-proposal-review"></a>

## t12-mapping-proposal-review.md

ต้นฉบับ: `docs/specs/t12-mapping-proposal-review.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-mapping-proposal-review--t12--ข้อเสนอ-mapping-รอบตรวจรับ"></a>
### T12 — ข้อเสนอ mapping รอบตรวจรับ

สถานะต่อมา: ผู้ใช้ยืนยันข้อเสนอนี้แล้ว ผลซ้อมและคำรับรองจริงอยู่ใน [รายงานหลังรับรอง](migration-rehearsals.md#t12-confirmed-mapping-rehearsal) ข้อความและยอด readiness ด้านล่างคงไว้เป็นหลักฐานข้อเสนอก่อนรับรอง

จัดทำ 20 พฤศจิกายน 2569 (Asia/Bangkok) จาก snapshot ปัจจุบัน SHA-256 `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb` และ [หลักฐาน CENTRAL วันที่ 19 พฤศจิกายน](#t12-central-mapping-evidence) SHA-256 `c334440db80eabe3a06eb901129b43e0b83100d9bd5726df29d3a8591bb0cc61`

รอบนี้สร้างข้อเสนอที่ validator เดิมอ่านได้ พร้อมเหตุผลรายรหัส/รายหนังสือและพื้นตัวนับสำหรับตรวจรับ **ยังไม่มีคำรับรอง mapping** ไม่มีการเขียนฐาน นำเข้าประวัติ เพิ่มสิทธิ์ หรือเปิดออกเลข ข้อมูล CENTRAL เป็น MyISAM จึงยังต้องตรวจใหม่ก่อน cutover

<a id="t12-mapping-proposal-review--ข้อเสนอสำหรับผู้ตรวจรับ"></a>
#### ข้อเสนอสำหรับผู้ตรวจรับ

| กลุ่ม | เสนอจับคู่รหัสเดิมแบบ 1:1 | เสนอพักรหัส |
|---|---:|---:|
| เจ้าของ | 318 | 3 |
| หน่วยงานเดิมบนหนังสือ | 44 | 1 |
| ชุดเลข | 154 | 3 |

รหัสเจ้าของที่จับคู่ได้รวม active 224 และไม่ active 94 รหัส การเก็บประวัติของรหัสที่ไม่ active ไม่ได้เปิดบัญชีหรือให้สิทธิ์ออกเลข เจ้าของที่ไม่มีรหัสและหน่วยงานที่ว่างไม่มีรหัสปลายทางให้สร้างแทน จึงไม่รวมในยอด mapping ด้านบน แต่ยังรวมในการกระทบยอดหนังสือและ reservation

- คงหน่วยงาน ณ วันออกตามต้นฉบับ แม้หน่วยงานปัจจุบันใน CENTRAL ต่างกัน ไม่ย้ายประวัติไปหน่วยงานปัจจุบันอัตโนมัติ
- ชุดเลขที่มี prefix/กติกาปีครบจับคู่แยกกัน 154 ชุด: `00006` ใช้ปีจากวันที่หนังสือ อีก 153 ชุดใช้ปีปฏิทินตาม T01 ไม่รวมชุดที่ prefix คล้ายกัน
- พัก `00047` ซึ่ง prefix/ปีไม่ครบตามกติกาที่รับรองเดิม และพัก `00096`/`00097` ที่ไม่มี reference ต้นทาง ไม่สร้างชุดหรือสิทธิ์แทน
- เสนอเก็บหนังสือเรื่องว่าง 1,860 รายการแยกจากประวัติที่แอปอ่านได้ รักษาข้อความเดิมครบ ไม่เติมชื่อเรื่อง และคงกันเลขเดิมไว้ นี่เป็นข้อเสนอที่ยังต้องรับรอง
- คงเลขซ้ำทุก source ID ไม่ลบ/รวม/เปลี่ยนเลข เก็บวันที่ตามต้นฉบับ และให้ PDF ที่ยังไม่ยืนยันคงสถานะรอ
- สิทธิ์เดิมจาก `bookdept_user` และบทบาทจาก `userbook`/`userlevel` แยกจากการจับคู่เจ้าของ ไม่เพิ่ม grants ในรอบนี้

<a id="t12-mapping-proposal-review--ผลประเมินตามข้อเสนอ"></a>
#### ผลประเมินตามข้อเสนอ

| รายการ | จำนวน |
|---|---:|
| หนังสือต้นทางทั้งหมด | 172,131 |
| ผ่านเงื่อนไขเบื้องต้นตามข้อเสนอ | 170,257 |
| เสนอเก็บแยก รวมเหตุผลซ้ำแล้ว | 1,874 |
| พื้นตัวนับสำหรับตรวจรับ | 490 ชุด/ปี |
| Reservation scopes ทั้งหมด | 492 ชุด/ปี |
| History ที่ validator อนุญาตให้เขียนตอนนี้ | 0 |
| Counter scopes ที่ validator อนุญาตให้เขียนตอนนี้ | 0 |

เหตุผลการพักที่นับแยกอาจซ้อนในหนังสือเดียวกัน: เรื่องว่าง 1,860, restricted ต้นทาง 6, เจ้าของยังจับคู่ไม่ได้/ขาด 9, หน่วยงานยังจับคู่ไม่ได้/ขาด 12 และชุดเลขขาด 2 หนังสือ ยอดพักที่ไม่ซ้ำจริงคือ 1,874

พื้นเลขหลัก 490 ชุด/ปีคำนวณจาก reservation ทุก source ID ในชุดที่เสนอจับคู่ รวมหนังสือยกเลิก เลขซ้ำ เลขแทรก และหนังสือที่เสนอพัก อีกสอง scope ยังอยู่ใน namespace เดิมที่ไม่มี reference และไม่ถูกเปลี่ยนไปใช้ชุดอื่น พื้นเลขหลักเป็นเพียงค่าตรวจรับ ไม่ใช่ตัวจัดสรรเลขใหม่ การรับรองตัวนับเลขย่อย หรือการเขียน counter จริง

จำนวนผ่านเงื่อนไขเบื้องต้นไม่ใช่ผลนำเข้า ยังไม่รับรองรายละเอียด/ไฟล์/เวลา/สิทธิ์จริงหรือฐานปลายทาง ทั้ง manifest และ review รายแถวใน mapping ยังเป็น null; policies ยัง pending และตัวตรวจเดิมยังรายงาน 2,389 blockers

<a id="t12-mapping-proposal-review--ไฟล์เฉพาะเครื่อง"></a>
#### ไฟล์เฉพาะเครื่อง

ชุดข้อเสนอ: `.local/t12/proposal-d5f97eb2-1675f390/`

- `REVIEW.md`: สรุปข้อเสนอสำหรับตัดสินใจ
- `mapping.json`: schema เดิม พร้อม map/hold ที่เสนอ แต่ไม่มีผู้รับรอง
- `decisions.json`: เหตุผลรายรหัส ราย source ID นโยบายที่เสนอ และพื้นตัวนับพร้อม `previewOnly:true`/`approved:false`
- `summary.json`: ยอดรวมและ hash ของหลักฐาน
- `validation.json`: ผล `mappingPlan()` จริง พร้อม blockers และ readiness ที่ปิดอยู่

รหัสบุคคลและข้อมูลราย source ID อยู่เฉพาะไฟล์ Git-ignore ไม่คัดลอกขึ้น issue tracker และไม่เขียนทับ workbench/หลักฐานรอบก่อน

```powershell
node tools/migration/prepare-mapping-proposal.mjs .local/legacy-import/native-d5f97eb2131c/source.sql.gz .local/t12/central-evidence-d5f97eb2-64ae62e7-reviewed
node tools/migration/check-mapping.mjs .local/legacy-import/native-d5f97eb2131c/source.sql.gz .local/t12/proposal-d5f97eb2-1675f390/mapping.json
node --test tools/migration/mapping-proposal.test.mjs tools/migration/prepare-mapping-proposal.test.mjs
```

เครื่องมือสร้างโฟลเดอร์ใหม่ทุกครั้ง ตรวจ hash ของ evidence bytes เทียบ receipt และ snapshot, corroborate reference กับต้นฉบับ และปฏิเสธหลักฐานที่ถูกเปลี่ยน ไม่มีคำสั่งเชื่อม DB, promote, เพิ่ม grants หรือเปิด gate ในเครื่องมือนี้

<a id="t12-mapping-proposal-review--การตรวจสอบและงานถัดไป"></a>
#### การตรวจสอบและงานถัดไป

เทสต์ใหม่ 8/8 ผ่าน: exact/leading-zero IDs, inactive owner, historical department, missing/ambiguous identity, prefix/ปีที่ขาด, ชุด `00006`, source/evidence tampering, เรื่องว่าง/วันที่ผิด, reservation ของรายการพัก/ยกเลิก และ CLI ที่ไม่เขียนทับไฟล์เดิม ไม่แสดงรหัสบุคคล และไม่ยอมรับ receipt hash ผิด Lint/typecheck ผ่าน QA อิสระไม่พบ finding ในขอบเขตข้อเสนอ

ขั้นถัดไปคือให้ผู้ใช้รับรองหรือแก้ข้อเสนอด้านบน โดยเฉพาะวิธีเก็บเรื่องว่างและรายการที่จับคู่ไม่ได้ แล้วจึงบันทึก reviewer/date/evidence จริงและรันตัวตรวจซ้ำ ก่อนซ้อมนำเข้าในฐานแยก ไม่กรอกผู้รับรองแทนผู้ใช้จากคำสั่งให้เตรียมขั้นถัดไป

T12 คง **3/6** ไม่มีการอนุมัติ production migration หรือ cutover


<a id="t12-ac2-review"></a>

## t12-ac2-review.md

ต้นฉบับ: `docs/specs/t12-ac2-review.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-ac2-review--t12--ชุดตรวจรับ-ac2-ก่อนเปิดใช้งานจริง"></a>
### T12 — ชุดตรวจรับ AC2 ก่อนเปิดใช้งานจริง

23 พฤศจิกายน 2569 (Asia/Bangkok) · [T12](../tickets/12-legacy-migration.md) · [ผล AC4](migration-rehearsals.md#t12-http-rehearsal)

สถานะ: **เตรียมตรวจรับ ยังไม่ผ่าน AC2**; T12 คง 5/6 การซ้อม HTTP ใช้บัญชีและ grants จำลอง จึงไม่แทนสิทธิ์ใช้งานจริง รายงานนี้ไม่อนุมัติ production migration หรือ cutover

อัปเดต 24 พฤศจิกายน 2569: [เติมชื่อจากระบบเก่าลงชุดตรวจรับใหม่แล้ว](#t12-reference-names) ชื่อชุดเลขผ่าน 153/154 ชุด ประเภทผูกชุดได้ 130/154 และชื่อประเภท 4/4 อีก 1 ชื่อมีอักขระควบคุม/24 ชุดขาด parent reference ส่วนชื่อหน่วยงาน 44 รหัสยังไม่ได้ดึง เพราะ CENTRAL ไม่รองรับ TLS ไม่มีการ fallback เป็น plaintext หรือแทนชื่อย่อเป็นชื่อทางการ

<a id="t12-ac2-review--หลักฐานที่ใช้ได้แล้ว"></a>
#### หลักฐานที่ใช้ได้แล้ว

24 พฤศจิกายน 2569: สร้าง [รายการตรวจรับทีละกลุ่ม](#t12-decision-review) แล้ว ข้ออ้างอิง 202 รายการ/มีข้อยกเว้น 69 และสิทธิ์เดิม 1,844 แถวแบ่งเป็น 9 กลุ่มไม่ซ้ำแถว พร้อมตัวเลือก/ช่องผู้รับรองที่ยัง pending ไม่เปลี่ยนสิทธิ์หรือรับรอง AC2

- Snapshot SHA-256: `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb`
- Mapping/การเก็บแยกที่รับรอง: `.local/t12/approved-d5f97eb2-2697c184/` ประวัติ 170,257/เก็บแยก 1,874 จากต้นทาง 172,131 รายการ
- CENTRAL evidence วันที่ 19 พฤศจิกายน: `.local/t12/central-evidence-d5f97eb2-64ae62e7-reviewed/` SHA-256 `c334440db80eabe3a06eb901129b43e0b83100d9bd5726df29d3a8591bb0cc61` เป็นหลักฐานรหัส/สถานะ ไม่มีชื่อหน่วยงานทางการ และตาราง MyISAM ไม่ให้ consistent snapshot ต้องตรวจซ้ำก่อน cutover
- ชุดเลขที่ map 154 ชุด และหน่วยงานที่ map 44 รหัส โดยมี 43 รหัสที่ใช้ในประวัตินำเข้า ชื่อใน targets เดิมเป็น `T12 rehearsal` ไม่ใช่ชื่อที่รับรองสำหรับเปิดจริง
- `bookdept_user` ปัจจุบันมี 1,844 แถวสิทธิ์เดิม ต้องตรวจรับแยกจากเจ้าของหนังสือและสิทธิ์อ่าน ไม่สร้างสิทธิ์จากบทบาท `userbook`/`userlevel`/`user_tb` แทน

<a id="t12-ac2-review--ชุดตรวจรับที่สร้างแล้ว"></a>
#### ชุดตรวจรับที่สร้างแล้ว

เครื่องมือ `tools/migration/prepare-ac2-review.mjs` สร้างชุดใหม่ `.local/t12/ac2-d5f97eb2-7e321dd9/` แบบ exclusive ไม่เขียนทับรอบก่อน ตรวจ hash ของ snapshot/mapping/targets/evidence receipt และเทียบ grant/group กับ native source ก่อนสร้างไฟล์ โดยไม่เชื่อม DB หรือเครือข่าย

| ไฟล์ส่วนตัว | ใช้ตรวจรับ |
|---|---|
| `REVIEW.md` | ภาพรวมและสิ่งที่ต้องตัดสินใจ |
| `REFERENCES.md`, `references.json` | ชื่อชุดเลข 154 ชุด ประเภท 4 รายการ หน่วยงาน 44 รหัส; source candidates/aliases แยกจากช่องชื่อจริงที่ยังว่าง |
| `grants-review.json` | สิทธิ์เดิมครบ 1,844 แถว พร้อมรหัสต้นทาง/ปลายทาง สถานะ CENTRAL และเหตุผลให้ตรวจ ทุกแถวยัง pending/disabled |
| `attachments-inventory.json` | Inventory references ของ snapshot ปัจจุบัน ไม่คัดลอกผลเก่าหรือผลตัวอย่างมาเป็นการรับรองทั้งหมด |
| `time-review.json` | ค่าที่หาย/คุณภาพข้อความเวลา raw เทียบ history และคำรับรองเฉพาะการแสดงเวลา |
| `acceptance.json` | แยกคำตัดสินแต่ละหมวด; accepted เฉพาะ time-display-policy |
| `manifest.json` | Hash ของ inputs/outputs และ reference/hash ของ receipt คำตอบจริง |

คำสั่งที่รันสำเร็จ:

```powershell
npm.cmd run migration:review:ac2 -- .local/legacy-import/native-d5f97eb2131c/source.sql.gz .local/t12/approved-d5f97eb2-2697c184/mapping.json .local/t12/approved-d5f97eb2-2697c184/targets.json .local/t12/central-evidence-d5f97eb2-64ae62e7-reviewed --time-display-approval .local/t12/time-display-d5f97eb2-utf8-20261123/approval.json
```

Grant review พบ 37 แถวไม่มีชุดต้นทางที่ตรงหนึ่ง reference/ยังไม่มี mapping ชุด, 572 แถว staff ไม่ active, 423 แถวไม่มี approved historical-owner mapping และ 23 แถวหน่วยงานปัจจุบันของ staff ไม่ active จำนวนเหตุผลซ้อนกันได้ ไม่ใช่ยอดที่นำมาบวกเป็นจำนวนบุคคลหรือจำนวนสิทธิ์ที่ต้องเพิกถอน

`bookdept_user.dept_id` เป็น NULL ทั้ง 1,844 แถว จึงแสดง source-department-unresolved ไม่ใช้ค่าว่างนี้เป็นเหตุเพิกถอนสิทธิ์เดิมหรือเลือกหน่วยงานแทนเอง ส่วน staff ที่ไม่มี mapping เจ้าของประวัติไม่ใช่ข้อพิสูจน์ว่าเข้าสู่ระบบไม่ได้ ต้องตรวจรับตัวตน/สิทธิ์ปัจจุบันแยก

ประวัติที่นำเข้า 166,269 รายการยัง PDF-pending ตามนโยบายเดิม Inventory ของ history มี pending reference 167,126, missing 3,129 และ invalid 2; ฝั่งเก็บแยกมี pending reference 1,766 และ missing 108 ตัวเลข reference ไม่เท่ากับ PDF-pending เพราะพิจารณาความลับ/ยกเลิกแยกกัน ไม่ล้าง pending เพื่อให้เจ้าของออกเลขผ่าน

เวลาที่ไม่ทราบมี raw 6 รายการ และอยู่ใน history ที่นำเข้า 2 รายการ คง source ID/ค่าต้นฉบับครบ `historical-timezone=pending` ใน acceptance หมายถึงหลักฐาน timezone จริงยังไม่ทราบ ไม่ใช่ให้รับรองแนวทางแสดงเวลาซ้ำ และไม่จำเป็นต้องแปลงเป็น instant เพื่อรับรองแนวทางเก็บข้อความเดิม

<a id="t12-ac2-review--inventory-ไฟล์ของ-snapshot-ปัจจุบัน"></a>
#### Inventory ไฟล์ของ snapshot ปัจจุบัน

สร้างแบบ offline ด้วยเครื่องมือเดิม ไม่เชื่อมเซิร์ฟเวอร์ไฟล์และไม่ดาวน์โหลด:

```powershell
node tools/migration/attachments.mjs inventory .local/legacy-import/native-d5f97eb2131c/source.sql.gz .local/legacy-import/attachments-d5f97eb2-ac2-20261123
```

ผล ณ ขั้นสร้าง inventory ก่อนดาวน์โหลด:

| รายการ | จำนวน |
|---|---:|
| หนังสือทั้งหมด | 172,131 |
| หนังสือที่มี reference ไฟล์รูปแบบผ่านและรอตรวจ bytes | 168,892 |
| path ไฟล์ที่อ้างถึงไม่ซ้ำ | 168,884 |
| หนังสือไม่มี file reference | 3,237 |
| หนังสือมี file reference ไม่ผ่านรูปแบบ | 2 |
| ไฟล์ที่พยายามดาวน์โหลดในรอบนี้ | 0 |
| หนังสือที่ยืนยัน PDF bytes จากรอบนี้ | 0 |

Inventory SHA-256: `e8ed5d8bbeb1b09993ffd9aaa2a8d38751df17a16a9a35cae78ec0c34008f661` รายงานอยู่ `.local/legacy-import/attachments-d5f97eb2-ac2-20261123/{inventory.json,summary.json}`

จำนวนหนังสือที่อ้างไฟล์กับจำนวน path ไม่ใช่จำนวนเดียวกัน และ reference รูปแบบผ่านยังไม่พิสูจน์ว่ามีไฟล์จริง/เป็น PDF ที่อ่านได้/เป็นไฟล์ของหนังสือนั้น Archive เดิม `attachments-78629b14` ผูกกับ snapshot เก่า จึงไม่นำผลดาวน์โหลดเดิมมารับรอง snapshot ปัจจุบันโดยอัตโนมัติ ต้องตรวจการจับคู่และ content hash แยกก่อนใช้ซ้ำ

<a id="t12-ac2-review--ผลตัวอย่างไฟล์ปัจจุบัน"></a>
##### ผลตัวอย่างไฟล์ปัจจุบัน

รัน `download` แบบจำกัด 3 ไฟล์ผ่าน HTTPS เดิมโดยไม่ลดการตรวจ certificate/TLS สำเร็จ 3 ไฟล์ไม่ซ้ำ รวม 368,696 bytes / 4 หน้า ตรวจ source ID/path กับ inventory, SHA-256/ขนาดกับ journal และ parse ด้วย `pdf-lib` ผ่าน เก็บหลักฐานเฉพาะเครื่องที่ `.local/legacy-import/attachments-d5f97eb2-ac2-20261123/sample-verification.json`

รอบแรกใน sandbox ได้ `EACCES`; หลังรันผ่านสิทธิ์เครือข่ายดาวน์โหลดได้ 3 ไฟล์ `summary.json` ล่าสุดจึงมี downloaded documents 3, pending 168,888 และ failed 1 ที่เป็นผล sandbox ค้างจากอีก source ID ไม่ใช่หลักฐานว่าเซิร์ฟเวอร์ตอบว่าไฟล์หาย ไม่ดาวน์โหลดเพิ่มเพื่ออ้างความครบถ้วนจากตัวอย่าง

ผล parse นี้ไม่ตรวจเนื้อหาที่มองเห็นหรือรับรองความสัมพันธ์ทางธุรกิจของไฟล์กับหนังสือ ยังไม่เปิด download API หรือเปลี่ยน `pdf_pending` ในฐานแอป และไม่แทนการตรวจ PDF ทั้งหมด

<a id="t12-ac2-review--เวลาเดิม"></a>
#### เวลาเดิม

ตรวจ source local แบบอ่านอย่างเดียว ไม่ execute PHP:

- `application/config/config.php:332` ใช้ `time_reference = 'local'` แต่ไม่ระบุ named timezone
- `application/models/genbook/genbook_model.php:370–371` ใช้ `date("Y-m-d H:i:s")` และบางเส้นทางบันทึก/แก้ไขที่ 493–494, 515–516 กำหนด timestamp ทั้งสองช่อง ส่วน 631 กำหนด lastupdate
- ไม่พบการตั้ง timezone ชัดเจนใน application/index ที่ตรวจ การตั้ง export SQL `time_zone='+00:00'` ไม่พิสูจน์ความหมาย DATETIME เดิม และ source ปัจจุบันไม่พิสูจน์ runtime ทุกช่วงประวัติ

จึงคง timestamp เป็นข้อความต้นฉบับและ `timestampTimeZone=unverified` ตาม implementation เดิม ไม่ตีความ `user_datetime` เป็นเวลาออกเลขที่แก้ไม่ได้สำหรับประวัติทั้งหมด ไม่ใช้ lastupdate/เวลา import แทนเวลาที่หาย

ผู้ใช้รับรองแนวทางแสดงเวลาเมื่อ 23 พฤศจิกายน 2569 ด้วยคำตอบจริงว่า “แสดงข้อความเวลาเดิมพร้อมระบุว่ายังไม่ยืนยันเขตเวลา และคงค่าที่หายเป็นไม่ทราบ (แนะนำ)” บันทึก receipt UTF-8 ที่ผูก source SHA/mapping fingerprint ใน `.local/t12/time-display-d5f97eb2-utf8-20261123/approval.json` ผู้รับรองระบุเป็น `user (explicit conversation confirmation)` ไม่สมมติชื่อบุคลากร คำรับรองมีขอบเขตเฉพาะการแสดงเวลา ไม่ยืนยัน timezone จริง ไม่ให้สิทธิ์หรืออนุมัติ cutover

Receipt รอบแรก `time-display-d5f97eb2-222f737a` มีคำตอบภาษาไทยเสียรูปจาก native stdin encoding ของ PowerShell ตัวตรวจปฏิเสธก่อนสร้าง packet เก็บไฟล์นั้นเป็นหลักฐานที่ไม่ผ่านเท่านั้น สร้าง receipt UTF-8 ใหม่โดยไม่ผ่อนตัวตรวจ และ QA ตรวจคำตอบ/hash ของไฟล์ใหม่ตรงแล้ว

<a id="t12-ac2-review--เงื่อนไขตรวจรับที่ยังต้องมีคำตัดสินจริง"></a>
#### เงื่อนไขตรวจรับที่ยังต้องมีคำตัดสินจริง

| หมวด | เงื่อนไขที่ตรวจซ้ำได้ | สถานะ |
|---|---|---|
| แหล่งข้อมูลรอบสุดท้าย | ระบุวัน export/ขอบเขต/hash และผู้รับรอง แยกรอบซ้อมจากรอบตัดจริง | รอ |
| ชื่ออ้างอิง | ตรวจชื่อชุด/ประเภท/หน่วยงานรายรหัส พร้อมหลักฐานชื่อทางการ ไม่ใช้ alias หรือ placeholder แทนโดยเงียบ | รอ |
| สิทธิ์ชุดเลข | ตัดสินใจทุกแถวสิทธิ์เดิมและข้อยกเว้นโดยผู้รับผิดชอบ ตรวจ active/หน่วยงาน/ชุดที่พัก/รหัสไม่ตรง ไม่อนุมานสิทธิ์จากการมีประวัติ | รอ |
| ไฟล์ | ตรวจ bytes/ความสัมพันธ์/สิทธิ์ไฟล์ และรับรองวิธีจัดการไม่มีไฟล์/ไฟล์เสีย/ตรวจไม่ได้ รายการที่ยังไม่ยืนยันคง pending และกฎ block เจ้าของตามเดิม | รอ |
| การแสดงเวลาเดิม | เก็บ/แสดงข้อความเดิมพร้อมระบุยังไม่ยืนยันเขตเวลา และคงค่าที่หายเป็นไม่ทราบ ไม่แต่ง instant ทดแทน | ผู้ใช้รับรองแล้ว 23 พฤศจิกายน |
| หลักฐาน timezone จริง | หากจะแปลง datetime เก่าเป็น instant ต้องมีหลักฐานใหม่และตรวจรับแยก ระหว่างนี้คง unverified | ยังไม่ทราบ; ไม่แปลง |
| บัญชีและสิทธิ์ปัจจุบัน | ตรวจข้อมูลบุคคลจริง/สิทธิ์จริงร่วมกับ T13 ก่อนเปิดใช้ ไม่ใช้ผลบัญชีจำลองจาก AC4 | รอ |

ทุกคำรับรองต้องระบุผู้รับรอง วันที่ และหลักฐานจริง ผูกกับ snapshot/mapping ชุดเดียวกัน การแก้ไฟล์ข้อเสนอไม่ใช่การนำเข้าหรือเปิดสิทธิ์

<a id="t12-ac2-review--การตรวจสอบ"></a>
#### การตรวจสอบ

- Actual-source AC2 packet CLI: exit 0; QA เทียบ hash outputs ทั้ง 8 ไฟล์กับ manifest และตรวจ source/grants/receipt/inventory ผ่าน
- `npm.cmd run test:migration:ac2`: 5/5 รวมการปฏิเสธคำตอบภาษาไทยที่ถูกแปลงเป็น `?`
- Identity evidence/mapping proposal/attachment regression: 27/27
- Lint/typecheck ผ่าน QA อิสระไม่มี finding ค้างที่ขวางงานเตรียมชุดนี้
- ไม่มี DB writes/grants ใหม่ ไม่มีการเปิด gate ไม่มีการอนุมัติ AC2 หรือ production และไม่ได้อัปเดต GitHub


<a id="t12-decision-review"></a>

## t12-decision-review.md

ต้นฉบับ: `docs/specs/t12-decision-review.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-decision-review--t12--รายการตรวจรับ-ac2-ทีละกลุ่ม"></a>
### T12 — รายการตรวจรับ AC2 ทีละกลุ่ม

24 พฤศจิกายน 2569 (Asia/Bangkok) · [ชุด AC2](#t12-ac2-review) · [ชื่อจากระบบเดิม](#t12-reference-names)

เตรียมรายการและตัวเลือกตรวจรับแบบ offline แล้ว ทุกคำตัดสินยัง pending และไม่มีผู้รับรองที่แต่งขึ้น T12 คง 5/6 ไม่รับรอง AC2/สิทธิ์จริง/cutover

<a id="t12-decision-review--ชุดส่วนตัว"></a>
#### ชุดส่วนตัว

`.local/t12/decision-review-d5f97eb2-ab47693c/` ผูก snapshot SHA-256 `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb` กับ AC2 `.local/t12/ac2-d5f97eb2-7e321dd9/` และ names `.local/t12/reference-names-d5f97eb2-ded2a4ae/` ชุด `acf2562e` เป็นรอบก่อนแยกช่องตรวจชื่อ/ประเภท ให้ใช้ชุดใหม่ที่ระบุข้างต้น

- `REVIEW.md`: ข้อยกเว้นรายรหัส พร้อมตัวเลือกและลำดับตรวจ
- `reference-decisions.json`: ชื่อชุด 154 / หน่วยงาน 44 / ประเภท 4 รวม 202 รายการ แม้เติมชื่อแล้วก็ยังต้องตรวจรับ
- `grant-decisions.json`: สิทธิ์ครบ 1,844 แถว คงรหัสและสถานะเดิม พร้อมกลุ่มแบบไม่ซ้ำแถวและช่อง currentReview ที่ยังว่าง
- `summary.json`, `manifest.json`: ยอดรวมและ hash ของผลลัพธ์/ชุดต้นทาง

รายละเอียดตัวตนอยู่เฉพาะชุดส่วนตัวที่ git ignore ไม่คัดลงเอกสารหรือ GitHub

<a id="t12-decision-review--ลำดับตรวจ"></a>
#### ลำดับตรวจ

ตรวจหลักฐานข้อยกเว้น 25 ชุดต่อแล้ว ดู [ผลตรวจชื่อและประเภท](migration-investigations.md#t12-reference-investigation): พบ TAB ต่อท้าย 1 ชุด และ parent หาย 21 รหัสกระทบประเภท 24 ชุด ผู้ใช้รับรองชื่อ display-only ชุด 00069 แล้ว บันทึกคำตอบใน receipt แยกตามลิงก์ ไม่แก้ packet ตั้งต้น ประเภท 24 ชุดยัง pending

| ขั้น | สิ่งที่ต้องตรวจ | จำนวน | ตัวเลือกสำหรับผู้รับรอง |
|---|---|---:|---|
| 1 | ชื่อชุดมีอักขระควบคุม | 1 ชุด | ระบุชื่อแสดงผลที่มีหลักฐาน หรือพักรอหลักฐาน; คง prefix ต้นฉบับ |
| 2 | ชุดขาด parent reference สำหรับประเภท | 24 ชุด | หาหลักฐานประเภท/ความสัมพันธ์ หรือพัก; ไม่เดาจาก prefix |
| 3 | ชื่อหน่วยงานยังไม่ได้ query | 44 รหัส | ช่องทาง CENTRAL เข้ารหัส หรือ export ที่ตรวจที่มาได้; ไม่ใช้ชื่อย่อแทนชื่อทางการ |
| 4 | สิทธิ์เดิม | 1,844 แถว | เสนอคงหลังตรวจตัวตน/ชุดเลขปัจจุบัน, เสนอไม่ย้ายพร้อมเหตุผลที่รับรอง หรือพัก |

รวมข้ออ้างอิงที่มีข้อยกเว้น 69 รายการ การพักหรือเสนอชื่อในชุดนี้ยังไม่แก้ข้อมูลแอป/สถานะชุดเลข

<a id="t12-decision-review--กลุ่มสิทธิ์แบบไม่ซ้ำแถว"></a>
#### กลุ่มสิทธิ์แบบไม่ซ้ำแถว

ทุกแถวมี `source-department-unresolved` เพราะ source dept เป็น NULL ไม่ใช่เหตุถอนสิทธิ์ ตารางแสดงเหตุผลเพิ่มเติม กลุ่มใช้จัดลำดับตรวจ ต้องตัดสินใจแต่ละแถวพร้อมหลักฐานปัจจุบัน

| เหตุผลเพิ่มเติม | แถว |
|---|---:|
| ไม่มี | 1,047 |
| ชุดต้นทางหาย / mapping ชุดพักหรือขาด | 18 |
| ชุดต้นทางหาย / mapping ชุดพักหรือขาด + staff inactive | 10 |
| ชุดต้นทางหาย / mapping ชุดพักหรือขาด + owner mapping ขาด + staff inactive | 7 |
| ชุดต้นทางหาย / mapping ชุดพักหรือขาด + owner mapping ขาด | 2 |
| staff inactive | 323 |
| owner mapping ขาด | 205 |
| owner mapping ขาด + staff inactive | 209 |
| หน่วยงานปัจจุบัน inactive + staff inactive | 23 |
| รวม | 1,844 |

ยอดรายเหตุผลซ้อนกันได้: ชุดมีปัญหา 37 / staff inactive 572 / owner mapping ขาด 423 / หน่วยงานปัจจุบัน inactive 23 การไม่มี mapping เจ้าของประวัติไม่พิสูจน์ว่า login ไม่ได้ และกลุ่มไม่มีเหตุผลเพิ่มเติมก็ยังไม่ใช่สิทธิ์ที่รับรองแล้ว

<a id="t12-decision-review--บันทึกคำตัดสิน"></a>
#### บันทึกคำตัดสิน

เก็บ packet เดิมไว้ ส่งคำตอบแยกโดยระบุ sourceSha256, inputPacketManifestSha256, namesManifestSha256 และ itemId ของแต่ละรายการ พร้อมตัวเลือก เหตุผล ผู้รับรอง วันเวลา และหลักฐานจริง ชื่อ/ประเภทต้องระบุ field (`displayName` หรือ `documentType`) และรับรองแต่ละ fieldReviews แยกกัน การยืนยันชื่อไม่ยืนยันประเภท หากเปลี่ยนค่าระบุ proposedValue ด้วย ตัวเลือกทั้งหมดเป็นข้อเสนอสำหรับตรวจรับ ไม่ใช่ config เปิดสิทธิ์

ยังไม่มีตัว apply คำตอบจากชุดนี้เข้าฐาน ต้องตรวจหลักฐานและผูกคำรับรองก่อนขั้น implementation ถัดไป ข้อกำหนดไฟล์/ข้อมูลรอบสุดท้ายและบัญชีจริง T13 ยังต้องตรวจรับตาม AC2 เดิม

<a id="t12-decision-review--ทำซ้ำและการตรวจสอบ"></a>
#### ทำซ้ำและการตรวจสอบ

```powershell
npm.cmd run migration:review:decisions -- .local/t12/ac2-d5f97eb2-7e321dd9 .local/t12/reference-names-d5f97eb2-ded2a4ae
node --test tools/migration/decision-review.test.mjs tools/migration/reference-names.test.mjs tools/migration/ac2-review.test.mjs
```

เครื่องมือตรวจ hash AC2 ทั้ง 8 ไฟล์และ names ทั้ง 5 ไฟล์ ตรวจ binding ของ source/mapping/targets/grants และสร้าง reference/exception ที่คาดหมายซ้ำก่อนเขียนชุดใหม่แบบ exclusive ทุกแถวยังคง pending/disabled ไม่มี DB/เครือข่าย/grants/gate writes

ชุดจริงสร้างสำเร็จ เทสต์ 16/16, lint และ typecheck ผ่าน QA อิสระไม่พบ Critical/High/Medium และปรับช่องคำตอบชื่อ/ประเภทแยก field ตามข้อเสนอ usability แล้ว ไม่ได้อัปเดต GitHub


<a id="t12-reference-names"></a>

## t12-reference-names.md

ต้นฉบับ: `docs/specs/t12-reference-names.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-reference-names--t12--เติมชื่ออ้างอิงจากระบบเก่า"></a>
### T12 — เติมชื่ออ้างอิงจากระบบเก่า

24 พฤศจิกายน 2569 (Asia/Bangkok) · [ชุดตรวจรับ AC2](#t12-ac2-review)

ผู้ใช้ให้ใช้ชื่อจากแหล่งเดียวกับระบบเก่าและสั่งดำเนินการแล้ว รอบนี้เติมข้อมูลลงชุดตรวจรับใหม่ ไม่แก้ฐานที่เว็บใช้ ไม่เปิดสิทธิ์ และไม่อนุมัติ AC2/cutover เพิ่ม

<a id="t12-reference-names--แหล่งชื่อที่ตรวจจากโค้ดเดิม"></a>
#### แหล่งชื่อที่ตรวจจากโค้ดเดิม

- ตัวเลือกชุดเลขและชื่อหนังสือที่ใช้ในหน้าขอเลขมาจาก `bookdept.book_number` โดยตรง (`application/controllers/genbook.php:719,728,1095`) จึงใช้ค่า `sourceCandidate.provenance.originalPrefix` ที่ผูก snapshot เดิม ไม่แทนด้วย `sub_dept` หรือ `alias_dept` ซึ่งเป็นบริบท/ชื่อเรียกที่แก้ได้
- ประเภทมาจาก `typebook.typebook` ผ่าน `bookdept.book_idbook → book.typebook_idtypebook`
- ชื่อหน่วยงานเต็มมาจาก `CENTRAL.DEPT.DEPT_NAME_TH` จับคู่ `DEPT_ID` (`application/models/central/dept_model.php:14`) คงรหัสหน่วยงานบนประวัติเดิม ไม่ใช้ชื่อปัจจุบันย้ายรหัสย้อนหลัง
- หน้าที่ตรวจใน `book`/`genbook` ตรวจ session `logged_in` ก่อนใช้งาน จึงไม่ถือว่ามีหน้าอ้างอิง HTTPS สาธารณะให้อ่านชื่อแทนการเชื่อมฐานได้โดยไม่เข้าสู่ระบบ

<a id="t12-reference-names--ผลข้อมูลจริง"></a>
#### ผลข้อมูลจริง

ตรวจหลักฐานต่อ 24 พฤศจิกายน 2569: [ผลข้อยกเว้นชื่อ/ประเภท](migration-investigations.md#t12-reference-investigation) ยืนยันชื่อผิดปกติเป็น TAB ท้ายข้อความ และ 24 ชุดอ้าง parent ที่หาย 21 รหัส ยังไม่เปลี่ยน display name/prefix หรือรับรองประเภท

ชุดตั้งต้น: `.local/t12/ac2-d5f97eb2-7e321dd9/` Source SHA-256 `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb`

ชุดผลลัพธ์ใหม่: `.local/t12/reference-names-d5f97eb2-ded2a4ae/` ตรวจ hash ทั้ง 8 ไฟล์ของชุดตั้งต้นก่อนสร้างผลใหม่ ไม่เขียนทับชุดเก่า

| รายการ | ผล |
|---|---:|
| ชื่อชุดเลขที่เติมได้จากข้อความเดิม | 153 / 154 |
| ประเภทที่ผูกกับชุดเลขและเติมได้ | 130 / 154 |
| ชื่อประเภทจากตารางประเภทโดยตรง | 4 / 4 |
| ชื่อหน่วยงานเต็มที่ดึงได้ | 0 / 44; ยังไม่ได้ query ข้อมูลชื่อ |

ข้อยกเว้นจาก snapshot:

- ชุด `00069` มีอักขระควบคุมใน prefix/ข้อความชื่อเดิม จึงเก็บค่าต้นฉบับใน provenance แต่ไม่คัดลอกเป็น display name ที่ผ่านการตรวจ ไม่ลบอักขระหรือแก้ prefix ให้เอง
- 24 ชุดไม่มี parent reference ที่ใช้จับคู่ประเภทใน source จึงคงประเภทว่างและระบุข้อยกเว้น ไม่เดาประเภทจาก prefix หรือจากชุดข้างเคียง การมีชื่อประเภทครบ 4 รายการไม่ได้แปลว่าผูกประเภทได้ครบทุกชุด
- รายละเอียดรหัสและช่องที่มีปัญหาอยู่ใน `exceptions.json` และ `REFERENCES.md` ภายในชุดส่วนตัว

<a id="t12-reference-names--ผลการเข้าถึง-central"></a>
#### ผลการเข้าถึง CENTRAL

รัน collector แบบอ่านอย่างเดียวและบังคับ TLS พร้อม certificate/hostname verification ผ่านสิทธิ์เครือข่ายแล้ว ได้ `HANDSHAKE_NO_SSL_SUPPORT` ก่อนอ่านชื่อ ไม่ retry แบบ plaintext และไม่ใช้ connector เก่าที่ไม่บังคับ TLS เป็นทางเลี่ยง ตามขอบเขต [ADR 0003](../adr/0003-live-central-and-genbook-cutover.md)

จึงสร้างผลส่วน local ด้วย:

```powershell
npm.cmd run migration:review:names -- .local/t12/ac2-d5f97eb2-7e321dd9 --offline --department-blocker TLS_NOT_AVAILABLE
```

`central-names.json` ระบุ `departmentCollection.status=not-collected` และเหตุผลเป็น operator-reported จาก probe แยก ไม่อ้างว่า query แล้วไม่พบ 44 หน่วยงาน ชื่อย่อที่มีใน snapshot ยังเป็นบริบท ไม่ถูกเปลี่ยนเป็นชื่อทางการ

เมื่อมีช่องทาง TLS ที่ใช้งานได้ ใช้:

```powershell
npm.cmd run migration:review:names -- .local/t12/ac2-d5f97eb2-7e321dd9 ../ronaldo-service
```

อ่านเฉพาะ `DEPT_ID, DEPT_NAME_TH, STATUS` ของรหัสที่ต้องใช้ พร้อมตรวจ engine และเวลารวบรวม ไม่อ่านข้อมูลบุคลากร/รหัสผ่านจากตาราง ไม่เปิดให้เลือก DB URL หรือ downgrade TLS หากต้องใช้ export แทน ต้องมีรหัส/ชื่อและหลักฐานแหล่งที่มาเพื่อผูกตรวจรับแยก

<a id="t12-reference-names--ไฟล์และการตรวจสอบ"></a>
#### ไฟล์และการตรวจสอบ

- `references.json`, `REFERENCES.md`: ชื่อที่เติมแล้วและช่องที่ยังค้าง ทุก decision ยัง pending/review null ไม่ใช่ config เปิดใช้งาน
- `exceptions.json`: ปัญหารายรหัส/รายช่อง ไม่ซ่อมหรือรวมรหัสเอง
- `central-names.json`: ขอบเขตการดึงชื่อและสถานะไม่ได้ query ในโหมด offline
- `summary.json`, `manifest.json`: ยอดรวม/hash ผลลัพธ์ 5 ไฟล์ และ hash ชุดตั้งต้น/สิทธิ์เดิมที่คงไว้
- เทสต์ names 7/7, remote-source 6/6 และ AC2 regression 5/5 รวม 18/18 ผ่าน
- Lint/typecheck ผ่าน และ QA อิสระตรวจ source binding/hash/ข้อยกเว้น/ขอบเขต offline

สิทธิ์เดิม 1,844 แถวไม่เปลี่ยน ไม่มี DB writes/grants ใหม่ `ac2Approved=false`, `productionReady=false` T12 คง 5/6 ชื่อหน่วยงานที่เหลือต้องใช้ช่องทางเข้ารหัสถึง CENTRAL หรือข้อมูล export ที่ตรวจแหล่งที่มาได้ ก่อนเติมให้ครบ

