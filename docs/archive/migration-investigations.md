# T12 anomaly and reference investigations

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/t12-anomaly-investigation.md](#t12-anomaly-investigation)
- [docs/specs/t12-duplicate-investigation.md](#t12-duplicate-investigation)
- [docs/specs/t12-reference-investigation.md](#t12-reference-investigation)

<a id="t12-anomaly-investigation"></a>

## t12-anomaly-investigation.md

ต้นฉบับ: `docs/specs/t12-anomaly-investigation.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-anomaly-investigation--t12--ผลตรวจเจาะปัญหา-55-รายการ"></a>
### T12 — ผลตรวจเจาะปัญหา 55 รายการ

ตรวจ 13 พฤศจิกายน 2026 (Asia/Bangkok) · [ตารางตรวจรับ](migration-review.md#t12-mapping-review) · [Ticket T12](../tickets/12-legacy-migration.md)

**ตรวจครบ 55 รายการปัญหา; ผู้ใช้รับรองแนวทางเก็บแยกแล้ว แต่ไม่รับรองค่าซ่อมหรือ mapping** ผลตรวจในรายงานนี้อ่าน snapshot และ source local อย่างเดียว ไม่รัน PHP/SQL ไม่เปลี่ยนข้อมูลเดิม ผล implementation/ซ้อมเก็บแยกอยู่ใน [รายงาน preservation](migration-preservation.md#local-legacy-preservation) คง T12 ที่ 3/6

ข้อมูลรายละเอียดเก็บเฉพาะ `.local/t12/investigation-78629b14-f5cb0583/README.md` พร้อม `evidence.json` ซึ่งระบุ snapshot SHA-256 เดิมและ hash ของไฟล์ source ที่ตรวจ ตารางเดิม `05-anomalies.md` มีข้อเสนอและลิงก์หลักฐานครบ 55 ช่อง ช่องผู้รับรองและสถานะยังคงรอตรวจรับ

<a id="t12-anomaly-investigation--ผลตรวจจาก-snapshot"></a>
#### ผลตรวจจาก snapshot

| กลุ่มปัญหา | จำนวน occurrence | ข้อเท็จจริงที่พบเพิ่ม | ข้อเสนอเพื่อรอรับรอง |
|---|---:|---|---|
| A03 + A04 + ส่วนหนึ่งของ A05 | 12 ปัญหาใน genbook 4 แถวเดียวกัน | ทั้ง 4 แถวมี publish=NULL, status=n, secret=0, ผู้ขอ NULL, หน่วยงาน/ผู้กรอกว่าง, เรื่อง/วันที่/เวลา NULL และไม่มี child ผู้รับหรือปลายทาง | เก็บ raw/source ID และกันเลขในแผนกระทบยอด แยก metadata ที่ระบุตัวตน/สิทธิ์ไม่ได้ออกจากหน้าอ่านปกติ ไม่เติมเจ้าของหรือ publish ตามค่า default |
| A05 ที่เหลือ | 2 แถว | มีวันที่หนังสือ ผู้ขอ หน่วยงาน ผู้กรอก เรื่องและ reference ไฟล์ แต่ user_datetime=NULL; lastupdate มีค่าและเป็นคนละวันกับวันที่หนังสือ | เก็บวันที่เดิม เวลาออกเลขยังไม่ทราบ ไม่ใช้ lastupdate เที่ยงคืน หรือวัน import แทน; reference ไฟล์ไม่ได้ยืนยันว่ามีไฟล์จริง |
| A02 | 2 แถว | อ้างชุด 00096/00097 ซึ่งไม่อยู่ใน bookdept แม้ normalize รหัส; ทั้งสองเป็นสถานะ c และมีวันที่/ตัวตน/child ต้นทาง | คงเลขและสถานะยกเลิก พัก mapping ชุด ค้น reference จาก backup ก่อนจับคู่; ห้ามย้ายไปชุดใกล้เคียง |
| A06 | 35 child rows | อ้าง parent ที่ไม่มี 34 รหัส; ไม่พบ parent เมื่อ normalize รหัสตัวเลขด้วย | เก็บ orphan แยกตาม source ID และ parent ID เดิม ค้น backup/audit/ทะเบียนก่อนกู้ความสัมพันธ์ |
| A07 | 4 child rows | อ้าง parent ที่ไม่มี 4 รหัส ซึ่งอยู่ใน 34 รหัสของ A06 แล้ว | ตรวจร่วม parent กลุ่มเดียวกัน ไม่สร้างหนังสือแม่สมมติหรือผูกกับแถวข้างเคียง |

รวมเป็น **8 แถวหนังสือหลัก + 39 แถว child = 47 แถวต้นทางที่ได้รับผลกระทบ** แต่มี 55 ปัญหาเพราะบางแถวมีหลายปัญหา Parent ที่หายรวม 34 รหัส ไม่ใช่ 38 รหัส และไม่มี orphan ที่อ้าง parent ID 0

ค่าที่ตรวจว่าเป็น datetime ผิดปกติทั้ง 6 เป็น NULL จริง ไม่ใช่ empty string หรือวันที่ปีศูนย์ ไม่มีหลักฐานใน snapshot นี้พอกู้ชุดที่ขาด เจ้าของที่ขาด หรือเวลาขอที่หายไป

<a id="t12-anomaly-investigation--หลักฐาน-source-และขอบเขตข้อสรุป"></a>
#### หลักฐาน source และขอบเขตข้อสรุป

อ้างอิงไฟล์ภายใต้ `C:/laragon/www/book-number/` เป็น source local ปัจจุบัน ไม่ถือว่าตรง production ในวันที่เกิดข้อมูล ไม่ execute โค้ดเดิม

| หลักฐาน | ไฟล์ / บรรทัดที่ตรวจ | สิ่งที่โค้ดแสดง | สิ่งที่ยังสรุปไม่ได้ |
|---|---|---|---|
| E01 | application/models/genbook/genbook_model.php:318–352 | มีโค้ดสร้างเลขว่างที่เว้น owner/dept/time/flags แต่ block นี้ถูก comment ใน source ปัจจุบัน | สรุปไม่ได้ว่า 4 แถวข้อมูลขาดเป็นเลขว่าง เพราะค่าจริงต่างกัน รวมเรื่องและวันที่เป็น NULL |
| E02 | genbook_model.php:271–272, 358–373 | อ่าน publish จาก POST; add ตั้ง default เฉพาะ secret แล้วเก็บ publish ตาม input | UI default ไม่ใช่หลักฐานให้เปลี่ยน publish=NULL เป็น false หรือ true |
| E03 | genbook_model.php:648–650 | update ตรวจ `!empty(publish)` จึงข้าม string "0" ตามความหมาย PHP | เป็นกลไกที่อาจคง NULL/1 เดิม ไม่พิสูจน์ว่าทุกแถวเกิดจากเส้นทางนี้ |
| E04 | genbook_model.php:631–670, 676–701 | update parent ตาม config แล้วเขียน children ต่อโดยไม่ตรวจ parent existence/affected rows ในเส้นทางที่ตรวจ | อาจสร้าง orphan เมื่อ config อ้าง parent ที่ไม่มี แต่ยังไม่มี runtime/log ยืนยันสาเหตุของ 39 แถว |
| E05 / E08 | application/models/genbook/bookdept_model.php:238–252 และ application/controllers/bookmanage.php:313–330 | model มีการลบชุดโดยไม่ตรวจ genbook แต่ body ของ controller del ถูก comment ปัจจุบัน | สรุปไม่ได้ว่าชุด 00096/00097 ถูกลบด้วยเส้นทางนี้ |
| E06 | genbook_model.php:370 และเส้นทาง update | add ปกติเขียนเวลาปัจจุบัน ส่วน update เขียน lastupdate | ไม่ใช้ lastupdate แทน issuedAt และยังไม่รับรอง timezone ของ datetime เก่า |
| E07 | genbook_model.php:652–654 | ยกเลิกด้วย status=c ไม่ลบ parent | ใช้ cancellation อธิบายว่า parent ของ orphan ถูกลบไม่ได้ |

จากการค้น application controllers/models ไม่พบเส้นทางลบ/TRUNCATE parent genbook ในขอบเขตที่ตรวจ จึงไม่อ้างว่า orphan เกิดจากการลบหนังสือจริง อาจต้องใช้ backup/log หรือประวัติ source รุ่นเก่าเพิ่มเติม

<a id="t12-anomaly-investigation--หลักฐานที่ต้องหาเพิ่มก่อนเปลี่ยนค่าจริง"></a>
#### หลักฐานที่ต้องหาเพิ่มก่อนเปลี่ยนค่าจริง

อัปเดตจากผู้ใช้ 13 พฤศจิกายน 2026: **ไม่มี backup/export เก่าหรือทะเบียนเพิ่มเติม** จึงไม่คาดหวังว่าจะกู้ค่าจริงจากหลักฐานที่มีตอนนี้ ข้อเสนอด้านล่างยังไม่ใช่ผลรับรอง และไม่ใช้ความคล้ายคลึงแต่งค่าที่ขาด

| กลุ่ม | สิ่งที่ต้องหา | ผลที่ต้องให้ผู้รับรองตัดสินใจ |
|---|---|---|
| 4 แถวข้อมูลขาดหลายฟิลด์ | backup/ทะเบียนเลขเดิมที่อธิบายวัตถุประสงค์และเจ้าของ หรือยืนยันว่าเป็นข้อมูลกันเลข | เก็บแบบข้อมูลกันเลขหรือประวัติจำกัดสิทธิ์อย่างไร โดยไม่สร้างเจ้าของ/วันที่เทียม |
| 2 แถวเวลาขอ NULL | log/backup ที่มีเวลาสร้าง หากไม่มีให้รับรองรูปแบบแสดงเวลาไม่ทราบ | รองรับ missing issuedAt โดยรักษาวันหนังสือเดิม; timezone ยังแยกตรวจ |
| 2 แถวอ้างชุดหาย | export/reference เก่าของ bookdept 00096/00097 และความสัมพันธ์ต้นทาง | mapping ประวัติและการกันเลขของชุดเดิม ห้ามอนุมานว่าเป็นชุดอื่น |
| 34 parent IDs ที่หาย | backup/audit/ทะเบียนเดิมค้นด้วย parent ID ซึ่งแจกแจงพร้อม child IDs ในรายงานเฉพาะเครื่อง | กู้ parent ที่พิสูจน์ได้หรือรับรองให้เก็บ orphan แยก; ไม่จับคู่จากเลข/ชื่อที่คล้ายอย่างเดียว |

ค้นไฟล์ `.sql`, `.gz`, `.zip` ใน source เดิม และไฟล์ชื่อเกี่ยวกับ GenBook/Bookno/Book-number ที่ระดับบนของ Desktop แล้ว พบเพียง snapshot เดิม ไม่มี backup เพิ่มในขอบเขตที่ค้น ไม่ได้ค้นทุกโฟลเดอร์หรือเชื่อมฐานข้อมูลจริง จึงยังไม่อ้างว่าไม่มี backup อยู่ที่อื่น

<a id="t12-anomaly-investigation--ข้อเสนอเมื่อไม่มีหลักฐานกู้ข้อมูลเพิ่ม"></a>
#### ข้อเสนอเมื่อไม่มีหลักฐานกู้ข้อมูลเพิ่ม

ผู้ใช้ตอบ “ยืนยัน” ต่อแนวทางรักษาต้นฉบับ แยกข้อมูลที่ระบุตัวตน/ชุดไม่ได้ รักษาเวลาไม่ทราบ และกันเลขเดิม เมื่อ 13 พฤศจิกายน 2026 จึงรับรอง **แนวทางเก็บในตารางนี้** แล้ว ดู [ADR 0001](../adr/0001-preserve-unresolved-legacy-history.md) ไม่ถือว่าเป็นการยืนยันค่าทดแทนหรือจับคู่บัญชี/ชุดแทนผู้ตรวจ

| ข้อมูลต้นทาง | แนวทางเก็บที่เสนอ | สิ่งที่ยังไม่ทำ / ต้องรับรอง |
|---|---|---|
| 4 แถวที่ขาดเจ้าของ เรื่อง วันที่ และสิทธิ์บางส่วน | เก็บ raw/source ID ในส่วนแยกที่หน้าอ่านปกติไม่เข้าถึง และรวมเลขหลัก/แทรกเดิมในการกระทบยอดกันเลข | ไม่สร้างบัญชีรวม ไม่เติม publish หรือวันที่ปลอม ต้องรับรองวิธีเก็บข้อมูลกันเลขและสิทธิ์ผู้ดูแล |
| 2 แถวที่มีวันหนังสือแต่ไม่มีเวลาสร้าง | เก็บวันเดิม และรักษาเวลาเป็นไม่ทราบ ไม่ใช้ lastupdate แทน | จะนำเข้า history ขั้นต่ำได้หลัง mapping เจ้าของ/ชุด/สิทธิ์ผ่าน และรับรองการแสดงเวลาไม่ทราบ; ไม่ถือว่าปัญหาเวลาได้รับการซ่อมแล้ว |
| 2 แถวยกเลิกที่อ้างชุด 00096/00097 ซึ่งหาย | เก็บ raw/รหัสชุด/ปี/เลข/สถานะเดิมแยก และจดเลขที่ต้องกันภายใต้รหัสชุดเดิม | ยังไม่จับคู่เข้าชุดอื่น ไม่สร้าง prefix แทน ไม่เปิดออกเลขชุดที่ mapping ไม่ผ่าน |
| child 39 แถวที่ parent หาย | เก็บแยกครบพร้อม child ID และ parent ID เดิม ไม่แสดงเป็นผู้รับของหนังสืออื่น | parent ID ไม่ใช่เลขหนังสือ จึงอนุมานชุด/ปี/เลขเพื่อกันเลขเพิ่มจาก child เพียงอย่างเดียวไม่ได้ |

การแยกเก็บต้องรักษาทุกแถว ไม่ทำให้เลขที่มีอยู่ในหนังสือหลักหลุดจากฐานกระทบยอด และไม่เปิดอ่าน metadata ที่ยังกำหนดสิทธิ์ไม่ได้ มี implementation/ซ้อม preservation แล้วตามแนวทางที่ยืนยัน ส่วน importer normalized ยังคงกำหนดให้ mapping ครบ ไม่ข้าม validation และยังไม่ promote ข้อมูลจริงเข้าแอป

<a id="t12-anomaly-investigation--การสร้างหลักฐานซ้ำ"></a>
#### การสร้างหลักฐานซ้ำ

```powershell
node tools/migration/investigate-anomalies.mjs C:/Users/dench/Desktop/GenBookno_DB.sql.gz .local/t12/review-78629b14-1bfc23be C:/laragon/www/book-number
```

เครื่องมือเช็ก hash ให้ตรงกับชุด review และกระทบยอดทุก occurrence กับ snapshot สร้างรายงานใหม่ใน `.local/t12/` แล้วเติมเฉพาะช่องข้อเสนอที่ว่างใน `05-anomalies.md` ไม่ทับผลพิจารณาที่มีแล้ว ไม่แก้ผู้รับรองหรือสถานะ และหยุดหากไฟล์ review เปลี่ยนระหว่างวิเคราะห์

<a id="t12-anomaly-investigation--ผลตรวจรอบนี้"></a>
#### ผลตรวจรอบนี้

- QA อิสระตรวจ exact keys ครบ 55 รายการไม่ซ้ำ ตรวจยอด 47 แถว/34 parent IDs, source hash และบรรทัดอ้างอิงผ่าน ช่องรับรองยังว่างและสถานะยัง pending ทุกแถว
- `npm.cmd run lint` และ `npm.cmd run typecheck` ผ่าน
- `npm.cmd run test:migration` ผ่าน 11/11 รวม CLI investigation ที่ตรวจไม่ทับผลพิจารณาเดิม การทำซ้ำ และการปฏิเสธ snapshot คนละ hash
- ไม่แก้พฤติกรรมแอปหรือ schema รอบนี้ จึงไม่รัน E2E/build ใหม่ ผล E2E/build รอบก่อนแยกอยู่ในรายงาน local migration


<a id="t12-duplicate-investigation"></a>

## t12-duplicate-investigation.md

ต้นฉบับ: `docs/specs/t12-duplicate-investigation.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-duplicate-investigation--t12--ผลวิเคราะห์เลขซ้ำ-1308-กลุ่ม"></a>
### T12 — ผลวิเคราะห์เลขซ้ำ 1,308 กลุ่ม

ตรวจ 13 พฤศจิกายน 2026 (Asia/Bangkok) · [ตารางตรวจรับ](migration-review.md#t12-mapping-review) · [Ticket T12](../tickets/12-legacy-migration.md)

สถานะ: **วิเคราะห์ครบและเสนอรายกลุ่มแล้ว ยังรอรับรอง** ไม่ลบ รวม เปลี่ยนเลข เปลี่ยนสถานะ หรือรวมสิทธิ์อ่าน ไม่เลือก source ID หลักอัตโนมัติ คง T12 ที่ 3/6

ใช้ snapshot SHA-256 `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82` เดิมแบบอ่านอย่างเดียว ไม่เชื่อม DB/รัน PHP รายงานรายกลุ่มและ `evidence.json` อยู่ใน `.local/t12/duplicates-78629b14-a5af5e17/` ซึ่งไม่เข้า Git เติมข้อเสนอครบ 1,308 ช่องใน `04-duplicates.md` ของชุด review เดิมแล้ว โดยรักษาช่องผู้รับรองและสถานะรอตรวจรับ

<a id="t12-duplicate-investigation--จำนวนและประเภทที่ตรวจพบ"></a>
#### จำนวนและประเภทที่ตรวจพบ

| รายการ | ผลตรวจ |
|---|---:|
| กลุ่มเลขซ้ำ (ชุด/ปี/เลขหลัก/เลขแทรก NULL=0) | 1,308 กลุ่ม |
| source rows ในกลุ่มเหล่านี้ทั้งหมด | 2,632 แถว |
| แถวเกินจากหนึ่งแถวต่อกลุ่ม (ไม่ใช่จำนวนที่จะลบ) | 1,324 แถว |
| กลุ่มละ 2 / 3 / 4 แถว | 1,294 / 12 / 2 กลุ่ม |
| สถานะ n ทุกแถว | 1,287 กลุ่ม |
| มีทั้ง n และ c | 20 กลุ่ม |
| สถานะ c ทุกแถว | 1 กลุ่ม |
| กลุ่มที่ค่า numbering key ดิบต่างกันก่อน normalize | 0 กลุ่ม |

เลขซ้ำชุดนี้จึงไม่ได้เกิดเฉพาะจากการตัดศูนย์นำหน้าหรือรวมเลขแทรก NULL กับ 0: ค่า key ดิบของแถวในแต่ละกลุ่มตรงกันอยู่แล้ว ข้อค้นพบนี้ไม่ใช่หลักฐานยืนยันสาเหตุการเกิดรายการซ้ำ

| ประเภท | เกณฑ์เปรียบเทียบ | กลุ่ม | แถว | ข้อเสนอสำหรับตรวจรับ |
|---|---|---:|---:|---|
| C1 | genbook ทุกฟิลด์ยกเว้น source ID ตรงกัน และ child payload multisets ตรงกันทุกแถวในกลุ่ม | 32 | 74 | เก็บ source ID ทุกตัวต่อไป แม้ค่าที่สังเกตตรงกัน; ไม่ถือเป็นคำอนุมัติลบหรือรวมคำขอ |
| C2 | ชุดฟิลด์เนื้อหา/สิทธิ์ที่ระบุด้านล่างและ child multisets ตรงกัน แต่ metadata อื่นต่าง | 0 | 0 | เครื่องมือรองรับการแยกประเภทนี้ แต่ snapshot นี้ไม่พบกลุ่มดังกล่าว |
| C3 | ชุดฟิลด์เนื้อหา/สิทธิ์หรือ child multisets ต่างกัน | 1,276 | 2,558 | เก็บเป็นประวัติเลขชนแยกราย source ID ให้ผู้รับรองตรวจความต่าง ไม่เลือกแถวล่าสุดแทนทุกแถว |

ชุดฟิลด์ C2 ได้แก่ `title`, `endorser_type`, `endorser`, `document_file`, `document_extension`, `date_request`, `user_request`, `user_dept`, `user_login`, `secret`, `publish` ส่วน status, reason_cancel, user_datetime, lastupdate และ key เลขดิบไม่ใช่ฟิลด์เนื้อหาในเกณฑ์ C2 แต่ยังอยู่ในการเทียบแบบ C1

เปรียบเทียบข้อความตามค่าดิบแบบ case-sensitive ไม่ trim หรือแก้ข้อความ Child comparison ตัดเฉพาะ child PK และ parent ID ออก แล้วเทียบ payload เป็น **multiset ที่รักษาจำนวนแถวซ้ำ** ไม่ใช้ set ที่ทำให้ผู้รับซ้ำหาย Source query ของ child ที่ตรวจไม่มี ORDER BY จึงไม่ถือว่าการเทียบโดยไม่สนลำดับนี้เป็นคำยืนยันลำดับการแสดงผล ต้องรักษา source child ID ไว้

การจัดประเภทต้องผ่านทั้งกลุ่ม กลุ่ม 3–4 แถวที่มีเพียงบางคู่เหมือนกันอาจอยู่ C3 ได้ จึงไม่ใช้ผล C3 อ้างว่าไม่มีคู่ที่ค่าตรงกันเลย

<a id="t12-duplicate-investigation--ความต่างที่กระทบสิทธิ์และการกระทบยอด"></a>
#### ความต่างที่กระทบสิทธิ์และการกระทบยอด

จำนวนด้านล่างเป็นแกนวิเคราะห์ที่อาจซ้อนกัน ห้ามบวกรวมเป็นจำนวนกลุ่มใหม่:

| สิ่งที่ต่างภายในกลุ่ม | จำนวนกลุ่ม | ผลต่อการตรวจรับ |
|---|---:|---|
| user_request มากกว่าหนึ่งค่า | 718 | ต้องจับคู่เจ้าของแต่ละ source ID ห้ามเลือกเจ้าของคนเดียวแทนทั้งกลุ่ม |
| (secret, publish) มากกว่าหนึ่งค่า | 236 | ห้ามรวมสิทธิ์อ่านหรือเผยแพร่ metadata ของแถวลับผ่านแถวอีกตัวที่เลขเดียวกัน |
| ผู้รับ genbook_inform payload/multiplicity ต่าง | 797 | ห้ามรวมรายชื่อผู้รับเป็นชุดเดียว ต้องรักษาความสัมพันธ์ต้นทางราย source ID |
| ปลายทาง genbook_dept payload/multiplicity ต่าง | 69 | ต้องตรวจปลายทางแยกรายรายการ |
| user_datetime มีค่าและตรงกันทุกแถว | 198 | ความละเอียดเวลาใน dump ไม่พิสูจน์ว่าคือคำขอเดียวกันหรือสาเหตุ concurrency |

ทั้ง 20 กลุ่มที่มี n/c ต้องคงสถานะของทุกแถว เลขยกเลิกยังรวมในการกันชน ไม่เลือก n เป็นตัวแทนแล้วลบ c และไม่คืนเลขยกเลิกไปจัดสรรใหม่

ยังไม่ได้ตรวจไฟล์ PDF จริง ชื่อเรื่องหรือ file reference ที่ตรงกันไม่พิสูจน์ว่าไฟล์/คำขอเดียวกัน และชื่อหรือ path ที่ต่างกันก็ไม่พิสูจน์ว่า bytes ต่าง ต้องตรวจ inventory/ไฟล์ตาม T07 แยก

<a id="t12-duplicate-investigation--แนวทางเสนอสำหรับ-normalized-history-และการเดินเลข"></a>
#### แนวทางเสนอสำหรับ normalized history และการเดินเลข

1. คง snapshot/source ID เป็นเอกลักษณ์ประวัติ เก็บเลขดิบและสถานะเดิมทุกแถว ไม่ใช้เลขหนังสือเป็น primary key
2. อ่านแต่ละแถวตามสิทธิ์เจ้าของ ความลับ การเผยแพร่ และหน่วยงาน ห้ามเปิดกลุ่มเลขซ้ำทั้งหมดให้ผู้ใช้เพียงเพราะอ่านได้หนึ่งแถว
3. แสดง source ID และสถานะเดิมเพื่อแยกประวัติเมื่อผู้ใช้นั้นมีสิทธิ์อ่านหลายแถวที่เลขเดียวกัน ไม่เปิดเผยว่ามีแถวซ่อนซึ่งเขาไม่มีสิทธิ์
4. กระทบยอด counter จากทุกเลขที่ต้องกัน รวมรายการยกเลิกและประวัติที่แยกเก็บเพราะข้อมูลไม่ครบ ไม่ลด counter ตามจำนวนแถวหลังคัดแสดงหรือเลือกตัวแทน
5. ให้ผู้รับรองลงผลพิจารณารายกลุ่มก่อนนำข้อมูลจริงเข้าแอป การมีข้อเสนอครบไม่ได้เป็นการรับรองกลุ่มใด

<a id="t12-duplicate-investigation--สร้างรายงานซ้ำและตรวจสอบ"></a>
#### สร้างรายงานซ้ำและตรวจสอบ

```powershell
node tools/migration/investigate-duplicates.mjs C:/Users/dench/Desktop/GenBookno_DB.sql.gz .local/t12/review-78629b14-1bfc23be
```

เครื่องมือตรวจ snapshot hash/จำนวนกลุ่ม/tuple ของแต่ละกลุ่มและ source ID:status ทุกตัวให้ตรงตารางเดิมก่อนเขียน สร้างโฟลเดอร์ใหม่ แล้วเติมเฉพาะช่องข้อเสนอที่ว่าง ไม่ทับผู้รับรอง ผลพิจารณาที่มี หรือสถานะ และหยุดหากตารางเปลี่ยนระหว่างวิเคราะห์ ไม่รับคำสั่ง dedup/import/approve

<a id="t12-duplicate-investigation--ผลตรวจรอบนี้"></a>
#### ผลตรวจรอบนี้

- QA อิสระกระทบยอด actual snapshot ตรงกับรายงานครบ 1,308 กลุ่ม ตรวจช่องรับรองว่างและสถานะรอตรวจรับทุกกลุ่มผ่าน
- lint/typecheck ผ่าน; `npm.cmd run test:migration` ผ่าน 14/14 รวม child multiset/multiplicity, การแยกกลุ่มทั้งกลุ่ม, การเก็บข้อความผู้ตรวจเดิมเมื่อรันซ้ำ และปฏิเสธ scope/source ID/hash ที่ถูกเปลี่ยน
- เพิ่มการตรวจ schema ครบฟิลด์ genbook และ child payload แบบ fail closed ตามข้อเสนอ QA แล้ว รันทดสอบ duplicate 3/3 และ recompute snapshot จริงซ้ำ ผลเท่าเดิมทุกฟิลด์
- รอบนี้ไม่เปลี่ยนพฤติกรรมแอปหรือ schema จึงไม่รัน build/E2E ใหม่ ไม่เผยแพร่รายละเอียดข้อมูลจริงหรือรายงานใหม่นี้ไป GitHub


<a id="t12-reference-investigation"></a>

## t12-reference-investigation.md

ต้นฉบับ: `docs/specs/t12-reference-investigation.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-reference-investigation--t12--ตรวจหลักฐานข้อยกเว้นชื่อและประเภท"></a>
### T12 — ตรวจหลักฐานข้อยกเว้นชื่อและประเภท

24 พฤศจิกายน 2569 (Asia/Bangkok) · [รายการตรวจรับ](migration-review.md#t12-decision-review)

ตรวจแบบ offline จาก snapshot `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb` กับชุดตรวจรับ `.local/t12/decision-review-d5f97eb2-ab47693c/` สร้างผลใหม่ `.local/t12/reference-investigation-d5f97eb2-95b5a4a1/` ไม่เขียนทับต้นทางหรือคำรับรองเดิม

<a id="t12-reference-investigation--ผลและข้อเสนอ"></a>
#### ผลและข้อเสนอ

ผู้ใช้ตอบ **“รับรองชื่อแสดงผลตามข้อเสนอ”** เมื่อ 24 พฤศจิกายน 2569 สำหรับชุด `00069` เฉพาะ displayName `อว 6801.1001(2)` บันทึก receipt `.local/t12/display-name-approval-d5f97eb2-64b05401/approval.json` ผูก hash manifest/findings ของชุดตรวจนี้ และตรวจ UTF-8/hash หลังเขียนแล้ว ไม่ระบุชื่อผู้รับรองแทนผู้ใช้ที่ยังไม่ได้แจ้งชื่อ ไม่เปลี่ยน prefix `อว 6801.1001(2)\t` สถานะชุด ประเภท หรือฐานข้อมูล ชุดตรวจตั้งต้นยังคง pending ตามเดิมเพื่อรักษาหลักฐาน คำรับรองล่าสุดอยู่ใน receipt แยก

| รายการ | ข้อเท็จจริง | ข้อเสนอที่ยังรอรับรอง |
|---|---|---|
| ชื่อผิดปกติ 1 ชุด | prefix มี TAB U+0009 ต่อท้ายเพียงตัวเดียว parent มีสถานะ 0 และพบประเภทจริงผ่าน parent | ตัด TAB เฉพาะชื่อแสดงผล คง prefix/provenance/สถานะชุดเดิม ไม่เปิดใช้ชุดเลข |
| ประเภทขาด 24 ชุด | อ้างถึง book.idbook ที่ไม่มีใน snapshot รวม 21 รหัส | ขอหลักฐาน parent→type ที่ตรวจที่มาได้ หรือเสนอพักรอหลักฐาน ไม่เดาจาก prefix |

ชุดชื่อผิดปกติมีประวัติต้นทาง 127 รายการ ชุดขาดประเภทมีประวัติรวม 331 รายการ รวม 458 รายการ ตัวเลขนับ raw snapshot ทั้งหมด ไม่ใช่ยอด normalized history หรือการรับรองสิทธิ์ และจำนวนศูนย์ไม่ใช่เหตุอนุมัติลบชุดเลข

<a id="t12-reference-investigation--หลักฐานโค้ดเดิม"></a>
#### หลักฐานโค้ดเดิม

ตรวจแบบอ่านอย่างเดียวที่ `C:/laragon/www/book-number`:

- `application/models/genbook/bookdept_model.php:115–118`: join จาก bookdept.book_idbook → book.idbook → book.typebook_idtypebook → typebook.idtypebook
- `application/controllers/genbook.php:767–775`: ใช้ผล lookup ดังกล่าวเพื่ออ่าน typesecret
- `bookdept_model.php:176–196`: เส้นทางแก้ชุดเลขไม่มีช่องประเภททางเลือกที่ใช้กู้ relation ได้
- `application/models/genbook/book_model.php:187–197`: พบเส้นทางลบ parent โดยไม่มี child check ที่เห็นในฟังก์ชันนี้ แต่ไม่ใช่ข้อพิสูจน์ว่ารหัสที่หายถูกลบด้วยเส้นทางนี้

ชื่อย่อ ชุดที่คล้ายกัน prefix และระดับความลับของหนังสือไม่ยืนยัน relation ที่หายไป การที่โค้ดเดิมคืน secret ว่างเมื่อ join ไม่พบไม่ใช่หลักฐานประเภท

<a id="t12-reference-investigation--ไฟล์ส่วนตัวสำหรับตรวจรับ"></a>
#### ไฟล์ส่วนตัวสำหรับตรวจรับ

- `REVIEW.md`: ชื่อเดิมแบบ JSON escaped ข้อเสนอ display-only ประวัติแยกปี และรายการ parent ที่ต้องขอหลักฐาน
- `findings.json`: source fields ที่จำเป็น control code point สถานะ parent/type ที่พบ จำนวนประวัติ และคำตัดสิน pending/review null
- `summary.json`, `manifest.json`: ยอดรวม hash ผลลัพธ์ 3 ไฟล์ hash snapshot และ hash manifest ของชุดตรวจรับเดิม

ขอหลักฐาน book.idbook, book.typebook_idtypebook และ typebook.idtypebook/typebook ของ 21 parent ที่ขาด พร้อมแหล่งที่มา วัน และผู้รับรอง หรือให้เจ้าของระบบตัดสินใจโดยระบุเหตุผล/หลักฐานจริง ชื่อและประเภทต้องรับรองแยก field ไม่มี DB apply หรือเพิ่มสิทธิ์จากเครื่องมือนี้

<a id="t12-reference-investigation--ทำซ้ำและตรวจสอบ"></a>
#### ทำซ้ำและตรวจสอบ

```powershell
npm.cmd run migration:review:investigate -- .local/legacy-import/native-d5f97eb2131c/source.sql.gz .local/t12/decision-review-d5f97eb2-ab47693c
node --test tools/migration/reference-investigation.test.mjs tools/migration/decision-review.test.mjs tools/migration/reference-names.test.mjs tools/migration/ac2-review.test.mjs
```

เครื่องมือ parse SQL literals โดยไม่ execute SQL ตรวจ source/hash ทั้ง 4 ไฟล์ของชุดตรวจรับก่อนสร้างผลแบบ exclusive ตรวจ pending state และไม่เชื่อมฐาน/เครือข่าย ไม่มีข้อมูลบุคลากรหรือเรื่องหนังสือในผลตรวจ

เทสต์ 20/20, lint และ typecheck ผ่าน QA ตรวจอิสระไม่พบ blocker ในขอบเขต offline และตรวจ hash ชุดจริง 3/3 ตรง คำรับรองชื่อแสดงผล 1 รายการบันทึกหลัง QA ตามคำตอบจริง ส่วนประเภท 24 รายการยัง pending; T12 คง 5/6 และ T13/สิทธิ์จริง/ชื่อหน่วยงาน/ไฟล์/ข้อมูลรอบสุดท้ายยังต้องตรวจรับ ไม่ได้อัปเดต GitHub

