# T12 approved mapping and HTTP rehearsals

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/t12-confirmed-mapping-rehearsal.md](#t12-confirmed-mapping-rehearsal)
- [docs/specs/t12-http-rehearsal.md](#t12-http-rehearsal)

<a id="t12-confirmed-mapping-rehearsal"></a>

## t12-confirmed-mapping-rehearsal.md

ต้นฉบับ: `docs/specs/t12-confirmed-mapping-rehearsal.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-confirmed-mapping-rehearsal--t12--ผลซ้อมนำเข้าหลังรับรอง-mapping"></a>
### T12 — ผลซ้อมนำเข้าหลังรับรอง mapping

20 พฤศจิกายน 2569 (Asia/Bangkok)

อัปเดต 23 พฤศจิกายน 2569: [AC4 ผ่านการซ้อม HTTP/หน้าอ่าน/เลขต่อจากประวัติจริงแล้ว](#t12-http-rehearsal) T12 เป็น **5/6** เหลือ AC2 และ cutover ข้อสรุป 4/6 และรายการค้าง AC4 ด้านล่างเป็นสถานะ ณ รอบซ้อม 20 พฤศจิกายน

ผู้ใช้ตอบ “ยืนยัน” ต่อ [ข้อเสนอ mapping และการเก็บแยก](migration-review.md#t12-mapping-proposal-review) โดยรวมการพักเรื่องว่าง 1,860 รายการและการซ้อมนำเข้าในฐาน local แยก คำรับรองนี้ไม่ใช่การอนุมัติ production migration, cutover, grants หรือการเปิดออกเลขจริง

<a id="t12-confirmed-mapping-rehearsal--การผูกคำรับรอง"></a>
#### การผูกคำรับรอง

- Snapshot SHA-256: `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb`
- หลักฐาน CENTRAL SHA-256: `c334440db80eabe3a06eb901129b43e0b83100d9bd5726df29d3a8591bb0cc61`
- ข้อเสนอที่รับรอง: `.local/t12/proposal-d5f97eb2-1675f390/`
- คำรับรอง/mapping/target references: `.local/t12/approved-d5f97eb2-2697c184/`
- Approved mapping fingerprint: `acb329c374318dbaa07e59287e5ccdb93542acecb8f92c566ca2df5b2e686996`
- Plan fingerprint: `82aeecb73c3671797d524e56bbab68e7c361f3e56b0d5b391946063ba2ad6c01`

ตรวจ hash ต้นฉบับ/หลักฐานและ fingerprint ข้อเสนอก่อนบันทึกคำรับรองทุกระดับ เมื่อถอด review และคืน policies เป็น pending ไฟล์ที่รับรองยังตรงกับข้อเสนอเดิมทุก decision ไม่เปลี่ยน owner/department/series/hold ระหว่างรับรอง ไม่เขียนทับไฟล์รอบก่อน

ผู้รับรองใน artifact ระบุเป็น `user (explicit conversation confirmation)` พร้อมวันที่และ reference ไป `approval.json` ซึ่งเก็บคำตอบจริง ไม่สมมติชื่อบุคลากรหรือใช้คำรับรองจำลองกับข้อมูลจริง

<a id="t12-confirmed-mapping-rehearsal--ขอบเขตฐานซ้อม"></a>
#### ขอบเขตฐานซ้อม

ใช้ `tools/migration/rehearse-promotion.mjs` เดิม สร้าง MySQL ใหม่บน `127.0.0.1:3332` ไม่รับ URL ฐานปลายทางจากผู้ใช้ ไม่เชื่อม CENTRAL หรือฐานหนังสือต้นทาง ไม่เปลี่ยนฐานที่เว็บใช้บน 3306

Target references ประกอบด้วย 154 ชุดเลขและ 43 หน่วยงานที่ปรากฏจริงในประวัติที่นำเข้ารอบซ้อม จาก 44 หน่วยงานที่รับรอง mapping ชื่อหน่วยงาน ชื่อชุดและประเภทในฐานซ้อมใช้ label ที่ขึ้นต้น `T12 rehearsal` อย่างชัดเจน เพราะยังไม่ได้รับรองชื่อแสดงผลครบทุก reference ไม่ใช้ label นี้เป็นชื่อหน่วยงาน/ประเภทจริง Prefix และ year basis ยังคงค่าที่รับรองตาม source mapping

<a id="t12-confirmed-mapping-rehearsal--ผลกระทบยอดจริง"></a>
#### ผลกระทบยอดจริง

| รายการ | จำนวน |
|---|---:|
| Raw source rows ที่ตรวจทุกฟิลด์ | 384,725 |
| หนังสือต้นทาง / source reservations | 172,131 |
| ประวัติที่นำเข้าในฐานซ้อม | 170,257 |
| หนังสือเก็บแยกตาม mapping ที่รับรอง | 1,874 |
| รายการ unresolved / invalid ในแผน | 0 / 0 |
| Metadata/details ที่ตรวจคู่กับประวัติ | 170,257 |
| พื้นตัวนับเลขหลักที่ seed และตรวจในฐานซ้อม | 490 ชุด/ปี |
| Reservation scopes ที่ยังอยู่ใน namespace เดิมที่พัก | 2 |
| กลุ่มเลขซ้ำเดิมที่รักษา source IDs | 1,308 |
| ประวัติที่คงเวลาไม่ทราบตามต้นฉบับ | 2 |
| Grants ที่เปิดใช้ | 0 |

170,257 + 1,874 = 172,131 เลขซ้ำเดิมยังรักษาเป็นข้อยกเว้น ไม่อ้างว่าประวัติทั้งหมดมีเลขไม่ซ้ำกัน การเทียบทุก field/source ID/number tuple ยืนยันว่าไม่เปลี่ยนเลขหรือรวมประวัติ พื้นตัวนับรวม reservation ของหนังสือที่พัก ยกเลิก และเลขแทรก ไม่ใช้จำนวนแถวที่ค้นเจอเป็นฐาน

ขั้นซ้อมผ่านครบ:

1. Preservation เก็บ raw/reservations/dispositions และตรวจทุกฟิลด์
2. Promotion แบบ dry-run แล้ว rollback; จำนวน history/promotion registry/counters/reservation links ที่เกิดใหม่กลับเป็นศูนย์
3. Commit ในฐานซ้อม และเทียบ history/รายละเอียด/reference/counter floors กับแผนทุกฟิลด์
4. Replay mapping/source เดิม ตรวจว่าข้อมูลครบและไม่สร้างซ้ำ
5. ตรวจ gate เป็น `blocked`, grants ที่ active เป็นศูนย์ และชุดที่ map ยัง disabled
6. ปิดฐานซ้อม ลบเฉพาะ datadir ที่ bootstrap สร้างไว้ภายใต้ `.local/test-mysql/<id>/data` และตรวจพอร์ต 3332 ปิดแล้ว

<a id="t12-confirmed-mapping-rehearsal--หลักฐานเฉพาะเครื่อง"></a>
#### หลักฐานเฉพาะเครื่อง

- `.local/t12/promotion-d5f97eb2-9f2bd982/rehearsal.json`: aggregate report จาก runner
- `.local/t12/approved-d5f97eb2-2697c184/rehearsal-result.json`: report พร้อมผลตรวจ datadir ถูกลบและพอร์ต 3332 ปิด
- `.local/t12/approved-d5f97eb2-2697c184/approval.json`: ขอบเขตคำรับรองจริง
- `.local/t12/approved-d5f97eb2-2697c184/rehearsal-console.log`: log ส่วนตัว ไม่เผยแพร่เพราะ diagnostic อาจมีข้อมูล source

ไฟล์รายงานคงอยู่ แต่ฐานซ้อมถูกลบหลังตรวจสำเร็จ จึงไม่ถือว่าประวัติชุดนี้เข้าแอปถาวรแล้ว ไม่มีการเปิด legacy download API หรือรับรองว่า PDF ย้ายครบ

<a id="t12-confirmed-mapping-rehearsal--การตรวจสอบและสถานะ-t12"></a>
#### การตรวจสอบและสถานะ T12

- Actual-data rehearsal exit 0; `dryRunVerified`, `replayVerified`, `rawAndHistoryEveryFieldVerified`, `dataDirectoryRemoved`, `isolatedPortClosed` เป็น true
- Lint/typecheck ผ่าน
- Issuance/backdated regression 12/12 ผ่านในฐานสังเคราะห์แยกหลังจบซ้อม ทดสอบกติกาเวลา การรอ lock ข้ามปี rollback/replay ผลนี้ไม่แทนการทดสอบ HTTP/คำขอพร้อมกันบนประวัติจริงตาม AC4
- QA อิสระตรวจคำรับรอง/source binding/ขอบเขตฐานแยก และผล rehearsal/cleanup

T12 ผ่าน **4/6 ข้อ (AC1, AC3, AC5, AC6)**: AC3 มีผล dry-run กระทบยอด/ความสัมพันธ์/เลขเดิม rollback และ replay จาก snapshot จริง พร้อมแผน rollback เดิมใน [คู่มือ migration](migration-preservation.md#local-legacy-migration)

ยังไม่ผ่าน:

- **AC2:** ตรวจรับข้อมูลรอบสุดท้าย สิทธิ์ชุดเลข รายละเอียด target references/ชื่อแสดงผล ไฟล์และเวลาที่เกี่ยวข้องให้ครบก่อนเปิดจริง Mapping/การเก็บแยกที่รับรองรอบนี้ไม่แทนสิทธิ์และข้อมูลที่ยังไม่ตรวจรับ
- **AC4:** หลักฐานหน้าเว็บ/HTTP ว่าประวัติที่นำเข้าจริงอ่านตามสิทธิ์ และเดินเลขต่อโดยไม่ชน รวมกรณีคำขอพร้อมกัน/ส่งซ้ำในฐานแยก

`readyForLocalPromotion=true` หมายถึงแผนที่รับรองพร้อมซ้อมเฉพาะ local ไม่ใช่ production readiness; `productionReady=false`, gate blocked และไม่มีการเปิดออกเลขจริง


<a id="t12-http-rehearsal"></a>

## t12-http-rehearsal.md

ต้นฉบับ: `docs/specs/t12-http-rehearsal.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="t12-http-rehearsal--t12--ac4-อ่านประวัติจริงและเดินเลขต่อผ่าน-http-ในฐานซ้อม"></a>
### T12 — AC4: อ่านประวัติจริงและเดินเลขต่อผ่าน HTTP ในฐานซ้อม

23 พฤศจิกายน 2569 (Asia/Bangkok) · [T12](../tickets/12-legacy-migration.md) · [ผลรับรอง mapping และซ้อมรอบก่อน](#t12-confirmed-mapping-rehearsal)

<a id="t12-http-rehearsal--ขอบเขตและการผูกหลักฐาน"></a>
#### ขอบเขตและการผูกหลักฐาน

ซ้อมด้วย snapshot และ mapping ที่ผู้ใช้รับรองรอบเดิม ไม่รับรองข้อมูลหรือสิทธิ์เพิ่ม ใช้ MySQL ใหม่พอร์ต 3333 และ Next.js บน loopback พอร์ต 3115 ไม่เชื่อม CENTRAL/ฐานต้นทาง ไม่เปลี่ยนฐานที่เว็บใช้บน 3306 และไม่เปิดออกเลขจริง

- Source SHA-256: `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb`
- Mapping fingerprint: `acb329c374318dbaa07e59287e5ccdb93542acecb8f92c566ca2df5b2e686996`
- Plan fingerprint: `82aeecb73c3671797d524e56bbab68e7c361f3e56b0d5b391946063ba2ad6c01`
- รายงานสำเร็จ: `.local/t12/http-d5f97eb2-c516a4eb/rehearsal.json`
- เครื่องมือ: `tools/migration/rehearse-http.mjs` และ [วิธีรัน](migration-preservation.md#local-legacy-promotion--ซ้อม-http-และหน้าอ่านกับ-snapshot-ที่รับรอง-ac4)

ก่อนสร้างฐาน ตรวจ source/mapping/target binding และความครบถ้วนของ reference รวมทั้งต้องมีตัวอย่างลับ/ไม่เผยแพร่/เผยแพร่ และ reservation floor ในปีปัจจุบัน ไม่ใช้ scope ปีใหม่ที่ยังไม่มีประวัติเป็นหลักฐานต่อเลขเดิม

<a id="t12-http-rehearsal--ผลนำเข้าและสิทธิ์อ่าน"></a>
#### ผลนำเข้าและสิทธิ์อ่าน

Preservation → promotion dry-run/rollback → commit/replay ผ่านอีกครั้ง ตรวจ raw 384,725 แถว, reservation 172,131 รายการ, history/details 170,257 รายการ และเก็บแยก 1,874 รายการ โดยไม่เปลี่ยนเลข/เจ้าของ/รายละเอียด/สถานะ PDF เดิม

HTTP ใช้บัญชีจำลองที่ผูก owner/department ของตัวอย่างจริงจากแผน ผลรายละเอียด 9 กรณี:

| ตัวอย่างประวัติจริง | เจ้าของ | บุคลากรหน่วยงานเดียวกัน | บุคลากรนอกหน่วยงาน |
|---|---:|---:|---:|
| ลับ | 200 | 404 | 404 |
| ไม่ลับ ไม่เผยแพร่ | 200 | 200 | 404 |
| ไม่ลับ เผยแพร่ | 200 | 200 | 200 |

ตรวจรายการ history ว่าแต่ละแถวอ่านได้ตามตัวตน และยอดค้นหาตรงกับแผนที่กรองสิทธิ์ครบทุกแถว ไม่กรองหลังแบ่งหน้า ตรวจเลข/เรื่อง/metadata ของรายละเอียดเทียบแผน และ `Cache-Control: no-store` ของ history/detail

ผู้ไม่เข้าสู่ระบบได้ 401 จาก history/search; ตัวอย่างเก็บแยก 3 เหตุผลต่อแต่ละตัวตนได้ 404 และกระทบยอด reservation ที่ไม่มี history ครบ 1,874 รายการ ไม่อ้างว่าทดสอบ HTTP แยกรายการที่เก็บแยกครบทุกแถว App DB user อ่าน raw staging หรือเปลี่ยน gate ไม่ได้

หน้าอ่านประวัติจริงแสดงเลข/เรื่องและสถานะอ่านอย่างเดียวทั้ง desktop/mobile เมื่อเปลี่ยนเป็นตัวตนนอกหน่วยงาน หน้าเดิมปฏิเสธประวัติลับและไม่มีรายละเอียดค้างอยู่ ไม่บันทึก screenshot/video/trace ของข้อมูลจริง

<a id="t12-http-rehearsal--ผลเดินเลขต่อและคำขอซ้ำ"></a>
#### ผลเดินเลขต่อและคำขอซ้ำ

ใช้ผู้ขอเลขจำลองใหม่ 2 รายที่ไม่มีประวัติค้าง PDF หน่วยงานจำลองใช้รหัส `204` เพื่อใช้ข้อยกเว้นเวลาเดิม ไม่ถือเป็นหลักฐานว่าบุคคลจริงเป็นสมาชิกหน่วยงานนี้หรือได้รับสิทธิ์ชุดเลขแล้ว ไม่ปลด PDF ค้างหรือแก้ประวัติจริงเพื่อให้ทดสอบผ่าน

เปิดชุดเลข/grants/gate ชั่วคราวเฉพาะฐานซ้อม ผลปี 2569 ของชุดที่เลือก:

| การตรวจ | ผล |
|---|---|
| พื้นตัวนับจาก reservation จริงที่รับรอง | 180 |
| คำขอต่างกันพร้อมกัน 6 รายการ ผ่านผู้ขอ 2 ราย | 201 ทั้งหมด ได้เลขหลัก 181–186 ไม่ซ้ำ |
| คำขอเดียวกันพร้อมกัน 4 ครั้ง | 201 หนึ่งครั้ง / 200 สามครั้ง ได้รายการเดียว เลขหลัก 187 |
| request ID เดิมแต่เปลี่ยนเนื้อหา | 409 |
| กระทบยอดหลังทดสอบ | หนังสือ 7 / audit 7 / ตัวนับเพิ่ม 7 |
| เลขใหม่ชน reservation ที่นำเข้า | 0 |
| gate ปิดก่อนทดสอบและหลังคืนสถานะ | 503 ไม่จัดสรรเลข |
| ชุดเปิดและ gate เปิด แต่ยังไม่มี grant | 403 ไม่จัดสรรเลข |

ผลนี้พิสูจน์การเดินเลขเหนือ floor ของชุด/ปีที่เลือก ส่วนกติกาข้ามปี เวลา เลขย้อนหลัง และ rollback ใช้ regression เดิมเพิ่มเติม ไม่อ้างว่าซ้อมออกเลข HTTP ครบทุกชุด/ปี

<a id="t12-http-rehearsal--cleanup-และการตรวจสอบ"></a>
#### Cleanup และการตรวจสอบ

ก่อนจบคืน gate เป็น `blocked`, active grants เป็น 0 และ enabled series เป็น 0 ปิดเว็บ/provider/DB แล้วตรวจพอร์ต 3115/3333 ปิดและ datadir ที่ runner สร้างถูกลบครบ ไม่มี cleanup failure ประวัติที่ซ้อมจึงไม่ได้คงอยู่ในฐานแอปถาวร

รอบทดลองก่อนหน้า `.local/t12/http-d5f97eb2-cb2f9575/` ไม่ผ่าน เพราะ locator ข้อความปฏิเสธสิทธิ์ชนกับ Next route announcer และ Windows ปฏิเสธการค้นหา/ปิด process tree ฐานรอบนั้นปิด/ลบแล้ว และปิด process เว็บที่สร้างค้างไว้เรียบร้อย แก้ locator ให้เจาะจง และใช้ IPC ให้ Next ปิด worker ของตัวเอง เพิ่ม regression รวมการขอปิดทันทีระหว่างเริ่มทำงาน ใช้รายงานรอบ `c516a4eb` เป็นหลักฐานสำเร็จเท่านั้น

- Actual-data HTTP/browser rehearsal: exit 0; dry-run/replay/ทุกฟิลด์/cleanup ผ่าน
- `npm.cmd run test:migration`: 43/43
- `npm.cmd run test:migration:http:process`: 2/2
- `npm.cmd run test:issuance`: 12/12
- Lint/typecheck ผ่าน และ QA อิสระตรวจ implementation/หลักฐานสำเร็จ ไม่เหลือ finding ที่ขวาง AC4

Diagnostic กับ runtime metadata อยู่ใน `.local` ที่ gitignore ไม่เผยแพร่ log หรือเนื้อหาหนังสือ และไม่ได้อัปเดต GitHub ในรอบนี้

<a id="t12-http-rehearsal--สถานะและงานที่เหลือ"></a>
#### สถานะและงานที่เหลือ

T12 ผ่าน **5/6 ข้อ (AC1, AC3, AC4, AC5, AC6)** เหลือ **AC2**: ตรวจรับข้อมูลรอบสุดท้าย ชื่อแสดงผล target references สิทธิ์ชุดเลข ไฟล์ และเวลาเดิมให้ครบ ผลนี้ใช้ simulated identity/grants เท่านั้น จึงไม่แทนการทดสอบ login ของบุคคลจริงหรือคำรับรองสิทธิ์จริง

`productionReady=false` การอนุมัติ cutover/production migration ยังเป็นคนละขั้น และต้องได้รับอนุมัติโดยชัดแจ้งก่อนดำเนินการ

