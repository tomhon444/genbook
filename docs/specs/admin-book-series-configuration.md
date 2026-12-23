# จัดการหนังสือหลักและชุดเลข–หน่วยงาน — Issue #20

แก้การโหลดหน้า 8 ธันวาคม 2569: ทั้ง books/series ใช้ Suspense ภายในหน้า ครอบ async component ที่ตรวจ session และสิทธิ์ก่อนแสดงข้อมูล ป้องกัน `uncached data outside Suspense` ระหว่างเปลี่ยนหน้าใน Next.js 16.4.5 ที่เปิด Cache Components/Partial Prefetching ไม่ cache ตัวตนหรือข้ามการตรวจอำนาจ เมื่อ session หมดอายุยังต้องเข้าสู่ระบบใหม่ ผลตรวจ: admin tests 86/86, lint/typecheck/build ผ่าน และ HTTP ทั้งสองหน้ากับคำขอไม่มี cookie/cookie ที่ใช้ไม่ได้ส่งต่อไป login โดยไม่พบข้อความผิดพลาดเดิม ไม่ใช่การตรวจซ้ำการเปลี่ยนหน้าด้วยบัญชีจริงใน browser

ปรับ UI วันที่ 4 ธันวาคม 2569: นำส่วนแสดงประวัติออกจากหน้าข้อมูลเลขที่หนังสือและเลขที่หนังสือ–หน่วยงานตามคำขอเจ้าของ โดยคงการบันทึกประวัติ API และการตรวจข้อมูลอ้างอิงก่อนลบไว้ตามเดิม

