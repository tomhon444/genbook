# มอบและถอนสิทธิ์ใช้ชุดเลข

งานต่อจากหน้าผู้จัดการชุดเลข ภายใต้สเปก `admin-permissions.md` ผู้ใช้สั่งพัฒนาต่อวันที่ 1 ธันวาคม 2026 และให้รวมการทดสอบผ่านบัญชี/ข้อมูลจริงไว้หลังทำหน้าอื่นเสร็จ งานนี้ไม่ถือว่าผ่าน live acceptance หรือปิด #16–#17

## ขอบเขตและกฎ

- เพิ่มการมอบ/ถอนในแท็บ **ผู้ใช้เลข** ของ `/workspace/admin` ใช้รายชื่อ/การแบ่งหน้าเดิม
- เฉพาะผู้จัดการปัจจุบันของชุดนั้น (`userbook` ระดับ 2) เปลี่ยนสิทธิ์ได้ ผู้ดูแลที่ไม่ได้เป็นผู้จัดการยังดูรายชื่อได้ แต่ไม่มีสิทธิ์เขียนโดยอาศัยบทบาทผู้ดูแลอย่างเดียว
- สิทธิ์ใช้เลขเป็น mapping `bookdept_user(staff_id,bookdept_id)` ไม่ใช่บทบาท login ไม่เพิ่มสิทธิ์อ่านหนังสือลับหรือแก้หนังสือผู้อื่น
- ค้นหาและมอบให้บุคลากรภายในคณะที่ active ผ่าน Core directory ได้ข้ามหน่วยงาน ถอน mapping เก่าของบุคลากร inactive/หาไม่พบได้
- ชุดที่ `bookdept.dept_id='*'` ยังใช้เลขได้ตามกติกาเดิมหลังถอน mapping รายบุคคล หน้าจอต้องแจ้งตรงนี้ ไม่สัญญาว่าการถอนจะปิดสิทธิ์ทั้งหมด
- การออกเลขคำขอใหม่ตรวจ mapping ปัจจุบันอยู่แล้ว ไม่เปลี่ยนกติกาตัวเลข ตัวนับ การเป็นเจ้าของ หรือ exact replay ของการออกเลขเดิม

## API

| Next.js | genbookno POST | ผลลัพธ์ |
| --- | --- | --- |
| GET `/api/admin/usage-state?seriesId=…` | `permissions/usage/state` | `{ready,version,reason?}` |
| GET `/api/admin/usage-staff?seriesId=…&q=…` | `permissions/usage/staff` | `{staff:[{staffId,displayName,departmentName,hasPermission}],globalUsage}` |
| POST `/api/admin/usage` | `permissions/usage/change` | `{seriesId,targetStaffId,action,changed,version,requestId,globalUsage}` |

Actor มาจาก verified server session เท่านั้น Next.js ส่ง `staffId` แยกกับ input, service ตรวจ identity และสิทธิ์ปัจจุบันซ้ำ ไม่รับ role/หน่วยงาน/actor เพิ่มจาก browser ทุก response เป็น no-store

