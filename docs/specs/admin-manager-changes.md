# #17 — มอบและถอนผู้จัดการชุดเลข

งานต่อจาก [#16](https://github.com/tomhon444/genbook/issues/16) ภายใต้ [สเปก #15](https://github.com/tomhon444/genbook/issues/15) ผู้ใช้อนุมัติแผนปรับฐานในเครื่องภายหลังการตรวจ implementation แล้ว ส่วนเกณฑ์ตรวจภาพ desktop/mobile ของ #16 ยังไม่ปิด

**สถานะล่าสุด 30 พฤศจิกายน 2026:** ผู้ใช้อนุมัติแผนปรับฐานภายหลังแล้ว และดำเนินการกับฐานในเครื่องเรียบร้อย สำรอง/restore ตรวจจริงก่อนลบเฉพาะแถวซ้ำ 3 แถว, 232 → 229 แถว และ fingerprint/auto-increment ตรงตามคาด เปิด write flag และเริ่ม service/web แล้ว แต่ยังตรวจบัญชีจริงไม่ได้เพราะ CENTRAL DNS ไม่พร้อม จึงยังไม่ปิด #17 หรืออ้างว่าผ่าน UI ดูผล rollout ด้านล่าง

## พฤติกรรม

- ผู้ดูแลที่มี `userlevel='1'` และ identity ปัจจุบันที่ผ่าน Core เท่านั้นเปลี่ยนผู้จัดการได้ ผู้จัดการและผู้ใช้ทั่วไปใช้หน้าดูสิทธิ์เดิมตามขอบเขต ไม่สามารถแต่งตั้งตัวเองหรือผู้อื่นผ่าน endpoint นี้
- ผู้ดูแลเลือกชุดเลข ค้นหาบุคลากรจาก Core แล้วยืนยันบุคลากร ชุดเลข และการมอบ/ถอนก่อนบันทึก โดยไม่ต้องระบุเหตุผล (คำยืนยัน 8 ธันวาคม 2026) การมอบต้องเป็นบุคลากรภายในคณะที่ยัง active ส่วนการถอนรองรับ mapping เก่าของบุคลากร inactive หรือที่ directory หาไม่พบ
- เปลี่ยนเฉพาะ `userbook` ระดับ 2 ไม่แก้สิทธิ์ระดับอื่น ไม่เพิ่มสิทธิ์ใช้เลขหรืออ่านหนังสือลับ/แก้แทน และถอนผู้จัดการคนสุดท้ายได้
- หน้าจอ refresh รายชื่อและรุ่นข้อมูลเมื่อสำเร็จ เมื่อผลการส่งไม่แน่นอนจะเก็บ payload, UUID และ expectedVersion เดิมไว้สำหรับ retry ไม่สร้างคำขอใหม่เงียบ ๆ เมื่อ conflict ต้องโหลดข้อมูลล่าสุดและยืนยันใหม่
- ยังปิดการเขียนโดยค่าเริ่มต้น หากยังไม่ผ่าน migration/enablement จะมีสถานะยังไม่พร้อม โดยหน้าดูสิทธิ์ #16 ยังคงทำงานแยกจาก writer

## Contract

แก้ผลค้นหา 8 ธันวาคม 2569: ผู้ที่เป็นผู้จัดการชุดเลขนั้นแล้วแสดง “มีสิทธิ์แล้ว” แทนปุ่มมอบสิทธิ์ ตรวจจาก service โดยไม่อิงรายชื่อที่แบ่งหน้าบนจอ ปิดทั้งการกดเมาส์และ Enter/Space และค้นใหม่เมื่อรุ่นสิทธิ์เปลี่ยน ไม่เปลี่ยนสิทธิ์จริงจากการค้นหา

| Next.js | genbookno service POST | ผลลัพธ์ |
| --- | --- | --- |
| GET `/api/admin/manager-state?seriesId=…` | `permissions/managers/state` | `{ready,version,reason?}` admin เท่านั้น |
| GET `/api/admin/staff?seriesId=…&q=…` | `permissions/staff` | `{staff:[{staffId,displayName,departmentName,hasPermission}]}` active faculty สูงสุด 20 คน ตรวจสิทธิ์ผู้จัดการเฉพาะชุดเลขที่เลือก |
| POST `/api/admin/managers` | `permissions/managers/change` | `{seriesId,targetStaffId,action,changed,version,requestId}` |

การเปลี่ยนรับ `{seriesId,targetStaffId,action:'grant'|'revoke',reason,requestId,expectedVersion}`; Next.js ส่งเป็น `input` พร้อม actor จาก session ที่ตรวจแล้วเท่านั้น ตรวจ same-origin ก่อน mutation ไม่รับ actor/role/department จาก browser และปฏิเสธ field เกิน/ซ้ำ

`reason` เป็น optional; ไม่ส่งหรือส่งข้อความว่าง normalize เป็น `''` สำหรับ audit และ request hash เหตุผลเดิมที่ส่งยัง trim และจำกัด 500 ตัวอักษร ไม่รับ null หรือชนิดอื่น หน้าเว็บไม่แสดงช่องเหตุผล รหัสบุคลากรตรงรูปแบบและขนาด VARCHAR(20) ของระบบเดิม UUID คำขอเป็น global key ส่วน expectedVersion ใช้ป้องกันการเขียนทับข้อมูลที่เปลี่ยนไปแล้ว service ตรวจทุก field ซ้ำอีกชั้น และใช้ no-store ทุก response

### การจัดหน้าตามคำยืนยัน 8 ธันวาคม 2026

- เลือกชื่อชุดเลขแล้วเปิด Modal แทนการต่อส่วนจัดการใต้รายการ ปิดแล้วคืน focus ให้จุดที่เปิด โดยตำแหน่งหน้ารายการคงเดิม
- ปุ่มประเภท “ผู้จัดการชุดเลข / ผู้ใช้เลข” อยู่ซ้าย ปุ่ม “มอบสิทธิ์ / ถอนสิทธิ์” อยู่ขวาในแถวเดียวกัน จอแคบจัดแถวตามพื้นที่
- การเลือกบุคลากรและยืนยันแสดงทีละขั้นใน Modal เดียว ไม่ซ้อนหน้าต่าง
- ซ่อนรหัสบุคลากรในรายชื่อ ผลค้นหา และคำยืนยัน แสดงรูปจาก `uniStaffId` ของ Core (ห้ามใช้ `staffId` แทน), ชื่อ และหน่วยงานชิดกัน หากไม่มีรูปใช้ placeholder; หน่วยงานตัดท้ายด้วย ellipsis และมีชื่อเต็มใน title
- audit ยังคงผู้ดำเนินการ เป้าหมาย เวลา และผลการเปลี่ยนสิทธิ์ การ retry ใช้ requestId/version เดิม

## ข้อมูลและ transaction

ร่าง migration อยู่ใน ronaldo-service โมดูล genbookno ที่ `20261127160000_manager_permissions` และมี preflight แบบอ่านอย่างเดียว เอกสาร schema/rollout คือ `docs/genbookno/manager-mutation-schema.md`

- เปลี่ยน engine เฉพาะ `userbook` เป็น InnoDB และเพิ่ม UNIQUE(staff_id,bookdept_bookdeptid,userlevel_iduserlevel) โดยคงคอลัมน์และ ID เดิม
- เพิ่ม `genbook_permission_revision` สำหรับ serialize การเปลี่ยนสิทธิ์รายชุด และ `genbook_permission_event` สำหรับ audit และ exact replay ของคำขอ
- การเปลี่ยน mapping, version และ event อยู่ใน transaction เดียว การบันทึก audit ล้มเหลวต้อง rollback mapping/version ด้วย ไม่มีการรายงานสำเร็จแบบขาด audit
- คำขอเดิมหลังสำเร็จคืนผลเดิม โดยตรวจ actor/hash ตรงก่อน UUID เดิมกับข้อมูลหรือ actor อื่นได้ 409; no-op บันทึก changed=0 อย่างตรงไปตรงมา ไม่เพิ่ม version หรือกล่าวว่าเปลี่ยนสิทธิ์แล้ว
- timestamp ของ event ใช้ UTC_TIMESTAMP(3) และการแสดงผลธุรกิจใช้ Asia/Bangkok ไม่มีการย้ายข้อมูลหนังสือหรือแก้ตัวนับเลข

## ข้อเท็จจริงก่อน rollout

- 27 พฤศจิกายน 2026: preflight แบบอ่านอย่างเดียวของฐานที่ตั้งค่าไว้พบ userbook เป็น MyISAM, duplicate triple 3 กลุ่ม รวมแถวเกิน 3 แถว โดย 2 กลุ่มอยู่ในระดับผู้จัดการ ไม่มีการลบหรือรวมแถว
- 30 พฤศจิกายน 2026: พยายามอ่านซ้ำเพื่อระบุ candidate/keeper ID แต่ connection/query ไม่สำเร็จ จึงไม่ถือว่าตัวเลขวันที่ 27 เป็นผลยืนยันข้อมูลปัจจุบัน และยังไม่มีรายชื่อแถวที่อนุมัติให้ลบ
- ห้ามรัน ALTER/ลบแถวซ้ำ/สร้างตารางกับฐานที่ใช้อยู่โดยอาศัยคำสั่งพัฒนานี้ ต้องมี preflight ปัจจุบัน สำรองสอดคล้องกับ MyISAM และแผนจัดการเฉพาะ duplicate ที่เจ้าของอนุมัติ
- ก่อนเปิด writer ต้องหยุด legacy PHP manager-write paths เพราะ writer เก่าข้าม version/audit ใหม่ได้ เก็บระบบอ่านไว้ได้
- `GENBOOKNO_MANAGER_WRITES_ENABLED` มีค่าเริ่มต้น false ต้องเปิดอย่างตั้งใจหลังอนุมัติ migration, reconciliation และการหยุด writer เก่าเท่านั้น ไม่เปลี่ยน `.env` จริงในงานนี้
- ไม่มี down migration ที่ลบ audit; rollback application โดยปิด writer และเก็บข้อมูลทั้งหมด หลังมี mutation แล้วห้าม restore dump เก่าเพื่อย้อนสิทธิ์โดยไม่มีการกระทบยอด

## การตรวจ

ใช้ HTTP API ของ service กับ MySQL สังเคราะห์แยกเป็นหลัก ทดสอบ allowed/denied, revoke-last, active/inactive grantee, replay/no-op/collision, stale version, concurrent requests, database uniqueness และ audit-failure rollback การทดสอบ Next.js แยกตรวจ session forwarding, CSRF, validation และการส่ง retry เดิม ไม่ใช้ mock เหล่านี้แทนหลักฐาน SQL transaction

### ผลตรวจ implementation ก่อนอนุมัติ rollout — 30 พฤศจิกายน 2026

- genbook `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` ผ่าน รวม build หลังแก้การกด Enter/Space บน action cell แล้ว
- `node --test tools/admin/*.test.mjs tools/issuance/*.test.mjs tools/search/*.test.mjs tools/ronaldo-auth/*.test.mjs`: ผ่าน 65/65 ไม่มี skip โดย admin routes รวม 26 กรณี (#17 ใหม่ 10 กรณี)
- ronaldo-service `npm.cmd run lint` (รวม typecheck) และ `npm.cmd run build` ผ่าน มี warnings เดิมใน Core/repair ที่ไม่ได้แก้ Lifecycle Prisma generate ตั้ง REPAIR_DATABASE_URL สังเคราะห์เพื่อ parse config เท่านั้น ไม่ migrate หรือต่อฐาน repair
- `npm.cmd test`: ผ่าน 463 กรณี มี 1 skipped ในชุดรวม ไม่อ้างว่าผ่านทุกกรณีโดยไม่มีข้อยกเว้น
- `npx.cmd vitest run --config test/genbookno/vitest.config.ts`: ผ่าน 28/28 ไม่มี skip รวม write ใหม่ 17 และ read regression 11 ใช้ MySQL สังเคราะห์แยกจากฐานแอป และ apply ร่าง migration เฉพาะฐานสังเคราะห์
- ทดสอบด้วย SQL จริงทั้ง audit-trigger failure rollback, คำขอ grant/revoke ที่รอ revision lock ต่อกัน, optimistic conflict, unique manager key และ COMMIT สำเร็จแต่สูญเสีย acknowledgement แล้ว retry ได้ผลเดิมเพียง event เดียว
- QA ตรวจหลัง implementation และหลังแก้ current locking read กับ keyboard action cells ไม่พบ Critical/High/Medium ค้าง
- Browser host ยังไม่พร้อมเมื่อพยายามตรวจอีกครั้งวันที่ 30 จึงไม่มีผลตรวจภาพ desktop/mobile หรือ keyboard interaction จริง ไม่ถือว่าผ่านการตรวจรับ UI
- ไม่มีการลบแถวจริง รัน migration จริง เปิด write flag แก้ Core หรือเปลี่ยน dependency; #17 และ #16 ยังไม่ปิด และยังไม่ได้ commit/deploy

## ผล rollout หลังอนุมัติ

- ฐานเป้าหมาย `127.0.0.1:3306/genbookno_db` ตรวจ MySQL/datadir ก่อนทำ ไม่เปลี่ยนฐานอื่น
- แถวซ้ำที่ลบ: iduserbook 135, 137, 152; เก็บ 11, 15, 113 ไว้ mapping กำพร้า 3 แถวคงเดิม
- สำรองภายใต้ WRITE lock และ fsync; restore SQL backup จริงกับ MySQL แยกแล้วตรวจ schema/rows ตรงก่อน DELETE ตรวจหลัง migration ว่าเป็น InnoDB, unique key พร้อม, event/revision ว่าง, fingerprint และ auto-increment ตรง
- ใช้บัญชีบำรุงรักษาทำ DDL โดยไม่เพิ่มสิทธิ์ให้บัญชีแอป ปัจจุบัน write flag เป็น true ใน runtime config และ default ตัวอย่างยัง false
- writer PHP เดิมที่ตรวจได้ในเครื่องชี้คนละพอร์ต (3307 ไม่ได้เปิด); ไม่มี genbookno service ทำงานระหว่าง migration ไม่อ้างว่าแก้หรือ freeze ระบบ Y: ที่เข้าถึงไม่ได้
- หลักฐานและ backup อยู่ใต้ `.local/manager-migration-20261130-approved-v2/` ที่ไม่เข้า git ห้ามเผยแพร่ข้อมูลหรือ credentials ใน backup
- API/web ทำงาน แต่ CENTRAL resolve `phoenix.eng.psu.ac.th` ไม่ได้ จึงยังตรวจ authenticated readiness ไม่ผ่านและได้ 503 ตาม fail-closed behavior ไม่ใช้บัญชีปลอมหรือแก้ Core เพื่อข้าม
- ไม่มีการเพิ่ม/ถอน manager จริงเพื่อทดลอง และยังไม่ปิด Issue จนกว่าจะตรวจบัญชีจริงและ UI ได้
- เพิ่มสคริปต์ `scripts/genbookno/apply-manager-migration.mjs` ใน service และตัวแปร maintenance URL แบบตัวอย่างที่ไม่ใช้กับแอป สคริปต์ self-test จริงและ QA ผ่าน การตรวจ lint/typecheck ของ service หลังเพิ่มสคริปต์ผ่าน (warnings เดิม)

## ไฟล์ในงาน #17

genbook:

- `app/api/admin/manager-state/route.ts`
- `app/api/admin/staff/route.ts`
- `app/api/admin/managers/route.ts`
- `lib/genbookno/permissions.ts`
- `app/workspace/admin/manager-controls.tsx`
- `app/workspace/admin/permissions-panel.tsx`
- `app/workspace/admin/permissions.css`
- `tools/admin/managers-route.test.mjs`
- เอกสารนี้

ronaldo-service (genbookno เท่านั้น):

- `src/modules/genbookno/permissions-write.ts`
- `src/modules/genbookno/genbookno.database.ts`
- `src/modules/genbookno/genbookno.module.ts`
- `.env.example` เฉพาะตัวแปร GENBOOKNO_MANAGER_WRITES_ENABLED แบบคอมเมนต์/default false
- `database/genbookno/migrations/20261127160000_manager_permissions/migration.sql`
- `database/genbookno/migrations/20261127160000_manager_permissions/preflight.sql`
- `docs/genbookno/permissions-write.md`
- `docs/genbookno/manager-mutation-schema.md`
- `test/genbookno/permissions-write.e2e-spec.ts`
- `test/genbookno/support/permissions-write-mysql.ts`
- `test/genbookno/vitest.config.ts`
- `scripts/genbookno/apply-manager-migration.mjs` (เพิ่มระหว่าง rollout)

งานอื่นที่ค้างใน git status เป็นของเดิม ไม่ได้ revert/stage/commit รวมกับงานนี้ ไม่มีการอนุมัติใช้งานจริงโดยนัยจากเอกสารนี้