ติดตั้งฐานสำเนา local วันที่ 4 ธันวาคม 2569 หลังเจ้าของอนุมัติ: migration ฝั่ง service ผ่านการสำรอง/ทดสอบกู้คืนและตรวจข้อมูลเดิมครบ 20 ตารางแล้ว เปิด configuration writer และตรวจ API ทั้ง books/series ได้ `ready: true` รายละเอียดและข้อจำกัดอยู่ใน [บันทึก rollout ของ service](../../../ronaldo-service/docs/genbookno/configuration-schema.md#approved-local-rollout--4-december-2026) ไม่ครอบคลุมฐานใช้งานร่วมอย่างเป็นทางการ

14 ธันวาคม 2569: ลง migration และเปิด writer ของ **ประเภทหนังสือ** แยกจาก books/series บน Laragon local แล้ว หลังสำรองและซ้อมกู้คืน คงหนังสือเดิม 2 รายการที่อ้างรหัสประเภท `0` โดยไม่แก้ข้อมูล ระบบรายงาน API/DB/CENTRAL พร้อมหลังเริ่ม service ใหม่; ยังไม่ได้ตรวจบันทึกผ่าน UI ด้วยบัญชีจริง ดู [ผล rollout](../../../ronaldo-service/docs/genbookno/master-data-rollout.md#approved-laragon-rollout--14-december-2026)

อ้างอิง [Issue #20](https://github.com/tomhon444/genbook/issues/20) ที่ผู้ใช้สั่งเริ่มพัฒนา 2 ธันวาคม 2569 งานนี้อยู่ในพื้นที่จัดการระบบเดิมและโมดูล `genbookno` เท่านั้น

## ขอบเขตที่ยืนยัน

ผู้ดูแลระบบจาก `userlevel.userlevel='1'` จัดการหนังสือหลักและชุดเลข ผู้จัดการชุดเลขไม่รับสิทธิ์แก้ configuration โดยอัตโนมัติ ใช้ Core identity และ verified session เดิม Service ตรวจอำนาจปัจจุบันทุกคำขอ

ชุดที่มีเอกสารหรือรายการกันเลขแล้วล็อกคำนำหน้า รูปแบบปี หนังสือหลัก และหน่วยงาน การเปลี่ยนกติกาสร้างชุดใหม่ ไม่ย้ายเอกสาร สิทธิ์ หรือตัวนับ การแก้ข้อมูล parent ต้องไม่เปลี่ยนความหมายเอกสารเดิม จึงล็อกชื่อ ประเภท หน่วยงานและชื่อย่อ parent เมื่อมีชุดลูกใช้งานแล้ว

ปิดหนังสือหลักทำให้ทุกชุดลูกหยุดออกเลขใหม่ โดยไม่เปลี่ยนสถานะเฉพาะของชุดลูก เปิด parent กลับจึงไม่เปิดชุดที่ปิดเฉพาะ การอ่านเอกสารเก่ายังคงใช้ [สิทธิ์การอ่านเอกสาร](document-read-permissions.md) และไม่อาศัยสถานะ configuration

ลบได้เฉพาะรายการที่ไม่เคยใช้และไม่มีอ้างอิง รวมข้อมูลเดิม เอกสาร รายการกันเลข ชุดลูก สิทธิ์และประวัติ เมื่อมีข้อมูลอ้างอิงให้ปิดใช้งานแทน การเปลี่ยนชุดเป็นทุกหน่วยงานต้องแสดงผลต่อสิทธิ์ใช้เลขและยืนยันผลกระทบ ไม่มีการแก้ตัวนับ รีเซ็ตเลข หรือเพิ่ม UNIQUE คู่หนังสือหลัก–หน่วยงาน

## รูปแบบหน้าจอและเหตุผล — คำยืนยัน 9 ธันวาคม 2569

- ใช้รูปแบบเดียวกับหน้าสิทธิ์ชุดเลขทั้ง “ข้อมูลเลขที่หนังสือ” และ “เลขที่หนังสือ–หน่วยงาน”: เลือกชื่อแล้วเปิดรายละเอียดใน Modal ไม่ต่อรายละเอียดใต้ตารางรายการ
- หนังสือหลักแยกปุ่มเลือก “รายละเอียด / ชุดเลขลูก” ทางซ้าย ปุ่ม “แก้ไข / เปิดปิดใช้งาน” และ “ลบรายการ” อยู่ขวาในแถวเดียวกัน หน้าชุดเลขใช้แถวปุ่มจัดการแบบเดียวกัน
- เพิ่ม แก้ไข และลบสลับเนื้อหาใน Modal เดียว ไม่ซ้อน Modal; เพิ่ม/แก้ไขยังตรวจทานก่อนยืนยัน ลบยืนยันโดยตรง ปิดแล้วกลับตำแหน่งเดิมและคืน focus ให้รายการหรือปุ่มเพิ่ม
- หน่วยงานใช้ระยะบรรทัดกระชับและ ellipsis พร้อมชื่อเต็ม ลดการตัดหลายบรรทัดในตาราง
- ไม่ถามเหตุผลสำหรับ create/update/delete ของทั้งสอง entity รวมเปิด/ปิดและการเปลี่ยนขอบเขตทุกหน่วยงาน `reason` เป็น optional; ไม่ส่ง/ว่าง/whitespace normalize เป็น `''` ใน audit/hash เหตุผลเดิมยังรองรับและ trim จำกัด 500 ตัวอักษร ไม่รับ null หรือชนิดอื่น
- เก็บผู้ดำเนินการ เวลา ข้อมูลก่อน/หลัง และผลการเปลี่ยนแปลงตามเดิม คง requestId/version สำหรับ retry รวมทั้งคำยืนยันทุกหน่วยงาน กฎล็อกฟิลด์ และการตรวจอ้างอิงก่อนลบ

## Field matrix

| Entity / API field | ฐานข้อมูลเดิม | ขอบเขต / การแก้ไข |
| --- | --- | --- |
| books.id | book.idbook | ID server เป็น string ไม่แก้ผ่านฟอร์ม |
| books.name | book.book | 100 ตัวอักษร ล็อกเมื่อชุดลูกใช้แล้ว |
| books.typeId | book.typebook_idtypebook | ประเภทจาก typebook เดิม ล็อกเมื่อใช้แล้ว |
| books.departmentId | book.dept_id | หน่วยงานจาก Core directory ล็อกเมื่อใช้แล้ว |
| books.alias | book.alias_dept | 200 ตัวอักษร ล็อกเมื่อใช้แล้ว |
| books.active | book.status | เปิด/ปิดได้ตามผลกระทบที่แสดง |
| series.id | bookdept.bookdept_id | ID server ไม่ใช้เป็น counter |
| series.bookId | bookdept.book_idbook | หนังสือหลักที่มีอยู่ ล็อกเมื่อใช้แล้ว |
| series.departmentId | bookdept.dept_id | หน่วยงานที่ active หรือ `*` ล็อกเมื่อใช้แล้ว |
| series.name | bookdept.sub_dept | 200 ตัวอักษร |
| series.prefix | bookdept.book_number | 30 ตัวอักษร ตามเงื่อนไขเดิมต้องมีตัวเลข ล็อกเมื่อใช้แล้ว |
| series.yearMode | bookdept.book_year | `y` ปีปฏิทิน / `b` ปีงบประมาณ ล็อกเมื่อใช้แล้ว คงข้อยกเว้นชุด 00006 เดิม |
| series.active | เพิ่มใน migration ใหม่ | สถานะแยกจาก parent ไม่กระทบข้อมูลเอกสาร |

ค่าข้อมูลเก่าที่ไม่เข้ากติกาใหม่ต้องรักษาไว้เมื่อไม่ได้แก้ฟิลด์นั้น ไม่บังคับเปลี่ยนคำนำหน้าหรือปีที่ล็อกเพื่อปิดใช้งาน ไม่สร้าง CRUD ประเภท/หน่วยงานเพิ่ม

ตารางรายการและรายละเอียดแสดงชื่อหน่วยงานจาก Core directory รวมหน่วยงานที่ปิดใช้งานแล้ว ทั้งรหัสเดียวและหลายรหัสคั่นด้วยจุลภาคโดยคงลำดับเดิม รหัสที่ค้นชื่อไม่พบหรือได้เพียงตัวเลขแสดง “ไม่พบชื่อหน่วยงาน” และ `*` แสดง “ทุกหน่วยงาน” แบบฟอร์มยังเลือกได้เฉพาะหน่วยงานที่เปิดใช้งาน การแสดงผลนี้ไม่เปลี่ยนค่ารหัสหรือสิทธิ์ที่บันทึกไว้

## Contract

Next.js ใช้ GET/POST `/api/admin/configuration` เป็นตัวกลาง server-only โดย GET ระบุ `operation=list|detail|references|history` และ POST รับ mutation โดยตรง Staff ID มาจาก session แยกจาก input ห้ามส่ง actor/role ผ่าน browser

| Service POST `/api/v1/genbookno/configuration/…` | Request เพิ่มจาก staffId | Response |
| --- | --- | --- |
| list | entity, filters {q,page,pageSize,active,bookId?} | items,total,page,pageSize,version,ready |
| detail | entity,id | item,impact,version,ready |
| references | — | types,departments,books |
| change | input {entity,action,id?,data?,reason?,requestId,expectedVersion,confirmGlobalUsage?} | entity,id,action,changed,version,requestId |
| history | entity,id,filters {page,pageSize} | events,total,page,pageSize |

Entity เป็น `books|series`; action เป็น `create|update|delete`; reason ไม่จำเป็น ตามคำยืนยัน 9 ธันวาคม 2569 ถ้าส่งต้องเป็นข้อความไม่เกิน 500 ตัวอักษร UUID และ version คงเดิมในการ retry ที่ผลยังไม่แน่นอน Catalog version ใช้ร่วมกันเพื่อป้องกันข้อมูลที่เกี่ยวข้องถูกบันทึกทับ 409 ต้องโหลดใหม่และตรวจยืนยันอีกครั้ง ขนาดหน้า 20/50/100 ทุก response no-store

401 session หมดอายุ; 403 ไม่มีอำนาจ; 400 ข้อมูลไม่ถูกต้อง; 404 ไม่พบรายการ; 409 version หรือเงื่อนไขอ้างอิงขัดแย้ง; 503 บริการ/schema/writer ไม่พร้อม ไม่แปลงการอ่านประวัติที่ยังไม่ได้ติดตั้งเป็นประวัติว่าง

## Schema และการประสาน writer

ตรวจ metadata ฐานที่ตั้งค่าไว้แบบอ่านอย่างเดียววันที่ 2 ธันวาคม: book/bookdept/bookdept_user เป็น MyISAM, userbook และ support/event ที่ติดตั้งเป็น InnoDB; bookdept ไม่มีสถานะเฉพาะ รูปแบบปีข้อมูลเดิมมี `y` และค่าว่าง ไม่มีการแก้ข้อมูลในขั้นตรวจ

เตรียม migration ใหม่เปลี่ยน book/bookdept เป็น InnoDB เพิ่มสถานะชุดเลขและ revision/event ledger เพื่อให้ configuration กับ audit atomic ตรวจ engine/constraint ก่อนเปิด writer โดย default ปิด การเปลี่ยน schema นี้ไม่เปลี่ยน engine ของเอกสารเก่าและไม่อ้างว่า rollback การออกเลขเดิมเป็น transaction ได้ทั้งหมด

Writer configuration, issuance ปกติ/ย้อนหลัง และการเปลี่ยน manager/usage ใช้ named lock `genbookno:configuration` ร่วมกันก่อนตรวจ configuration/อ้างอิง การเปลี่ยนสิทธิ์กับ config ถือ lock บน connection เดียวกับ transaction จน commit/rollback เสร็จ การล็อกทั้ง catalog ลด throughput เพื่อให้ขอบเขตลบและเปลี่ยนกติกาตรงกัน รุ่นนี้ยังคงกลไก unique allocation และ named owner/series-year locks เดิม

ก่อน rollout ต้องมี preflight ปัจจุบัน สำรองแบบสอดคล้องกับ MyISAM ทดสอบ restore และแยก legacy writers ทั้ง configuration/permission/issuance ออกจากฐานเป้าหมาย ห้ามใช้ผลทดสอบ synthetic อนุมัติฐานจริงโดยปริยาย Rollback application ปิด writer และรักษา event/revision ไม่ restore dump เก่าทับประวัติใหม่ เอกสาร service ระบุขั้นติดตั้งและข้อจำกัดโดยละเอียด

## เกณฑ์ตรวจรับและหลักฐาน

- ผู้ไม่มี session และ manager ที่ไม่ใช่ admin ถูกปฏิเสธทั้งหน้าและ API ไม่เปลี่ยนข้อมูล
- สร้าง/แก้ด้วย reference ที่ถูกต้องได้ และปฏิเสธ field ปลอม/ค่ากติกาใหม่ที่ไม่ถูกต้อง
- ชุดที่ใช้แล้วแก้สี่ฟิลด์ล็อกไม่ได้ รวมทาง parent; การสร้างชุดใหม่ไม่กระทบของเดิม
- ปิด parent ปฏิเสธคำขอออกเลขจากฟอร์มค้าง รวมย้อนหลัง; เปิดกลับรักษาสถานะลูก
- ลบข้อมูลที่มีอ้างอิงไม่ได้ รวมการแข่งขันกับการเพิ่มสิทธิ์และออกเลข
- ทุกหน่วยงานต้องยืนยันผลกระทบ และเงื่อนไขจริงตรงกับคำอธิบายสิทธิ์เดิม โดยไม่ถามเหตุผลตามคำยืนยัน 9 ธันวาคม 2569
- Audit/version/mutation commit ด้วยกัน; audit ล้มเหลวไม่เหลือ mutation; stale/replay/concurrent requests ได้ผลถูกต้อง
- การออกเลขพร้อมกันยังไม่ซ้ำและเลขยกเลิกไม่ใช้ซ้ำ; read/PDF confidentiality ไม่เปลี่ยน
- ทดสอบ HTTP กับ MySQL สังเคราะห์แยก, client routes, lint/typecheck/build ทั้งสอง repo และ QA หลัง implementation
- ตรวจ UI desktop/mobile/keyboard แยกจาก rendered React tests และรายงานข้อที่ยังตรวจไม่ได้

สถานะขณะเริ่มงาน: อยู่ระหว่าง implementation ยังไม่รับรอง checks หรือปิด issue ไม่มีการอนุมัติ migration ฐานจริง เปลี่ยนสิทธิ์จริง หรือ deployment จากเอกสารนี้

## ผลตรวจต่อวันที่ 3 ธันวาคม 2569

- แก้ JSX ของตัวเลือกหนังสือหลักที่ปิดใช้งานจนคอมไพล์ได้ และเพิ่ม regression ว่ายังคง parent เดิมที่ปิดไว้พร้อมข้อความสถานะ แต่ไม่เสนอ parent อื่นที่ปิดไว้
- แก้ service ให้แก้สถานะหนังสือเดิมที่มี `typeId='0'` ได้โดยคงค่าเดิมและ audit ก่อน/หลัง; ยังปฏิเสธการสร้างหรือเปลี่ยนประเภทเป็น `0`/ค่าว่าง ทดสอบ HTTP/MySQL ให้เห็นล้มก่อนแก้และผ่านหลังแก้
- เว็บ: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` ผ่าน; `node --test tools/admin/*.test.mjs tools/search/*.test.mjs tools/issuance/*.test.mjs tools/ronaldo-auth/*.test.mjs` ผ่าน 104/104
- Service: `npm.cmd test` ผ่าน 471 รายการ มี skip เดิม 1 รายการ; integration ด้วย `node node_modules/vitest/vitest.mjs run --config test/genbookno/vitest.config.ts` ผ่าน 70/70 บน MySQL สังเคราะห์แยก รวม configuration 22 รายการ; build, TypeScript, module boundaries และ legacy charset ผ่าน ใช้ `REPAIR_DATABASE_URL` จำลองเฉพาะ process เพื่อให้ Prisma generate ทำงาน ไม่ใช้ฐานจริง
- Lint รวม service ยังไม่ผ่าน: encoding checker พบ UTF-8 BOM ใน `.local/recover-book-support.mjs` ที่อยู่นอกพื้นที่โมดูล จึงไม่ได้แก้ไฟล์นั้น; oxlint ของ `src/modules/genbookno` และ `test/genbookno` ไม่มี error มีคำเตือนเดิม `no-misused-spread` 2 จุด
- QA อิสระตรวจแก้รอบสุดท้ายแล้ว ไม่พบ Critical/High ที่ยังไม่แก้ แต่ยังไม่ปิด Issue #20: ยังไม่ได้ตรวจ UI desktop/mobile/keyboard ใน browser ส่วนการแข่งขัน writer ตรวจเพิ่มตามบันทึกถัดไป

รอบนี้ไม่มี migration/การเขียนข้อมูลบนฐานใช้งานจริง ไม่มีการเปิด configuration writer หรือ deployment

### ตรวจคำขอพร้อมกันเพิ่มเติมตามข้อ 1

เพิ่ม integration tests จริงใน service 25 กรณี: ออกเลขปกติ/ย้อนหลังชนกับการปิด parent/ชุดลูก, ออกเลขชนกับการเปลี่ยนสี่ฟิลด์ที่ล็อกหรือลบชุดเลข และกฎความลับของ parent ใหม่ รวมการเพิ่มสิทธิ์ใช้เลขชนกับการลบและเปลี่ยนขอบเขตทุกหน่วยงาน ทดสอบทั้งสองลำดับ ตรวจเลข/request/audit/version ที่คงอยู่หรือไม่ถูกสร้างเมื่อปฏิเสธ รวม exact replay และไม่เกิดสิทธิ์กำพร้า

ตัวทดสอบพักคำขอแรกหลังได้ล็อกจริงแล้วตรวจว่าคำขอที่สองรออยู่ใน MySQL ก่อนปล่อย ไม่สมมติว่า `GET_LOCK` ให้สิทธิ์ตามลำดับเข้าคิว แก้ tests ผู้จัดการชุดเลขเดิม 2 กรณีให้ใช้หลักเดียวกันด้วย ผู้มีสิทธิ์เพิ่มสมาชิกต้องมี mapping ผู้จัดการอยู่แล้ว จึงห้ามลบชุดในทั้งสองลำดับ ไม่อ้างว่าทดสอบการลบชุดไร้อ้างอิงแข่งกับ usage grant ได้

Integration รวมผ่าน 95/95 และหลังปรับตัวควบคุมลำดับของ manager tests ตรวจ configuration ทั้งชุดซ้ำผ่าน 22/22; unit ผ่าน 471 มี skip เดิม 1; build, TypeScript, oxlint เฉพาะไฟล์ทดสอบ, module boundaries และ legacy charset ผ่าน Lint รวมยังติด BOM นอกโมดูลเดิม QA อิสระตรวจแล้วไม่มี Critical/High หรือประเด็นลำดับทดสอบที่ยังไม่แก้ ดู [รายละเอียดและไฟล์ที่เปลี่ยน](../../../ronaldo-service/docs/genbookno/configuration.md#real-writer-races--3-december-2026-follow-up) รอบนี้แก้เฉพาะ tests/เอกสาร ไม่แก้ runtime/Core หรือฐานใช้งานจริง งาน UI ใน browser และ rollout ยังไม่รวมอยู่ในการรับรองนี้