Input ใช้ `{seriesId,targetStaffId,action:'grant'|'revoke',reason?,requestId,expectedVersion}` ตามคำยืนยัน 8 ธันวาคม 2026 หน้าเว็บไม่ถามเหตุผล; ไม่ส่งหรือส่งว่าง normalize เป็น `''` ใน audit/hash เหตุผลเดิมยังรองรับสูงสุด 500 ตัวอักษร ไม่รับ null หรือชนิดอื่น UUID และ version เดิมต้องคงไว้เมื่อผลบันทึกไม่แน่นอน; 409 ต้องโหลดข้อมูลล่าสุดและยืนยันใหม่; 401 หมด session; 403 ไม่มีอำนาจในชุดนั้น; 400 ข้อมูลไม่ถูกต้อง; 503 ระบบหรือ schema ยังไม่พร้อม การจัด Modal และรูปบุคลากรใช้รูปแบบเดียวกับ [หน้าผู้จัดการ](admin-manager-changes.md#การจัดหน้าตามคำยืนยัน-8-ธันวาคม-2026)

## Persistence และ rollout

แก้ผลค้นหา 8 ธันวาคม 2569: ผู้ที่มีสิทธิ์รายบุคคลในชุดที่เลือกแสดง “มีสิทธิ์แล้ว” แทนปุ่มมอบสิทธิ์ หากเปิดใช้ทั่วไปและไม่มีสิทธิ์รายบุคคลแสดง “ใช้ได้ทั่วไป” โดยไม่เสนอการมอบซ้ำ ตรวจสถานะจาก service ไม่อิงรายชื่อที่แบ่งหน้า ปิดทั้งเมาส์และ Enter/Space และโหลดผลใหม่เมื่อรุ่นสิทธิ์เปลี่ยน การค้นหาไม่เขียนสิทธิ์หรือเปลี่ยนกฎเปิดใช้ทั่วไป

เอกสาร service: `docs/genbookno/usage-mutation-schema.md` และ `docs/genbookno/usage-permissions.md`

ตาราง `bookdept_user` เดิมเป็น MyISAM จึงต้องมี **migration ใหม่** เปลี่ยนเป็น InnoDB และ unique staff/series พร้อม revision/event สำหรับ usage แยกจาก manager event เดิม ห้ามเปลี่ยน migration #17 ที่ apply แล้ว ไม่จัดการ duplicate/null/orphan เงียบ ๆ ไม่เดาความหมายหรือแก้ `dept_id` ของ mapping เก่า

Writer ใช้ `GENBOOKNO_USAGE_WRITES_ENABLED` ค่าเริ่มต้น false และตรวจ engine/constraint ก่อนเขียน Mapping/version/audit อยู่ใน transaction เดียว ตรวจ manager authority อีกครั้งภายใต้ shared manager revision lock เพื่อ serialize กับการถอนผู้จัดการ Usage UUID/replay อยู่ใน usage ledger ของตนและ hash มี operation namespace ไม่อ้างว่าคีย์ unique ข้าม manager/usage ledger

**ฐาน Laragon ในเครื่องเปิดใช้งานแล้ววันที่ 8 ธันวาคม 2569 หลังผู้ใช้อนุมัติ:** สำรองตารางสิทธิ์แบบสอดคล้องกับ MyISAM ทดสอบกู้คืนและซ้อม migration ก่อนปรับจริง คงสิทธิ์เดิม 1,844 รายการครบ รวม 37 รายการที่อ้างชุดเลขเก่า ไม่ลบหรือเพิ่ม/ถอนสิทธิ์ใคร API usage state ตอบ 200 พร้อม `ready:true` และ health `api/db/central=up` ดู [หลักฐาน rollout ฝั่ง service](../../../ronaldo-service/docs/genbookno/usage-mutation-schema.md#approved-local-rollout--8-december-2026) ไม่ครอบคลุมฐานใช้งานร่วมอย่างเป็นทางการหรือการตรวจรับการมอบ/ถอนผ่าน UI การย้อนกลับให้ปิด writer และเก็บ audit/revision ไม่ restore dump เก่าทับสิทธิ์ที่เปลี่ยนแล้ว

## การตรวจ

- Next.js route tests: session, same-origin, strict vocabulary, scoped search, forged authority, no-store, error sanitization และ exact retry forwarding
- Service HTTP/MySQL tests ใช้ identity สังเคราะห์และฐานชั่วคราวแยกจากฐานผู้ใช้ ครอบคลุม manager scope/admin ไม่มี bypass, global eligibility, stale version/replay/no-op, transaction rollback และการแข่งขันกับการถอนผู้จัดการ
- การตรวจ desktop/mobile/keyboard และ grant/revoke ด้วยบัญชีจริง รวมถึงผลต่อคำขอออกเลขถัดไปยังรอรอบ acceptance รวมตามที่ผู้ใช้กำหนด

## ผลตรวจ 1 ธันวาคม 2026

- genbook: `npm.cmd run lint`, `npm.cmd run typecheck` ผ่าน; `node --test tools/admin/*.test.mjs tools/issuance/*.test.mjs tools/search/*.test.mjs` ผ่าน 59/59
- service: encoding/legacy charset/module boundaries, Oxlint และ `tsc --noEmit -p tsconfig.json` ผ่าน (มี warnings เดิมนอกงานนี้); `node node_modules/@nestjs/cli/bin/nest.js build` ผ่าน โค้ดและ tests ใหม่ผ่าน scoped Oxlint โดยไม่มี warning
- `node node_modules/vitest/vitest.mjs run --config test/genbookno/vitest.config.ts` ผ่าน 40/40 ในสามไฟล์ รวม usage 12 กรณีบน MySQL ชั่วคราว มีการตรวจ lock wait จริงขณะถอนผู้จัดการ, audit rollback ไม่ทิ้ง mapping และเรียก `GenbooknoWriter.issue` จริงหลังถอนสิทธิ์ด้วย actor เดิม ได้ 403 โดยไม่มีเลขที่จองเพิ่ม
- QA ตรวจหลัง implementation ไม่พบ Critical/High และตรวจว่ากรณีทดสอบข้างต้นทดสอบพฤติกรรมจริง
- โหลด local service รุ่นใหม่แล้ว health HTTP 200: api/db/central up; route usage ผ่าน credential และหยุดที่ validation ด้วย body ว่าง (400) โดยไม่ค้นบุคลากรหรือเปลี่ยนสิทธิ์ ยืนยัน runtime usage flag ยังปิด
- ไม่แก้ Core, ไม่เพิ่ม dependency, ไม่รัน migration/cleanup หรือเปลี่ยนสิทธิ์จริง; UI acceptance และการอนุมัติ rollout ฐานจริงยังคงค้าง ไม่ปิด issue
