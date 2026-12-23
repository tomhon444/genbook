# ประวัติการเปลี่ยนสิทธิ์

ปรับ UI วันที่ 4 ธันวาคม 2569: นำส่วนแสดงประวัติออกจากหน้าสิทธิ์ชุดเลขตามคำขอเจ้าของ ระบบยังบันทึกประวัติและคง API/การตรวจสิทธิ์เดิมไว้ ข้อมูล UI ด้านล่างเป็นหลักฐานการพัฒนาก่อนการปรับครั้งนี้

หน้าจัดการผู้ดูแลระบบไม่แสดงหรือโหลดประวัติการแต่งตั้งและถอนสิทธิ์เช่นกัน แต่ยังคงรายชื่อผู้ดูแล การแต่งตั้ง/ถอนสิทธิ์ การบันทึกประวัติเบื้องหลัง และ API ที่ตรวจสิทธิ์เดิมไว้

Issue: [#19](https://github.com/tomhon444/genbook/issues/19) · ยืนยันขอบเขตการอ่านโดยเจ้าของ 1 ธันวาคม 2569: ผู้ดูแลระบบดูทุกชุดเลข ผู้จัดการดูประวัติทั้งสองประเภทเฉพาะชุดที่ตนยังดูแล

ต่อยอดหน้าจัดการสิทธิ์เดิม แสดงประวัติของชุดเลขที่เลือก แยกผู้จัดการชุดเลขและผู้ใช้เลข ผู้ดูแลระบบอ่านได้ในขอบเขตการจัดการเดิม ผู้จัดการอ่านได้เฉพาะชุดที่ยังดูแล โดย service ตรวจ identity และสิทธิ์ปัจจุบันทุกคำขอ การหมดสิทธิ์ระหว่างใช้งานทำให้หน้าจอหยุดแสดงข้อมูลจัดการสิทธิ์

แสดงผู้ดำเนินการ ผู้ถูกเปลี่ยนสิทธิ์ รหัสบุคลากร วันเวลา เหตุผล คำขอมอบ/ถอนสิทธิ์ ผลการบันทึก และค่าก่อน–หลัง เวลาแสดง Asia/Bangkok และชื่อ/หน่วยงานเป็นข้อมูลปัจจุบันจาก Core ไม่ใช่ snapshot ขณะเปลี่ยนสิทธิ์ หากบุคคลไม่พบใน directory ยังคงใช้รหัสที่บันทึกไว้

ประวัติครอบคลุมเฉพาะคำขอที่บันทึกผ่าน writer ใหม่ ไม่สรุปย้อนหลังจาก mapping ปัจจุบันหรืออ้างว่ามีประวัติการแก้ไขโดยระบบเดิมครบถ้วน รายการ `changed=false` แสดง “ไม่มีการเปลี่ยนแปลง” แม้คำขอเป็น grant/revoke การ retry ด้วย UUID เดิมไม่สร้างประวัติเพิ่มตาม contract writer เดิม ประวัติผู้ใช้เลขเก็บสถานะเปิดใช้ทั่วไปขณะบันทึกเพื่อไม่สื่อว่าการถอน mapping ปิดสิทธิ์ทุกช่องทาง

## API

GET `/api/admin/history?seriesId=…&kind=managers|users&page=1&pageSize=20` ส่งต่อเป็น POST `/api/v1/genbookno/permissions/history` พร้อม `{staffId,seriesId,kind,filters:{page,pageSize,personId?,from?,to?}}` โดย staffId มาจาก verified server session รับเฉพาะ query ที่ประกาศ ไม่รับ actor/role/หน่วยงานจาก browser และไม่ cache response

`personId` ค้นรหัสบุคลากรตรงตัวทั้งผู้ดำเนินการและผู้ถูกเปลี่ยนสิทธิ์; `from`/`to` เป็นวันที่ ค.ศ. `YYYY-MM-DD` ที่มีอยู่จริงและช่วงไม่ย้อนกัน ครอบคลุมทั้งวันตามเวลา Asia/Bangkok โดยแปลงขอบเขตเป็น UTC ก่อนค้นหา กรองและนับเฉพาะข้อมูลในชุดที่มีสิทธิ์อ่าน

ผลลัพธ์ `{series,kind,events,total,page,pageSize}` โดยแต่ละ event มี `{id,actor,target,action,reason,before,after,changed,createdAt,globalUsage?}` บุคคลมี `{staffId,displayName,departmentName}` รหัส event เป็น string เพื่อรักษาความแม่นยำของ BIGINT; createdAt เป็น UTC ISO instant ไม่ส่ง request hash/secret การแบ่งหน้าใช้ขนาด 20/50/100 เรียง event ID ใหม่ไปเก่าภายใน ledger แต่ละประเภท

401 ต้องเข้าใหม่; 403 ไม่มีสิทธิ์ปัจจุบัน; 400 ตัวกรองไม่ถูกต้อง; 503 ฐานข้อมูล/directory/schema ไม่พร้อม หาก ledger ที่เลือกยังไม่ได้ติดตั้งต้องแจ้งไม่พร้อม ไม่แสดงเป็นประวัติว่าง ประวัติที่มีแล้วอ่านได้แม้ปิด writer flag

## ขอบเขต

ไม่เพิ่ม migration ไม่เปิด writer ไม่แก้ Core ไม่เปลี่ยน mapping หรือเลขหนังสือ ฐานจริงยังต้องอนุมัติ rollout ของ usage migration ตามเอกสารเดิมก่อนใช้งาน writer นั้น ประวัติผู้จัดการใช้ตารางที่ติดตั้งแล้ว

## การตรวจ

- Client route tests ตรวจ session, identity ที่เชื่อถือได้, strict scope/pagination, no-store, การปฏิเสธจาก service, error sanitization และการคง event ID/no-op/before–after
- Service HTTP/MySQL tests ตรวจสิทธิ์จริง การหมดอำนาจหลังถอนผู้จัดการ ลำดับและการแบ่งหน้า no-op ค่าก่อน–หลัง timezone และสถานะ schema ไม่พร้อม โดยใช้ข้อมูลสังเคราะห์ในฐานแยก
- การตรวจหน้าจอ desktop/mobile/keyboard ด้วยบัญชีจริงคงรอรอบ acceptance รวมตามงานจัดการสิทธิ์เดิม

## ผลตรวจ 1 ธันวาคม 2569

- Client lint/typecheck/build ผ่าน; tests ที่เกี่ยวข้อง 72/72 ผ่าน รวม rendered React tests สำหรับ no-op, รหัสบุคลากร, เวลาเปลี่ยนวันตามกรุงเทพฯ, การ escape เหตุผล และการแยก error/loading/empty
- Service HTTP/MySQL 48/48 ผ่าน รวม 8 กรณีประวัติและ flow มอบ/ถอน/replay ผ่าน HTTP แล้วอ่านประวัติ; unit tests 467 ผ่าน มี optional skip เดิม 1 ข้อ
- Service encoding/charset/module-boundary/Oxlint/typecheck และ Nest build โดยตรงผ่าน มี warnings เดิมนอกงานนี้; npm lint/build หยุดที่ Prisma pre-hook เพราะ shell ไม่มี `REPAIR_DATABASE_URL` ของโมดูลอื่น ไม่แก้ hook หรือเติม credentials เพื่อข้ามปัญหา
- ยังไม่รัน migration ไม่เปิด writer ไม่เปลี่ยนสิทธิ์จริง ไม่ deploy และไม่ตรวจ browser ด้วยบัญชีจริง ประวัติผู้ใช้เลขบนฐานจริงจะแจ้งไม่พร้อมจนกว่าจะมี rollout schema แยกที่ได้รับอนุมัติ

ไฟล์ client ที่แก้ในงานนี้: `app/api/admin/history/route.ts`, `app/workspace/admin/permission-history.tsx`, `app/workspace/admin/permissions-resource.tsx`, `app/workspace/admin/permissions-panel.tsx`, `lib/genbookno/permissions.ts`, `tools/admin/permissions-route.test.mjs`, `tools/admin/history-view.test.mjs`, และเอกสารนี้

ไฟล์ service ที่แก้ในโมดูล genbookno: `src/modules/genbookno/permissions-read.ts`, `test/genbookno/permissions-history.e2e-spec.ts`, `test/genbookno/vitest.config.ts`, `docs/genbookno/permissions-history.md`, `docs/genbookno/README.md` ไม่แตะ Core

## ตรวจปิดงาน 2 ธันวาคม 2569

QA ไม่พบ Critical/High/Medium ตรวจขอบเขตการอ่านตรงกับที่เจ้าของยืนยันแล้ว แก้ Low เรื่อง HTML pattern ของรหัสบุคลากรให้รองรับ Unicode `v` พร้อม regression test และแก้ comment จำนวนการค้นชื่อใน service (ประวัติหนึ่งหน้าอาจมี actor/target รวม 200 คน) Client lint/typecheck/build และ tests ล่าสุด 73/73 ข้อผ่าน ข้อจำกัด browser acceptance และ usage schema rollout ด้านบนยังคงเดิม
