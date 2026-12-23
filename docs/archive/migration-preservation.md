# Migration preservation and promotion

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/local-legacy-migration.md](#local-legacy-migration)
- [docs/specs/local-legacy-preservation.md](#local-legacy-preservation)
- [docs/specs/local-legacy-promotion.md](#local-legacy-promotion)

<a id="local-legacy-migration"></a>

## local-legacy-migration.md

ต้นฉบับ: `docs/specs/local-legacy-migration.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-legacy-migration--t12--ซ้อมย้ายข้อมูลเดิมและเงื่อนไข-cutover"></a>
### T12 — ซ้อมย้ายข้อมูลเดิมและเงื่อนไข cutover

วันที่ 12 พฤศจิกายน 2026 (Asia/Bangkok) · [T12](../tickets/12-legacy-migration.md)

สถานะ: local staging และต้นแบบประวัติจากข้อมูลจำลองผ่าน QA; **ยังไม่ตรวจรับ mapping ของข้อมูลจริง ไม่เปิดออกเลขจริง**

อัปเดต 13 พฤศจิกายน 2026: ผู้ใช้ยืนยันนโยบายเมื่อไม่มี backup แล้ว เพิ่ม [การเก็บข้อมูลแยกและกันเลข](#local-legacy-preservation) ในฐานซ้อมพร้อม migration gate และสิทธิ์ SQL ที่จำกัด ข้อมูลจริงยังไม่ promote เข้า history/counter ของแอป

<a id="local-legacy-migration--ขอบเขตที่อนุมัติและผลซ้อมไฟล์เดิม"></a>
#### ขอบเขตที่อนุมัติและผลซ้อมไฟล์เดิม

ผู้ใช้ยืนยันในบทสนทนาให้ใช้ `C:/Users/dench/Desktop/GenBookno_DB.sql.gz` สำหรับซ้อมย้าย ใช้ SHA-256 `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82` ตรง snapshot ที่วิเคราะห์ T01 ไม่ถือเป็น export รอบสุดท้ายก่อนเปิดจริง

คำสั่งซ้อม:

```powershell
npm.cmd run migration:rehearse -- C:/Users/dench/Desktop/GenBookno_DB.sql.gz
```

เครื่องมืออ่าน gzip และ parse SQL literals โดยไม่ execute SQL จาก dump สร้าง MySQL ใหม่บน loopback พอร์ต 3319 ภายใต้ `.local/test-mysql/` นำข้อมูลเข้า `legacy_staging` ใน transaction ตรวจทุกแถว/ทุกฟิลด์เทียบต้นทาง และนำเข้าซ้ำเพื่อตรวจ idempotency ปิดและลบฐานข้อมูลเฉพาะ instance ที่สร้างหลังจบ เก็บรายงาน aggregate ที่ `.local/t12/rehearsal.json` ซึ่ง gitignore แล้ว ไม่มีเนื้อหาหนังสือหรือชื่อบุคคลใน repository

| ตาราง | แถวที่กระทบยอดผ่าน |
|---|---:|
| book | 78 |
| bookdept | 155 |
| genbook | 171,506 |
| genbook_inform | 173,381 |
| genbook_dept | 38,214 |
| typebook | 4 |
| รวม | 383,338 |

ผลผิดปกติด้านล่างเป็นกลุ่มที่อาจซ้อนกัน ไม่ใช่ยอดแถวที่ต้องลบ:

| รายการ | จำนวน |
|---|---:|
| กลุ่มเลขซ้ำ (ชุด normalize เป็นตัวเลข, ปี, เลขหลัก, เลขแทรก NULL=0) | 1,308 กลุ่ม / 1,324 แถวเกิน |
| สถานะยกเลิก | 1,369 |
| หนังสืออ้างชุดที่ไม่มี | 2 |
| secret/publish/status ไม่ตรงค่าที่รู้จัก | 4 |
| ผู้ขอหรือหน่วยงานขาด | 4 |
| datetime ขาดหรือปีศูนย์ | 6 |
| genbook_inform อ้างหนังสือที่ไม่มี | 35 |
| genbook_dept อ้างหนังสือที่ไม่มี | 4 |
| ชุด prefix/กติกาปีไม่ครบ | 00047 |

ไม่เปลี่ยนเลข ลบแถว เติมสิทธิ์ หรืออนุมาน timezone ให้ข้อมูลเหล่านี้ staging เก็บ raw columns/source ID เดิม รวมผู้กรอก เหตุผลยกเลิก เวลาเดิมและ child rows ไว้ครบตาม 6 ตารางนี้ ไม่อ้างว่าครอบคลุม 22 ตารางของ dump หรือไฟล์ PDF จริง

<a id="local-legacy-migration--mapping-ที่ต้องตรวจรับก่อนนำประวัติจริงเข้าแอป"></a>
#### Mapping ที่ต้องตรวจรับก่อนนำประวัติจริงเข้าแอป

ใช้ [ตารางตรวจรับ mapping และรายการผิดปกติ](migration-review.md#t12-mapping-review) เพื่อกรอกผลพิจารณา มีตารางรายชุด/ผู้ขอ/หน่วยงาน/เลขซ้ำ/ปัญหา/ตัวนับจาก snapshot จริงเก็บเฉพาะใน `.local/` พร้อมช่องรับรองที่ยังไม่กรอก

| ต้นทาง | ปลายทาง / การตรวจ |
|---|---|
| gen_book_id | source_id แยก snapshot SHA; ห้ามใช้เลขหนังสือเป็น ID |
| bookdept | canonical series_id ผ่านตาราง mapping ที่ตรวจรับ; ต้องแยกชุดแม้หน่วยงาน/ประเภทเดียวกัน |
| gen_book_year, book_number, book_number_insert | number_year/main/sub; รักษาปีเดิม; NULL กับ 0 ของเลขแทรก normalize ได้เมื่อรับรอง mapping โดย raw ยังอยู่ใน staging |
| bookdept.book_number | prefix; เป็นคนละความหมายกับ genbook.book_number; ประวัติ prefix ที่เปลี่ยนต้องยืนยันเพิ่มเติม |
| user_request | owner_id จากบัญชีที่ตรวจรับ; user_login เป็นผู้กรอก ไม่ให้เป็นเจ้าของแทน |
| user_dept | หน่วยงานของเจ้าของ ณ วันออก ต้องมี reference mapping |
| secret, publish | confidential/published เป็น boolean ที่ยืนยันแล้ว; ไม่ default ค่าไม่รู้จักเป็นสาธารณะ |
| status_genbook, reason_cancel | เก็บสถานะยกเลิกในประวัติและเหตุผลต้นฉบับใน staging; ไม่ reuse เลข |
| date_request, user_datetime, lastupdate | วันที่หนังสือและเวลาเดิม; ยังไม่แปลง datetime เป็น UTC จนยืนยัน timezone ของระบบเก่า |
| genbook_inform, genbook_dept, endorser | ต้องตรวจ child relationships, รหัสผู้ลงนามและค่าปลายทางก่อนทำ promotion จริง; ต้นแบบหน้าอ่านแสดงเฉพาะ metadata ขั้นต่ำ |
| document_file/extension | ตรวจ inventory และไฟล์จริงแยก; ไม่ใช้ path เก่าเป็น URL หรือถือว่ามี PDF เพราะมีชื่อไฟล์ |
| สิทธิ์ชุดเดิม | ตรวจรับ grants แยก; สิทธิ์อ่านไม่เท่ากับสิทธิ์ออกเลข |

ต้องมีบัญชีข้อยกเว้นที่ระบุ disposition ทุกกลุ่มเลขซ้ำและ reference ขาด พร้อมผู้รับรอง ห้ามใช้การ renumber/dedupe อัตโนมัติเพื่อให้ผ่าน unique constraint

<a id="local-legacy-migration--ต้นแบบ-normalized-history-ข้อมูลจำลอง"></a>
#### ต้นแบบ normalized history (ข้อมูลจำลอง)

`tools/migration/import.mjs` รับ manifest ที่ผ่านการทบทวน มี sourceSha256, reviewedBy และ documents ตามตัวอย่างสังเคราะห์ `fixture.mjs` ตรวจชนิด/ขนาดข้อมูล วันที่ ความสัมพันธ์ prefix และชุดที่ปิดใช้งาน ใช้ transaction และตั้ง counter เป็นเลขหลักสูงสุดรวมเลขแทรกและรายการยกเลิกจาก manifest **ในชุดว่างเท่านั้น** dryRun เป็นค่าเริ่มต้นและ rollback ทั้งหมด ไม่มี CLI รับ production URL หรือคำสั่งเปิดชุดเลข

ต้นแบบ `importHistory` เดิมยังใช้ registry ของ manifest คนละความหมายกับ raw จึงใช้สำหรับ fixture ในฐานใหม่แยกกันเท่านั้น รอบต่อจาก T09 เพิ่ม [promotion ที่ผูก snapshot และ mapping](#local-legacy-promotion) พร้อม registry `legacy_promotions` แยกแล้ว เส้นทางใหม่นี้ซ้อม preservation → promotion ใน instance เดียวกันได้เมื่อเอกสาร mapping/reference ตรวจรับครบ การซ้อม raw ที่สำเร็จยังไม่ใช่การรับรอง mapping และไม่ทำให้ข้อมูลจริงปรากฏในแอปเอง

`legacy_documents` แยกจาก `issuance_documents` เพื่อรักษาเลขซ้ำและสถานะเดิม มี unique เฉพาะ snapshot/source ID ส่วนเลขใหม่ยังมี MySQL unique business key ตาม T05 ตรวจ replay ทุกฟิลด์และ counter ไม่ต่ำกว่า maximum เดิม ไม่ rewind หลังออกเลขใหม่

`GET /api/history` ค้นเรื่อง เลข หรือ source ID และแบ่งหน้า 20 รายการ บังคับ T02 ก่อน LIMIT: เจ้าของอ่านของตัวเองได้ หน่วยงานปัจจุบันอ่านหนังสือไม่ลับของหน่วยงานเดิม และหนังสือไม่ลับที่เผยแพร่อ่านข้ามหน่วยงานได้ หนังสือลับแม้เผยแพร่จำกัดเจ้าของ การอ่านรายละเอียดที่ไม่มีสิทธิ์ตอบ 404 ไม่ส่ง raw staging เหตุผลยกเลิกหรือ file paths ให้ client

หนังสือเดิมสถานะปกติที่ไม่ลับและยังค้าง PDF จะ block การออกเลขใหม่ของเจ้าของ รายการยกเลิกไม่ block ยังไม่เปิดการแก้ flag/แนบ PDF ใน T12 ต้องจัดการไฟล์และคำขอค้างก่อนเปิดจริงร่วมกับ T07 ไม่ตั้ง pdfPending=false เพียงเพื่อให้เดินเลขได้

<a id="local-legacy-migration--แผน-cutover-และ-rollback-ที่เสนอให้ตรวจรับ"></a>
#### แผน cutover และ rollback ที่เสนอให้ตรวจรับ

1. ผู้รับผิดชอบยืนยัน export ล่าสุด/hash, mapping เจ้าของ/หน่วยงาน/ชุด/ปี/prefix, timezone, รายการผิดปกติ, inventory PDF และคำขอค้าง ซ้อมเต็มในฐานข้อมูลแยกและเก็บรายงานยอดรายชุด/ปี ตัวอย่างข้อมูลที่เจ้าของ/ผู้อื่นอ่านได้และอ่านไม่ได้
2. กำหนดวันเวลา ผู้หยุดรับเลขเก่า ผู้สำรอง ผู้ตรวจยอด และผู้อนุมัติเปิดใหม่ T13 ต้องผ่านก่อนใช้บัญชีคณะจริง
3. หยุดออกเลข/แก้ไขระบบเก่า ระบายหรือจดคำขอค้าง สำรองฐานข้อมูลและไฟล์ ตรวจ restore ได้ แล้ว export รอบสุดท้าย เก็บ hash/เวลาตัดระบบและทำเก่าเป็นอ่านอย่างเดียว
4. ขออนุมัติ **production migration โดยชัดแจ้งเพิ่มเติม** หลังเห็น mapping รายงาน rehearsal และแผนนี้ ใช้เครื่องมือ production ที่ผ่าน review แยกต่างหาก (ยังไม่ implement ใน T12 รุ่น local)
5. นำเข้าใน maintenance mode กระทบยอดจำนวน/status/relationships/sample data รายชุด/ปี ตรวจเลขซ้ำเดิมตรงบัญชีข้อยกเว้น ไม่มีเลขซ้ำใหม่ counter รวมรายการยกเลิกและเลขแทรก ยืนยันเลขถัดไปของทุกชุดที่เปิดโดยผู้รับรอง
6. ถ้ายอดไม่ตรง ห้ามเปิดออกเลข rollback transaction หรือ restore backup ในช่วงที่ยังไม่รับเลขใหม่ ตรวจกลับก่อนยกเลิก maintenance mode
7. เปิดระบบใหม่เพียงระบบเดียวหลังลงชื่อรับรอง ระบบเก่ายังอ่านอย่างเดียว เฝ้าตรวจเลขแรก/คำขอซ้ำ/สิทธิ์/ไฟล์และเก็บ audit
8. ถ้าต้อง rollback หลังระบบใหม่ออกเลขแล้ว ให้หยุดรับทั้งสองระบบ เก็บ export เลขและ audit ที่ออกใหม่ กระทบยอดและ reserve เลขทั้งหมดก่อนเลือกเปิดระบบใด ห้าม restore แล้วเปิดเก่าทันทีจนเลขใหม่สูญหายหรือถูก reuse

ส่วนที่ยังต้องผู้ใช้ระบุ/รับรอง: วันตัดระบบและรายชื่อผู้รับผิดชอบ, export รอบสุดท้าย, mapping บัญชีจริง/ข้อมูลผิดปกติ/เวลาเดิม, PDF และคำขอค้าง, เลขถัดไปรายชุด/ปี ไม่มีการถือว่ารายงาน local นี้เป็นอนุมัติเปิดจริง

<a id="local-legacy-migration--หลักฐานทดสอบ"></a>
#### หลักฐานทดสอบ

- `npm.cmd run test:migration`: 10/10 ผ่าน รวม SQL literals/unsupported INSERT, atomic failure, dry-run rollback, replay/tampering, เลขซ้ำ/ยกเลิก, สิทธิ์, 8 คำขอพร้อมกันเดินต่อจาก 70 และกฎ PDF
- `npx.cmd playwright test tests/migration.spec.mjs`: 3/3 ผ่าน HTTP permission matrix, concurrent issuance 4 คำขอ, browser ค้นเลขซ้ำ/เปิดสถานะยกเลิก และ mobile ไม่มี horizontal overflow
- ตรวจภาพ desktop/mobile ที่ `.local/t12/history-desktop.png` และ `history-mobile.png` แล้ว
- QA อิสระตรวจพบและแก้ 2 จุด: parser เคยข้าม INSERT IGNORE และ normalized replay เคยเทียบเฉพาะยอด ปัจจุบันสแกน statement นอก strings/comments และเทียบฟิลด์/counter ครบ QA rerun migration 10/10 ผ่าน ไม่พบ finding ระดับ critical/high/medium ค้างในขอบเขต local
- lint/typecheck/build ผ่าน; MySQL issuance regression 7/7, identity provider 9/9, E2E รวม T04/T05/T06/T12 23/23 และ production isolation 3/3 ผ่าน

ไม่ใช้ผล synthetic HTTP/UI เป็นหลักฐานว่าข้อมูลจริงผ่านสิทธิ์หรือเดินเลขเปิดจริงแล้ว เกณฑ์ T12 ข้อ 2–4 ยังรอ mapping และ rehearsal ฉบับตรวจรับครบ


<a id="local-legacy-preservation"></a>

## local-legacy-preservation.md

ต้นฉบับ: `docs/specs/local-legacy-preservation.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-legacy-preservation--t12--เก็บข้อมูลแยกและกันเลขตามแนวทางที่ยืนยัน"></a>
### T12 — เก็บข้อมูลแยกและกันเลขตามแนวทางที่ยืนยัน

วันที่ 13 พฤศจิกายน 2026 (Asia/Bangkok) · [Ticket T12](../tickets/12-legacy-migration.md) · [ADR 0001](../adr/0001-preserve-unresolved-legacy-history.md)

ผู้ใช้ยืนยันแนวทางแล้ว: เก็บต้นฉบับครบ ไม่ลบหรือเปลี่ยนเลข แยกข้อมูลที่ระบุเจ้าของ/ชุดไม่ได้จากหน้าอ่านปกติ รักษาเวลาที่ขาดเป็นไม่ทราบ และกันเลขเดิมจากหนังสือหลักไว้ นี่เป็นการรับรอง disposition เมื่อไม่มี backup เพิ่ม **ยังไม่รับรอง mapping ข้อมูลจริงหรือ cutover**

<a id="local-legacy-preservation--สิ่งที่ทำในฐานซ้อม"></a>
#### สิ่งที่ทำในฐานซ้อม

`npm.cmd run migration:preserve -- C:/Users/dench/Desktop/GenBookno_DB.sql.gz` อ่าน snapshot ที่อนุญาต สร้าง MySQL ใหม่บน loopback พอร์ต 3323 และทำ transaction เดียวครอบคลุมข้อมูลดิบ นโยบายที่รับรอง disposition และรายการกันเลข พร้อมปิด migration gate ไม่มีการเชื่อมฐานระบบเก่าหรือ production และไม่ execute SQL ใน dump CLI ผูกคำยืนยันครั้งนี้กับ hash ของ snapshot เดิม หากใช้ไฟล์คนละ hash ต้องตรวจรับแยก ไม่อ้างคำยืนยันเดิมให้อัตโนมัติ

| ส่วนที่กระทบยอด | ผลจาก snapshot เดิม |
|---|---:|
| raw book / bookdept / genbook / inform / dept / typebook | 78 / 155 / 171,506 / 173,381 / 38,214 / 4 |
| รวม raw ทุกแถวและทุกฟิลด์ | 383,338 |
| reservation แยกตาม document source ID | 171,506 |
| source series/year scopes | 492 |
| แถวที่มี disposition | 47 |
| restricted / unknown_time | 45 / 2 |
| เหตุผลปัญหาของ disposition รวม | 55 |
| ชุดเดิมที่ไม่มี reference และยังไม่ mapped | 00096, 00097 |
| ประวัติจริงที่ส่งเข้า legacy_documents | 0 |
| counter จริงที่ seed อัตโนมัติ | 0 |
| gate ในฐานซ้อมหลัง transaction | blocked |

ตรวจเทียบทุกฟิลด์ใน raw, reservation, disposition, policy/reference และรายงาน แล้วนำเข้าซ้ำผ่าน ไม่มีการแทน datetime NULL ด้วยเวลาอื่น สำรองรายงาน aggregate ที่ `.local/t12/preservation-rehearsal.json` ฐานซ้อมถูกปิดและลบหลังจบเพื่อไม่ทิ้งสำเนาข้อมูลจริงเพิ่มไว้ ผลนี้เป็นการซ้อม ไม่ใช่การย้ายข้อมูลจริงขึ้นใช้งาน

<a id="local-legacy-preservation--การแยกสิทธิ์และข้อมูลที่ไม่ครบ"></a>
#### การแยกสิทธิ์และข้อมูลที่ไม่ครบ

`legacy_dispositions` มีคีย์ snapshot/table/source ID โดยเก็บเหตุผลแยกเป็น array จึงไม่ทำให้ 55 เหตุผลกลายเป็นข้อมูลซ้ำ 55 แถว ประเภท restricted ครอบคลุม 4 แถวที่ขาดตัวตน/วันที่/เนื้อหา, 2 แถวยกเลิกอ้างชุดหาย และ child 39 แถวที่ parent หาย อีก 2 แถวเก็บเป็น unknown_time โดย raw datetime ยัง NULL

การมี source/reference ไม่เท่ากับ mapping ที่รับรอง: หนังสือที่เหลือใน snapshot ก็ยังไม่เข้า history เช่นกันจนกว่าจะรับรองบัญชี หน่วยงาน ชุดเลข และสิทธิ์ แอปใช้ SQL principal ที่ไม่มี SELECT บน raw/batch/preservation/disposition และไม่มี UPDATE บน gate/reservations/links จึงไม่สามารถอ่านหรือเปลี่ยนข้อมูลเก็บแยกผ่าน connection ของแอป

History API ยังค้นเฉพาะ `legacy_documents` ตาม T02 รายการที่อยู่ในส่วนเก็บแยกไม่ปรากฏในผลค้น และอ่าน detail ตอบ 404 แม้รหัสต้นทางจะเป็นของผู้ใช้ที่ล็อกอินอยู่ ไม่มี API เปิดเผย raw, orphan หรือเหตุผลปัญหาข้ามสิทธิ์

<a id="local-legacy-preservation--การกันเลขและการจัดสรร"></a>
#### การกันเลขและการจัดสรร

- ทุก genbook source ID มี reservation แม้มีเลขซ้ำกัน ไม่ใช้ UNIQUE business number กับประวัติเดิม รวมสถานะยกเลิกและเลขแทรกในการหาพื้นเลขหลัก
- reservation ใช้รหัสชุดเดิมแยกจาก FK ของ issuance_series จึงเก็บ 00096/00097 ได้โดยไม่สร้าง prefix หรือ mapping แทน
- ทั้งฐานถูกปิดการออกเลขระหว่าง preservation คำขอที่แข่งกับ transaction ต้องรอ lock แล้วเห็น gate blocked ไม่มีการออกเลขหลุดเข้ามาระหว่างนำเข้า
- การสร้างชุดชื่อเดียวกับชุดที่หายหรือ alias ไม่ทำให้ข้าม gate ได้ และ `seedReservedCounters` ปฏิเสธ source series ที่ reference หาย
- ฟังก์ชัน seed ใช้ได้เฉพาะฐาน local แยก รับ dump/reference การยืนยัน policy และ mapping 1:1 พร้อมผู้ตรวจ mapping แบบ explicit ต้องตรวจ raw/derived ทุกฟิลด์ซ้ำก่อน seed เป้าหมายต้องปิดและไม่มีหนังสือ/ประวัติ อ่านแล้วตั้ง counter อย่างน้อยเท่าเลขหลักสูงสุดที่กันไว้ ไม่ลดค่าที่สูงกว่า
- การ seed ไม่เปิด gate และไม่มี CLI/HTTP สำหรับเปิด gate ในโค้ดนี้ การเปิดในเทสต์เป็น SQL fixture เฉพาะข้อมูลจำลอง
- เมื่อจำลอง cutover ในเทสต์ Issuer ยังคงล็อก counter ตาม T05 และตรวจว่าไม่ต่ำกว่า floor ของ reservation ก่อนจัดสรร ตัวนับที่ถูกย้อนหรือลบจึงถูกปฏิเสธ 409 แม้เลขถัดไปเป็นช่องว่างที่ยังไม่มีเอกสารชนอยู่
- ไม่ใช้ MAX เป็น allocator ใหม่ ค่า MAX ของ reservation เป็นพื้นข้อมูลนำเข้าที่ไม่เปลี่ยนภายใต้ gate/series locks การจัดสรรยังเพิ่มจาก counter row ที่ล็อกและมี unique constraint ตามเดิม

<a id="local-legacy-preservation--transaction-และ-replay"></a>
#### Transaction และ replay

`stageDump` รองรับ outer transaction สำหรับ preservation แต่พฤติกรรม standalone เดิมยังจัดการ transaction เอง ถ้าขั้น raw/reservation/disposition ล้มเหลว ทุกส่วนรวมถึงการปิด gate ถูก rollback ไม่มี batch ที่ดูเหมือนพร้อมแต่เก็บข้อมูลเพียงครึ่งเดียว

การ replay ไม่ใช่เพียงเทียบยอด ต้องเทียบ source fingerprint/raw ทุกฟิลด์, reservation ทุก source ID/ชุด/ปี/หลัก/แทรก/สถานะ/reference, disposition เหตุผล/handling และ policy approval reference หากพบ tampering จะหยุด ไม่ซ่อมค่าทับเงียบ ๆ หากมี mapping แล้วจะตรวจ floor ของ counter ด้วย

<a id="local-legacy-preservation--ขอบเขตที่ยังทำต่อ"></a>
#### ขอบเขตที่ยังทำต่อ

1. รับรอง mapping บัญชี/หน่วยงาน/ชุด/prefix/สิทธิ์จริงและวิธีอ่าน unknown time โดยใช้ [ตาราง review](migration-review.md#t12-mapping-review) คำยืนยัน disposition ไม่ลงชื่อแทนผู้ตรวจ mapping แต่ละแถว
2. ใช้ [เส้นทาง promotion จาก preservation](#local-legacy-promotion) ที่เพิ่มหลัง T09 เมื่อ mapping/reference ผ่าน แยก registry และตรวจ raw/reservations/history ทุกฟิลด์ในฐานซ้อมเดียวกันได้แล้ว ไม่อ้างว่าคำสั่ง preserve ทำ promotion ให้อัตโนมัติ และยังไม่นำข้อมูลจริงเข้าแอป
3. ตรวจ inventory PDF/คำขอค้าง และ HTTP/UI ด้วยข้อมูลจริงที่ mapping ผ่าน แล้วรับรอง counter จาก export รอบสุดท้ายหลังหยุดระบบเก่า
4. ตรวจ cutover/T13 และขออนุมัติ production migration แยก ไม่มีการสร้างเครื่องมือ production หรือเปิดใช้จากรอบนี้

<a id="local-legacy-preservation--ผลตรวจรอบสุดท้าย"></a>
#### ผลตรวจรอบสุดท้าย

- `npm.cmd run test:migration`: 23/23 ผ่าน รวม preservation 9/9, atomic rollback, raw/derived tampering, replay, คำขอแข่งกับ preservation, explicit mapping, source series ที่หาย และ 8 allocations พร้อมกันเหนือ reservation floor
- `npm.cmd run test:e2e`: 26/26 ผ่าน รวม HTTP/browser preservation 3/3: ข้อมูลเก็บแยกไม่หลุดเข้า history, gate ปฏิเสธการออกเลข, counter ถูกย้อน/ลบแล้วไม่ reuse เลข
- issuance regression 7/7 และ auth provider 9/9 ผ่าน
- lint/typecheck/build และ production isolation 3/3 ผ่าน
- QA อิสระรัน preservation 9/9 และตรวจ actual snapshot summary/reservation source IDs ครบ ไม่พบข้อขวางค้างในขอบเขต local

Schema เป็น additive สำหรับฐานจำลองใหม่ที่ runner สร้าง ถ้ามี dev:local รุ่นก่อนเปิดอยู่ ให้เริ่ม runner ใหม่เพื่อสร้าง schema ชุดนี้ ไม่ได้รัน ALTER กับฐานเดิมและไม่มี migration production จากรอบนี้


<a id="local-legacy-promotion"></a>

## local-legacy-promotion.md

ต้นฉบับ: `docs/specs/local-legacy-promotion.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="local-legacy-promotion--t12--ตรวจ-mapping-และซ้อมนำประวัติจาก-preservation"></a>
### T12 — ตรวจ mapping และซ้อมนำประวัติจาก preservation

พัฒนา 13 พฤศจิกายน 2026 (Asia/Bangkok) ต่อจาก preservation ตาม ADR 0001 รองรับประวัติ metadata ขั้นต่ำในฐานซ้อมใหม่ ไม่ใช่เครื่องมือ production และไม่ใช่การตรวจรับ mapping ข้อมูลจริง

<a id="local-legacy-promotion--สิ่งที่เพิ่ม"></a>
#### สิ่งที่เพิ่ม

- สร้างแบบตรวจรับ JSON จาก snapshot โดยไม่เดา target ID หรือกรอกผู้รับรอง ตรวจ source SHA และ fingerprint ทุกตารางก่อนสร้างแผน
- บังคับการตัดสินใจ map/hold/pending พร้อมผู้ตรวจ วันที่ และหลักฐานสำหรับเจ้าของ หน่วยงาน และชุดเลข รวม review ระดับไฟล์และนโยบายเลขย่อย/เลขซ้ำ/prefix/วันที่/PDF
- สร้างข้อมูลหนังสือจากต้นฉบับโดยตรง ไม่รับสำเนาเรื่อง/เลข/flags ที่แก้จากภายนอก ไม่เปลี่ยน raw ไม่ renumber/dedupe
- เพิ่ม `legacy_promotions` แยก hash mapping/แผนจาก `legacy_batches` ซึ่งยังเก็บ digest ต้นฉบับ จึงซ้อม promotion หลัง preservation ในฐานเดียวกันได้
- ตรวจต้นฉบับ/ข้อมูลกันเลข/disposition ทุกฟิลด์ แล้วนำ history/counters/links/registry เข้า transaction เดียวกันภายใต้ gate ที่ปิดอยู่ dry-run rollback เป็นค่าเริ่มต้น replay ตรวจข้อมูลและ floor ซ้ำ ไม่ซ่อมข้อมูลที่เปลี่ยนเงียบ ๆ
- ตัวนับใช้เลขสูงสุดจาก reservation ทุก source ID ในชุดที่ mapping ผ่าน รวมแถวลับ ยกเลิก หรือเก็บแยก ไม่ใช้เฉพาะจำนวนหนังสือที่เปิดอ่าน
- ไม่เปิดชุดเลข ไม่เพิ่ม grant ไม่เปิด gate ทุก PDF ที่ยังไม่ตรวจจริงยังถือว่าไม่ยืนยัน: หนังสือไม่ลับ/ไม่ยกเลิกค้าง PDF และ block เจ้าของตามกฎเดิม

<a id="local-legacy-promotion--ผลตรวจ-snapshot-จริงรอบนี้"></a>
#### ผลตรวจ snapshot จริงรอบนี้

อ่านไฟล์เดิมที่ได้รับอนุญาต SHA-256 `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82` โดยไม่เชื่อม DB หรือส่งข้อมูลขึ้นแอป ผลอยู่เฉพาะเครื่องใน `.local/t12/mapping-78629b14-c361d059/`:

| รายการ | จำนวน |
|---|---:|
| Raw 6 ตาราง | 383,338 แถว |
| หนังสือ / reservation ต้นทาง | 171,506 |
| หนังสือที่เก็บแยกตาม disposition เดิม | 6 |
| เรื่องว่าง ไม่ผ่านเงื่อนไข metadata ของ importer ใหม่ | 1,845 |
| ที่เหลือรอ mapping | 169,655 |
| ประวัติจริงที่นำเข้าแอป | 0 |
| กลุ่มเลขซ้ำที่ยังรักษา source IDs แยก | 1,308 |
| ข้อค้าง review/mapping | 529 |
| ข้อค้างรวมเรื่องว่าง | 2,374 |

6 + 1,845 + 169,655 = 171,506 ครบ ไม่ลบแถวใด ทั้ง 171,506 เลขยังอยู่ในฐานกระทบยอด reservation เดิม ชุดร่างนี้มี 157 namespace ชุด (155 reference + 2 ชุดที่ reference หาย), 321 รหัสผู้ขอที่ไม่ว่าง และ 45 รหัสหน่วยงานที่ไม่ว่าง ตัวเลขต่างจากตาราง Markdown เดิมซึ่งนับกลุ่ม NULL/ว่างด้วย ไม่ใช่บัญชีคณะที่รับรองแล้ว

เรื่องว่างเป็นข้อเท็จจริง ไม่สรุปว่าเป็นหนังสือเสียหรือเลขว่างที่จงใจจองไว้ ไม่เติมชื่อเรื่องแทนหรือใช้ lastupdate แทนเวลา การเปิดประวัติกลุ่มนี้ต้องรับรองวิธีรักษา/แสดงค่าว่าง หรือ hold ราย source ID พร้อมหลักฐานก่อน ข้อมูลที่ผ่านการตรวจ metadata ไม่พบวันที่ผิดเพิ่ม แต่แถว restricted เดิมยังมีวันที่ขาดตามรายงานก่อนหน้า

ผู้ใช้ตอบในรอบนี้ว่ายังไม่ทราบว่าบัญชีคณะจะใช้รหัสเดิมหรือไม่ จึงไม่แปลงรหัสเดิมเป็น staffId/departmentId ที่ได้รับความเชื่อถือแทน T13 ไม่อนุมัติ mapping หรือ target references ในนามผู้ใช้

<a id="local-legacy-promotion--สร้างแบบและตรวจความพร้อม-อ่านอย่างเดียว"></a>
#### สร้างแบบและตรวจความพร้อม (อ่านอย่างเดียว)

```powershell
npm.cmd run migration:check -- C:/Users/dench/Desktop/GenBookno_DB.sql.gz
npm.cmd run migration:check -- <snapshot.sql.gz> <reviewed-mapping.json>
```

ทุกครั้งสร้างโฟลเดอร์ใหม่ใต้ `.local/t12/` มี `mapping.json`, `readiness.json`, `README.md` ไม่ทับไฟล์ที่กรอกแล้ว ไม่แก้ชุด review Markdown เดิม และไม่เชื่อม DB Stdout แสดงเฉพาะยอด/hash/เส้นทาง ไม่แสดงรหัสบุคคลหรือเนื้อหาหนังสือ รายละเอียด source ID อยู่ในเครื่องเท่านั้น

review ใช้ `{ "by": "ผู้ตรวจ", "at": "YYYY-MM-DD", "evidence": "หลักฐานการรับรอง" }` ซึ่งต้องเป็นการรับรองจริงจากผู้มีหน้าที่ เครื่องมือตรวจความครบถ้วน ไม่พิสูจน์อำนาจของผู้ลงชื่อแทนองค์กร:

- ทุก source mapping ต้องมี decision เป็น `map` หรือ `hold` พร้อม review; `pending` หรือช่องว่างไม่ผ่าน
- map ต้องมี targetId ชัดเจนและ 1:1 ไม่รวมเจ้าของ/หน่วยงาน/ชุดด้วยความคล้ายชื่อ หรือเพียงเพราะรหัสเหมือนกัน
- series เก็บ sourcePrefix ตรงต้นฉบับ ใช้ yearBasis ตาม T01 (`00006=document_date`, `y` อื่นเป็น `calendar`) ชุดที่ไม่มี reference/prefix/ปี หรือใช้ fiscal ที่แอปยังไม่รองรับ ต้อง hold
- hold ต้องไม่กำหนด targetId/yearBasis สร้าง hold รายหนังสือเพิ่มได้ใน `holds` พร้อม sourceId/review; เลขยังรวมใน reservation floor
- นโยบายห้าข้อใน README ของชุดร่างต้องได้รับการตรวจรับ ไม่ถือว่าการสร้างไฟล์เป็นการอนุมัติ NULL เลขย่อยหรือ prefix ประวัติ
- การตรวจ metadata ทำก่อนรอ identity mapping เพื่อให้เห็นเรื่องว่าง/ยาวเกิน/วันที่ผิดทันที แถว restricted หรือ hold ที่รับรองแล้วไม่ถูกเปลี่ยนข้อมูลเพื่อผ่านเกณฑ์

<a id="local-legacy-promotion--ซ้อมครบเส้นทางเมื่อมีเอกสารรับรองแล้ว"></a>
#### ซ้อมครบเส้นทางเมื่อมีเอกสารรับรองแล้ว

```powershell
npm.cmd run migration:promote:rehearse -- <snapshot.sql.gz> <reviewed-mapping.json> <reviewed-targets.json>
```

คำสั่งปฏิเสธ mapping ที่ยังไม่พร้อมก่อนเริ่ม DB ไม่รับ DB URL เริ่ม MySQL สังเคราะห์ใหม่พอร์ต 3332 เท่านั้น ไม่เปิดเว็บหรือเชื่อมบัญชีคณะ ตั้ง target references ตามไฟล์ที่ตรวจรับและปิด grants ทั้งหมด จากนั้น preserve → dry-run และยืนยัน rollback → commit ในฐานซ้อม → verified replay → ปิดและลบฐานซ้อม รายงานยอด/hash อยู่ `.local/t12/promotion-*/rehearsal.json` ไม่มีการเก็บประวัติจริงให้แอปอ่านหลังจบคำสั่ง

รูปแบบ targets (ใช้ placeholder ต้องกรอกข้อมูลที่รับรองจริง ไม่ใช้ตัวอย่างเป็น mapping):

```json
{
  "sourceSha256": "<64-hex snapshot hash>",
  "mappingFingerprint": "<จาก readiness.json ของ mapping ที่ตรวจรับ>",
  "review": { "by": "<ผู้ตรวจ reference>", "at": "2026-11-13", "evidence": "<หลักฐาน>" },
  "preservationApprovalReference": "<อ้างอิงคำรับรอง preservation>",
  "series": [{ "id": "<target seriesId>", "name": "<ชื่อชุด>", "documentType": "<ประเภทที่รับรอง>" }],
  "departments": [{ "id": "<target departmentId>", "name": "<ชื่อหน่วยงาน ณ วันออก>" }]
}
```

ต้องมี series ครบ target ที่ map และ department ครบที่ใช้ในประวัติ ไม่มีรายการเกินหรือซ้ำ prefix/yearBasis ได้จาก mapping ที่ผูกต้นฉบับ ไม่รับ override ใน targets ประวัตินี้ยังไม่มีผู้รับ/ปลายทาง/ผู้ลงนาม/PDF bytes/issuedAt ที่ normalize ครบ จึงไม่ถือว่าปิด migration เนื้อหาหรือไฟล์จริงแล้ว

<a id="local-legacy-promotion--ซ้อม-http-และหน้าอ่านกับ-snapshot-ที่รับรอง-ac4"></a>
#### ซ้อม HTTP และหน้าอ่านกับ snapshot ที่รับรอง (AC4)

```powershell
npm.cmd run migration:http:rehearse -- <snapshot.sql.gz> <reviewed-mapping.json> <reviewed-targets.json>
```

คำสั่งนี้เป็นการซ้อมแยกจากฐานที่เว็บใช้อยู่ สร้าง MySQL ใหม่บน loopback พอร์ต 3333 และ Next.js พอร์ต 3115 โดยใช้บริการบัญชีจำลองในเครื่องเท่านั้น ไม่เชื่อม CENTRAL หรือรับ URL ฐานปลายทาง ก่อนรันต้องปิดชุดทดสอบที่ใช้ dist `t12-details` เดียวกัน

หลังตรวจ source/mapping/target binding จะ preserve และ promote พร้อมตรวจ rollback/replay จากนั้นตรวจสิทธิ์อ่านผ่าน HTTP และหน้าเว็บด้วยประวัติจริง โดยใช้ตัวตนจำลองที่ผูก owner/department จากแผน การทดสอบนี้พิสูจน์การบังคับสิทธิ์ของแอป ไม่รับรองว่าบุคคลจริงเข้าสู่ระบบหรือได้รับสิทธิ์ออกเลขแล้ว

การทดสอบเดินเลขใช้ผู้ขอเลขจำลองที่ไม่มีประวัติค้างแนบ PDF และมี department `204` ตามข้อยกเว้นเวลาเดิม เปิด grant/ชุดเลข/gate เฉพาะฐานซ้อมชั่วคราว ตรวจเลขต่อเหนือ reservation floor ของปีปัจจุบัน คำขอพร้อมกันและคำขอซ้ำ ไม่แก้ประวัติหรือปลด PDF ค้างของเจ้าของจริง หากไม่มี floor ปีปัจจุบันจะปฏิเสธการซ้อมแทนการอ้างผลต่อเลขจาก scope ว่าง

ก่อนจบต้องคืน gate เป็น blocked ปิด grants/ชุดเลข และปิดบริการพร้อมลบ datadir ที่สร้างเอง รายงาน aggregate กับ diagnostic ส่วนตัวอยู่ใต้ `.local/t12/http-*/` ไม่เผยแพร่ log, ภาพ, trace หรือข้อมูลหนังสือ การผ่าน AC4 ยังไม่แทน AC2 หรือคำอนุมัติ production/cutover

ตรวจวงจรปิดเว็บแยกจากข้อมูลจริงได้ด้วย `npm.cmd run test:migration:http:process` ซึ่งใช้ Next.js จริงบนพอร์ต/dist เดียวกัน จึงต้องรันแยกจาก rehearsal และ E2E อื่น การปิดใช้ IPC ไปยัง process ที่ runner สร้าง แล้วให้ Next.js ปิด worker ของตัวเอง รวมการรับคำสั่งปิดระหว่างเริ่มทำงาน ไม่ต้องใช้สิทธิ์ค้นหา process tree ของ Windows

<a id="local-legacy-promotion--schema-และผลทดสอบเดิม"></a>
#### Schema และผลทดสอบเดิม

เพิ่มตาราง registry แบบ additive ใน `tools/migration/schema.sql` สำหรับฐานซ้อมใหม่ แอป DB user ไม่มีสิทธิ์อ่าน registry/raw/disposition ถ้ามี dev:local รุ่นก่อนเปิดอยู่ ให้เริ่ม runner ใหม่ ไม่มีการ ALTER ฐานเดิมหรือ migration production ในรอบนี้

ผลตรวจรอบนี้:

- `npm.cmd run test:migration`: 38/38 รวมการตรวจ mapping/source/metadata, CLI ปฏิเสธ draft ก่อนเริ่ม DB, ซ้อมครบด้วย fixture, atomic rollback, verified replay, raw/history/reservation tampering, counter rewind และสิทธิ์ DB principal
- `npm.cmd run test:e2e -- tests/migration.spec.mjs tests/preservation.spec.mjs`: 7/7 รวม source-bound promotion หลัง preservation และสิทธิ์ HTTP/หน้าเว็บของ history/search โดย gate ยังปิด
- `npm.cmd run test:issuance`: 12/12; production isolation 3/3
- lint/typecheck/build ผ่าน QA อิสระตรวจไม่เหลือ finding ในขอบเขตที่พัฒนา

บันทึกใน [ticket T12](../tickets/12-legacy-migration.md) และ [ตาราง review](migration-review.md#t12-mapping-review) T12 ยังคง 3/6 เพราะ mapping บัญชีจริง/วิธีจัดการเรื่องว่าง/ไฟล์/การตรวจรับข้อมูลจริงและ cutover ยังไม่ครบ

