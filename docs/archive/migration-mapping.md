# Persistent legacy history and reference mapping

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/local-legacy-persistent.md](#local-legacy-persistent)
- [docs/specs/local-legacy-mapping-history.md](#local-legacy-mapping-history)
- [docs/specs/local-legacy-reference-preview.md](#local-legacy-reference-preview)

<a id="local-legacy-persistent"></a>

## local-legacy-persistent.md

ต้นฉบับ: `docs/specs/local-legacy-persistent.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-legacy-persistent--t12--เก็บข้อมูลเดิมในฐาน-local-ที่เปิดซ้ำได้"></a>
### T12 — เก็บข้อมูลเดิมในฐาน local ที่เปิดซ้ำได้

วันที่: 16 พฤศจิกายน 2026 (Asia/Bangkok)

<a id="local-legacy-persistent--ขอบเขต"></a>
#### ขอบเขต

ทำงานจากไฟล์สำรองในเครื่องเท่านั้น ไม่เชื่อมฐานเดิมหรือ CENTRAL ไม่มีการเขียนข้อมูลต้นทาง การเก็บรอบนี้เป็น **preservation** ของ 6 ตารางและการกันเลขทุก source ID ไม่ใช่ normalized history ที่ผู้ใช้ค้นผ่านเว็บได้ ไม่ใช่การ import บัญชี/PASSWORD, PDF หรือการเปิด production

ฐานปลายทางแยกจาก `dev:local` ที่สร้างข้อมูลทดสอบใหม่ทุกครั้ง อยู่ใน `.local/t12-persistent/<ชื่อ>/` และคงไฟล์หลัง shutdown ทั้งกรณีสำเร็จและล้มเหลว ไม่เขียนทับ `.local/test-database.json` ไม่มีข้อมูลจำลอง ชุดเลข หรือ grants ตั้งต้น ปิด issuance gate ตั้งแต่สร้าง schema บัญชีอ่านไม่มีสิทธิ์อ่าน raw/ข้อมูลเก็บแยก หรือเปิด gate

<a id="local-legacy-persistent--วิธีใช้งาน"></a>
#### วิธีใช้งาน

ต้องมี MySQL executable รุ่นเดียวกับเครื่องมือซ้อมเดิม (`GENBOOK_TEST_MYSQLD` กำหนดแทนได้) ใช้พอร์ต local 3336 จับเฉพาะ `127.0.0.1` ถ้าพอร์ตถูกใช้งานจะปฏิเสธ ไม่ต่อฐานอื่นแทน แต่ละคำสั่งหยุด MySQL เมื่อทำเสร็จ ข้อมูลยังอยู่

```powershell
npm.cmd run migration:local -- import C:/Users/dench/Desktop/GenBookno_DB.sql.gz legacy-78629b14
npm.cmd run migration:local -- verify legacy-78629b14
```

`import` อ่าน dump แบบ parser ไม่ execute SQL ต้นทาง เก็บ `source.sql.gz` และ `source-manifest.json` แบบไม่เขียนทับไฟล์เดิม ตรวจ compressed SHA จากนั้น dry-run/rollback, commit, replay และตรวจทุกฟิลด์ ก่อน shutdown และเปิด MySQL ใหม่จากดิสก์เพื่อตรวจซ้ำ `verify` ไม่สร้างฐานที่ไม่มีและไม่สร้าง source batch ที่หาย

ฐานเดียวรับ snapshot เดียว ต้องไม่มี app-readable history, series, grants หรือตัวนับจริง ทุกคำสั่งตรวจ gate เป็น blocked ไม่มีคำสั่งเปิด gate ในชุดนี้ ข้อมูลที่ mapping ยังไม่ผ่านคงอยู่ใน raw ซึ่งแอปอ่านไม่ได้

<a id="local-legacy-persistent--กู้คืนโดยไม่ทับฐานเดิม"></a>
#### กู้คืนโดยไม่ทับฐานเดิม

เมื่อฐานเป้าหมายเสียหาย แต่ source/receipt ที่เก็บไว้ยังตรวจ SHA ผ่าน ให้สร้างฐานอีกชื่อหนึ่ง:

```powershell
npm.cmd run migration:local -- recover legacy-78629b14 legacy-recovered
npm.cmd run migration:local -- verify legacy-recovered
```

คำสั่งไม่ลบหรือแก้ฐานเก่า อ่านเฉพาะ compressed source ที่ผูกกับ receipt เดิม สร้างข้อมูลใหม่ผ่านเส้นทางนำเข้าและตรวจเหมือนกัน ต้องใช้ชื่อปลายทางต่างจากต้นทาง และพอร์ต 3336 ต้องว่าง ไม่ใช่การ restore ทับ production หาก source ถูกแทนด้วย gzip อื่น แม้ parse ได้ก็ต้องหยุดเพราะ SHA ไม่ตรง receipt

หากไฟฟ้าดับหรือ process ถูกฆ่า อาจเหลือ `runtime.lock` และ MySQL เดิม ต้องให้ผู้ดูแลตรวจว่า process ของ runtime นี้หยุดแล้วก่อนจัดการ lock ห้ามลบ lock แล้วเปิดอีกตัวขณะ MySQL เดิมยังรัน และห้ามลบโฟลเดอร์ data เพื่อแก้ปัญหาเริ่มระบบ ไฟล์ metadata `ready:false` หมายถึงสร้างไม่ครบ เครื่องมือจะไม่ initialize ทับ ให้ตรวจไฟล์ที่เก็บไว้และใช้ชื่อใหม่เมื่อเหมาะสม

<a id="local-legacy-persistent--ไฟล์เฉพาะเครื่อง"></a>
#### ไฟล์เฉพาะเครื่อง

- `data/`: ฐานปลายทางที่คงอยู่หลังหยุดโปรแกรม
- `source.sql.gz` / `source-manifest.json`: ต้นฉบับกู้คืนและ SHA ที่ตรวจรับตอนเก็บ
- `connection.json`: รหัสผ่านสุ่มเฉพาะ MySQL local และ marker ของ instance ต้องเก็บเป็นความลับ
- `reports/`: ผลตรวจที่มีจำนวน/แฮช/สถานะ ไม่มีชื่อหรือเนื้อหาหนังสือ
- `server.log`: log สำหรับผู้ดูแล ไม่เผยแพร่ทั้งโฟลเดอร์ `.local` ซึ่งมีข้อมูลจริงและ credential local

metadata/marker ตรวจว่าฐานที่เปิดใหม่เป็น instance และ datadir เดิม ไม่ยึดว่าแค่พอร์ตว่างหรือชื่อฐานตรงก็เพียงพอ ปฏิเสธ redirect ของ datadir และไฟล์ credential/log ปฏิเสธหลาย process ใช้ runtime เดียวพร้อมกัน ไม่มีการต่อ remote URL

<a id="local-legacy-persistent--ผลทดสอบ"></a>
#### ผลทดสอบ

- ชุด migration เดิม 38/38 ผ่าน รวม rollback, การกันเลขซ้ำ/ยกเลิก, counter floor, concurrent allocation และสิทธิ์อ่าน
- ชุด persistent local 3/3 ผ่าน: shutdown/reopen/replay, จำลองล้มเหลวกลางนำเข้าแล้วไม่มีข้อมูลค้าง, กู้คืนไปอีกฐานหลังจำลองข้อมูลเสีย, ตรวจทุกฟิลด์, ปฏิเสธ source ที่ถูกแทน, marker/metadata ผิด, พอร์ตชน, raw-read และ gate-write ของบัญชีอ่าน
- lint และ typecheck ผ่าน; targeted lint ผ่านหลังเพิ่ม regression เรื่อง receipt
- QA อิสระตรวจแล้ว ไม่มี Critical/High/Medium ค้างในขอบเขต preservation local

<a id="local-legacy-persistent--ผลนำเข้าไฟล์จริง"></a>
#### ผลนำเข้าไฟล์จริง

คำสั่ง `migration:local import` สำเร็จ exit 0 ในวันที่ 16 พฤศจิกายน 2026 ปลายทาง `.local/t12-persistent/legacy-78629b14/` ใช้ไฟล์สำรองชุดเดิม ไม่ใช่ snapshot ล่าสุดจาก server

SHA-256 ของ compressed source: `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82`

| ตาราง | แถวที่เก็บและตรวจทุกฟิลด์แล้ว |
|---|---:|
| book | 78 |
| bookdept | 155 |
| genbook | 171,506 |
| genbook_inform | 173,381 |
| genbook_dept | 38,214 |
| typebook | 4 |
| รวม | 383,338 |

กันเลข 171,506 source IDs ใน 492 scope ชุด/ปีครบ รวมเลขซ้ำและยกเลิก ไม่รวม/ลบ/เปลี่ยนเลขต้นทาง เก็บ disposition 47 แถว (45 restricted และ 2 unknown-time) รวม 55 เหตุผล reference ชุดที่หาย `00096`/`00097` คงอยู่ใน raw/reservation โดยไม่สร้างชุดปลายทางแทน

รายงานสองรอบใน `reports/` ยืนยัน dry-run, replay, raw/derived every-field verification และการ shutdown/reopen ตรวจจากดิสก์ผ่านทั้งหมด QA อิสระอ่านเฉพาะ receipt/report แล้วยืนยันจำนวน/แฮช/flags ตรงกัน และไม่มี `runtime.lock` ค้างหลังปิดฐาน ไม่มีการเชื่อมฐานเดิมหรือ CENTRAL ในรอบนี้

`appHistoryImported=false`, `countersSeeded=false`, `gate=blocked`, `productionReady=false` ข้อมูลเก็บอยู่ถาวรใน local แต่ยังไม่แสดงประวัติจริงในเว็บและไม่มีสิทธิ์ออกเลขจริงจากข้อมูลชุดนี้

ผลชุดจำลองไม่ใช่หลักฐานเปิดจริง เกณฑ์ T12 คง **3/6** ยังรอ mapping/สิทธิ์/ประวัติในเว็บ ข้อมูลรอบสุดท้ายและ cutover การกู้คืนไปอีกฐานผ่านกับข้อมูลจำลอง ไม่ได้จำลองทำลายฐานข้อมูลจริงที่เก็บไว้


<a id="local-legacy-mapping-history"></a>

## local-legacy-mapping-history.md

ต้นฉบับ: `docs/specs/local-legacy-mapping-history.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-legacy-mapping-history--t12--คิว-mapping-และรายละเอียดประวัติเดิม"></a>
### T12 — คิว mapping และรายละเอียดประวัติเดิม

วันที่: 16 พฤศจิกายน 2026 (Asia/Bangkok)

<a id="local-legacy-mapping-history--สิ่งที่เพิ่ม"></a>
#### สิ่งที่เพิ่ม

ทำคิวตรวจ mapping ที่ผูกกับ SHA/fingerprint ของ snapshot และ mapping ที่ส่งมา คิวรวมผลกระทบตามเจ้าของ หน่วยงาน ณ วันออก ชุดเลข และผู้ทำรายการเดิม แยกจำนวนเก็บแยก/ข้อมูลไม่ผ่าน/รอ mapping/ผ่านเงื่อนไขรายแถว พร้อม reference ที่เกี่ยวข้องและ source ID ตัวอย่าง ไม่มีการใส่ target หรือคำรับรองแทนผู้ตรวจ ไม่ใช้เจ้าของประวัติเป็นสิทธิ์ออกเลข

ผลที่ผ่านรายแถวยังไม่ใช่ความพร้อม promotion ทั้งชุด ต้องผ่าน manifest/นโยบายและ mapping ที่กำหนดทั้งหมด สร้าง packet ใหม่ทุกครั้ง ไม่ทับไฟล์ที่กรอกไว้ และพิมพ์เฉพาะยอดรวม/แฮช/ชื่อโฟลเดอร์ทาง console รหัสบุคคลอยู่เฉพาะไฟล์ที่ Git ไม่ติดตาม ไม่ต้อง dump CENTRAL: ตรวจเฉพาะรหัสจำเป็นผ่านช่องทางที่ได้รับอนุญาตเมื่อพร้อมตาม ADR 0003

```powershell
npm.cmd run migration:workbench -- .local/t12-persistent/legacy-78629b14/source.sql.gz
npm.cmd run migration:workbench -- <snapshot.sql.gz> <mapping.json ที่กำลังตรวจ>
npm.cmd run migration:check -- <snapshot.sql.gz> <mapping.json ที่ตรวจแล้ว>
```

packet มี `README.md` สำหรับอ่านตาราง, `queue.json` สำหรับ reference/เหตุผลค้าง และ `mapping.json` ที่เก็บผลตัดสินเดิมครบ การสร้างคิวไม่มีคำสั่งเชื่อม DB, promote, เพิ่ม grants หรือเปิด gate

<a id="local-legacy-mapping-history--ผลจาก-snapshot-จริง"></a>
#### ผลจาก snapshot จริง

สร้าง packet ล่าสุดที่ `.local/t12/workbench-78629b14-21d91676/` จาก compressed source SHA `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82`

| สถานะหนังสือ | จำนวน |
|---|---:|
| เก็บแยกตามข้อมูลผิดปกติเดิม | 6 |
| เรื่องว่าง ต้องตรวจวิธีจัดการ | 1,845 |
| รอ mapping | 169,655 |
| พร้อมตามเงื่อนไขรายแถว | 0 |
| รวม | 171,506 |

คิวเจ้าของ 322 กลุ่ม หน่วยงาน 46 กลุ่ม ชุดที่ถูกอ้างในหนังสือ 112 กลุ่ม และผู้ทำรายการเดิม 313 กลุ่ม แต่ละคิวกระทบยอดครบ 171,506 รายการ ตัวเลขรวมกลุ่ม NULL/ว่าง ไม่ใช่จำนวนบัญชี/หน่วยงานที่รับรองแล้ว มีอีก 45 reference ชุดที่ไม่มีหนังสืออ้างใน snapshot ให้พิจารณา ไม่อนุมานว่ายังเปิดใช้งาน

พบ reference ผู้ทำรายการต่างจากผู้ขอ 2,716 รายการเมื่อทั้งสองค่าไม่ว่าง และผู้ทำรายการว่าง/ไม่มี 1,351 รายการ เก็บแยกประเด็นนี้จาก missing owner เพื่อไม่ใช้ actor แทน owner โดยอัตโนมัติ

manifest review ยังว่าง นโยบายยัง pending เงื่อนไขค้างรวม 2,374 ข้อ `readyForLocalPromotion=false`, `productionReady=false` ข้อมูลจริงในฐานถาวรยังมีเฉพาะ raw/reservations ประวัติจริงในแอปยังเป็น 0 ไม่มีการเชื่อม CENTRAL หรือฐานเดิม

<a id="local-legacy-mapping-history--หน้าอ่านประวัติและ-metadata"></a>
#### หน้าอ่านประวัติและ metadata

เพิ่มตาราง `legacy_document_details` สำหรับข้อมูลที่ derive จากต้นฉบับโดยตรง ผูก FK กับ normalized history แต่ละ snapshot/source ID และอยู่ใน transaction เดียวกับ history/counters/links/registry การ replay เปรียบเทียบทุกฟิลด์และ fingerprint รวมรายละเอียด หากขาด/เปลี่ยน metadata ต้องหยุด ไม่ certify ว่าผ่าน

รายละเอียดประกอบด้วยผู้รับ (`genbook_inform`), ปลายทาง (`genbook_dept`: 1=รหัสหน่วยงานภายใน, 2=ข้อความภายนอก, อื่น=ไม่ทราบ), ผู้ลงนาม (1=ตำแหน่ง, 2=บุคลากร, อื่น=ไม่ทราบ), actor และข้อความเวลาเดิม เรียง child ตาม numeric source ID อย่างคงที่ ไม่อ้างว่ามีลำดับอื่นที่ source ไม่บันทึก

ยังไม่ lookup ชื่อจากรหัสที่ไม่ยืนยัน ไม่แปลงเวลาเดิมเป็น UTC/Asia-Bangkok หรือเติมเวลาที่ขาด สถานะไฟล์เป็นยังไม่ตรวจย้าย ไม่มี URL/path ของไฟล์เดิมส่งให้ client ไม่มี raw payload/รหัสผ่าน/เหตุผลยกเลิกใน detail API

API ตรวจสิทธิ์ parent ก่อนโหลด metadata รายการค้นหาคืนเฉพาะ metadata ขั้นต่ำ หนังสือลับแม้เผยแพร่ยังอ่านได้เฉพาะเจ้าของ หน้าเว็บแสดงอ่านอย่างเดียวและรองรับข้อมูลรุ่นก่อนที่ยังไม่มี metadata row ล้างข้อมูลเก่าเมื่อ session ถูกปฏิเสธหรือเปลี่ยนคำค้น และยกเลิก response ที่ล้าสมัย

schema/grant ใหม่ใช้กับฐานที่สร้างใหม่ รอบนี้ไม่ ALTER ฐาน actual-preservation ที่เก็บไว้ ไม่ promote ข้อมูลจริง ก่อนใช้กับฐานรุ่นก่อนต้องเตรียม schema ใหม่อย่างควบคุม (เช่น recover ไปชื่อใหม่จากต้นฉบับที่ตรวจ SHA) และตรวจ mapping ให้ครบ รุ่น dev จำลองที่เปิดค้างต้อง restart เพื่อรับ schema ใหม่

<a id="local-legacy-mapping-history--การตรวจสอบ"></a>
#### การตรวจสอบ

- Workbench 6/6: ตรวจ source binding, ยอดทุกกลุ่ม, แยก actor/owner/ค่าหาย, global/unused mapping blockers, escaping และ CLI ไม่ทับคำรับรองเดิม/ไม่พิมพ์ reference บุคคล
- Migration 40/40: รวม derive metadata, projection กัน raw/path, authorization ก่อนโหลดรายละเอียด, sidecar rollback, replay และตรวจการแก้ metadata ผิดจาก source
- Persistent local 3/3: preservation/restart/recovery และสิทธิ์บัญชีอ่านยังผ่านกับ schema ใหม่
- Targeted browser/HTTP **11/11** ผ่าน ตรวจรายละเอียด สิทธิ์หนังสือลับ/เผยแพร่ การตัด response เก่า การหมด session และ compatibility ของ history เดิม ตรวจภาพมือถือ 390px แล้วข้อความไม่ล้นแนวนอน
- lint/typecheck ผ่าน QA อิสระไม่พบ Critical/High/Medium ในขอบเขตที่ตรวจ

ชุดทดสอบ MySQL ที่ใช้ไฟล์ตั้งค่าจำลองร่วมกันให้รันเรียงลำดับ ปรับ script migration เป็น `--test-concurrency=1` และไม่เปิดชุด persistent กับชุด bootstrap อื่นพร้อมกัน ไม่ใช้ผลทดสอบจำลองเป็นหลักฐาน mapping CENTRAL หรือการตรวจรับ production

<a id="local-legacy-mapping-history--ยังเหลือ"></a>
#### ยังเหลือ

ยืนยัน mapping ตัวตน/หน่วยงานจาก CENTRAL, ตรวจรับชุดเลข/นโยบาย/เรื่องว่าง, ตรวจไฟล์จริงและข้อมูลรอบสุดท้าย และ cutover ตาม T12/T13 คงเกณฑ์ T12 **3/6** ไม่กรอกคำรับรองแทนเจ้าของและไม่เปิดประวัติจริงก่อน mapping ผ่าน


<a id="local-legacy-reference-preview"></a>

## local-legacy-reference-preview.md

ต้นฉบับ: `docs/specs/local-legacy-reference-preview.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-legacy-reference-preview--ข้อมูลอ้างอิงระบบเดิมในเว็บทดลอง"></a>
### ข้อมูลอ้างอิงระบบเดิมในเว็บทดลอง

วันที่: 16 พฤศจิกายน 2026 (Asia/Bangkok)

ใช้ไฟล์สำรอง GenBookno_DB ชุด SHA `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82` อ่านผ่าน parser เดิม ไม่เชื่อม CENTRAL หรือฐานเก่า ไม่ import ประวัติ เจ้าของบุคลากร สิทธิ์เดิม หรือตัวนับเปิดจริง

<a id="local-legacy-reference-preview--สิ่งที่ใส่ให้แล้ว"></a>
#### สิ่งที่ใส่ให้แล้ว

- อ่าน `book`, `bookdept`, `typebook` เก็บรหัสชุดเลข คำนำหน้า ชื่อกลุ่ม/alias และประเภทตามต้นฉบับ
- ตรวจ 155 ชุด ให้บัญชี `LOCAL-001` ทดลองเลือก 72 ชุดที่ parent ยัง active, reference/type/prefix ครบ และมีกติกาปีรองรับ อีก 83 ชุดไม่เปิดเลือก รวมชุดพัก 00047
- ชุดที่ไม่ทราบกติกาปี 1 ชุดอยู่ใน catalog/report เท่านั้น ไม่เติมค่า calendar แทนเพื่อ insert ให้ผ่าน enum จึงมีรายการ source ที่เก็บลงตาราง local 154 ชุด
- แสดงรหัสหน่วยงานเดี่ยวที่พบ 35 รหัสเป็น `รหัสหน่วยงาน <ID>` ไม่ใช้ wildcard หรือรหัสรวมอย่าง `*,202` เป็นหน่วยงาน ไม่ใช้ alias ของกลุ่มงานเป็นชื่อทางการโดยอัตโนมัติ alias เก็บพร้อม provenance ในรายงานเฉพาะเครื่อง
- ชื่อหน่วยงานทางการจาก `CENTRAL.DEPT` และตำแหน่งจาก `CENTRAL.POSITION` ยังรอช่องทางเชื่อมตาม ADR 0003 ช่องผู้ลงนามยังกรอกข้อความได้ตามเดิม ไม่คัดลอก archive `endorser_tb` มาอ้างเป็นรายการตำแหน่งปัจจุบัน เพราะ static source ปัจจุบันไม่ใช้ตารางนั้น

<a id="local-legacy-reference-preview--วิธีทดลอง"></a>
#### วิธีทดลอง

เว็บ `http://127.0.0.1:3000/workspace` ที่เปิดอยู่ได้รับ catalog แล้ว กด refresh เพื่อโหลดตัวเลือกใหม่ ไม่ได้ restart หรือล้างข้อมูลทดลองที่ผู้ใช้ทำไว้ และไม่เปลี่ยนรหัสผ่าน/session เดิม

`npm.cmd run dev:local` ครั้งถัดไปจะใช้ source จาก `.local/t12-persistent/legacy-78629b14/source.sql.gz` เมื่อมีไฟล์ หรือกำหนด `LOCAL_REFERENCE_SNAPSHOT` ให้ชี้ไฟล์ local ที่ต้องการได้ ถ้าไม่ได้กำหนดและไม่มีไฟล์ จะใช้ข้อมูลจำลองเดิม ถ้าระบุ source เองแต่ไฟล์ผิด/อ่านไม่ได้ ต้องหยุด ไม่แอบสลับ source

เมื่อ runner สร้างฐานใหม่ จะเก็บ settings เฉพาะ preview ใน `.local/preview-database.json` แยกจากไฟล์ที่ชุดทดสอบอาจเขียนทับ สามารถเติม catalog ให้เว็บทดลองที่กำลังเปิดอยู่ด้วย `npm.cmd run dev:references` ได้ คำสั่งยอมรับเฉพาะ loopback port 3315, user `genbook_test_app`, schema `genbook_test` และ gate open ที่ไม่มีประวัติย้าย/เลขกันไว้เท่านั้น ไม่รับ remote URL หรือฐาน actual preservation

อัปเดต catalog ใน transaction เดียวโดย share-lock gate และให้ update ตารางที่มีสิทธิ์อยู่แล้ว ไม่เพิ่มสิทธิ์เปิด gate ปิดรายการจำลองเก่าแต่ไม่ลบเอกสาร/ตัวนับ และไม่ seed จากเลขประวัติจริง grants ทดลองที่เปิดให้มีเฉพาะ LOCAL-001 ไม่ใช่สิทธิ์บุคลากรจริง เก็บ catalog/ผลนำเข้าใน `.local/legacy-reference-preview.json` ซึ่ง Git ไม่ติดตาม

<a id="local-legacy-reference-preview--ผลตรวจ"></a>
#### ผลตรวจ

- `npm.cmd run test:references`: 6/6 ผ่าน รวม pure reference validation, duplicate ID, parent/reference/year ที่ไม่พร้อม, null-year skip, grants เฉพาะ demo, ไม่ย้อน counter, replay, closed gate, rollback และปฏิเสธ remote
- Browser smoke บนเว็บที่เปิดจริงในเครื่อง: login ด้วยบัญชีทดลอง เลือกชุดเลขได้ 72 ชุด/ตัวเลือกหน่วยงาน 35 รหัส ไม่มีชุดทดสอบเดิมในเมนู ภาพเฉพาะเครื่อง `.local/legacy-reference-preview.png`
- lint/typecheck ผ่าน; QA ตรวจแก้ปีที่ไม่ทราบและ gate privilege แล้ว

นี่เป็นข้อมูลอ้างอิงสำหรับ preview เท่านั้น ไม่เปลี่ยนสถานะตรวจรับ mapping หรือ T12/T13 และไม่ใช่การอนุมัติใช้เลขเหล่านี้ใน production

