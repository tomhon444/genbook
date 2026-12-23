# #16 — อ่านข้อมูลสิทธิ์ชุดเลข

ขอบเขต: พื้นที่จัดการสิทธิ์แบบอ่านอย่างเดียวตาม [Issue #16](https://github.com/tomhon444/genbook/issues/16) ภายใต้ [สเปก #15](https://github.com/tomhon444/genbook/issues/15) ไม่รวมการมอบ/ถอนสิทธิ์หรือเปิดใช้ production

## หลักฐานและ mapping

ตรวจ 27 พฤศจิกายน 2026 (Asia/Bangkok) จาก source ระบบเดิมที่ `C:/laragon/www/book-number` และรายงาน [legacy identity/permissions](../archive/legacy-analysis.md#legacy-identity-permissions-analysis) ใช้ STAFF_ID ตรงกับ `centralStaffId` ของ Core identity ไม่ใช่ `uniStaffId` และไม่แปลงรหัสบุคลากรเป็นตัวเลข

- ผู้ดูแล: `userlevel.staff_id` และ `userlevel.userlevel='1'` ตามคำอธิบายระดับที่ controller user และ lookup ใน userlevel_model ค่า `0` ปรากฏใน controller บางแห่งแต่ไม่ยืนยันความหมาย จึงไม่ให้สิทธิ์บริหารจากค่า `0` เพียงอย่างเดียว
- ผู้จัดการ: `userbook.staff_id`, `userbook.bookdept_bookdeptid` และ `userbook.userlevel_iduserlevel='2'` ตาม bookdept_model ระดับ 2 ใน mapping นี้ไม่ใช่ global session role; legacy login fallback ใช้ session role 3
- ผู้ใช้เลข: `bookdept_user.staff_id` และ `bookdept_user.bookdept_id` การมี usage grant ไม่ให้สิทธิ์จัดการ
- ชุดเลข: `bookdept.bookdept_id` แสดงเป็นรหัสห้าหลัก ชื่อจาก `sub_dept` หรือ `book.book` เมื่อว่าง prefix จาก `book_number`; `dept_id='*'` เป็นเงื่อนไขใช้ชุดเลขทั่วไป ไม่ใช่อำนาจจัดการ จึงไม่ซ่อนชุดเลขด้วย issuance-only filters
- Engine: ไฟล์ `.MYD`/`.MYI` ใน datadir เดิมของ `userlevel`, `userbook`, `bookdept_user`, `bookdept` แสดงว่าเป็น MyISAM ขณะที่ ledger/audit ใหม่เป็น InnoDB การพัฒนา mutation ต่อไปต้องไม่สมมติ rollback ข้าม engine

## Bootstrap และขอบเขตอำนาจ

ยังไม่พบผู้ดูแลคนแรกหรือขั้นตอนแต่งตั้งจริงที่เจ้าของอนุมัติ งานนี้อ่าน mapping ที่มีอยู่เท่านั้น ไม่เพิ่ม default admin, environment allowlist, test login ในแอป หรือขนย้าย local_admin hook จากระบบเดิม บัญชีสังเคราะห์และ mapping จำลองใช้ในฐาน/HTTP test ที่แยกจากข้อมูลจริงเท่านั้น

การเปิดใช้งานจริงต้องมีหลักฐานแต่งตั้งผู้ดูแลและ mapping ที่ตรงกับ Core identity หากไม่พบ mapping ที่ให้สิทธิ์ให้ปฏิเสธ ไม่ยกระดับโดยเดาจากชื่อ หน่วยงาน หรือความสามารถในการ login

## Contract

Next.js routes ใช้ GET สำหรับอ่าน และส่งต่อเป็น POST ไปยัง service ผ่าน server-only client ทุกครั้ง actor มาจาก session ที่ตรวจแล้ว ไม่รับ actor/role/department จาก query ของ browser

| Browser GET | Service POST | ข้อมูล |
| --- | --- | --- |
| `/api/admin/access` | `/api/v1/genbookno/permissions/access` | `{canAccess, administrator}` ผู้ใช้ทั่วไปที่ยืนยันตัวตนแล้วได้ false |
| `/api/admin/series` | `/api/v1/genbookno/permissions/series` | `{administrator, series, total, page, pageSize}` เฉพาะชุดที่ดูแล |
| `/api/admin/members` | `/api/v1/genbookno/permissions/members` | `{series, kind, members, total, page, pageSize}` เฉพาะชุดที่มีอำนาจปัจจุบัน |

Service body มี `staffId` จาก trusted client; series รับ `filters: {q?,page?,pageSize?}`; members เพิ่ม `seriesId`, `kind: 'managers'|'users'` และ filters เดียวกัน ขนาดหน้า 20/50/100 ค่าเริ่มต้น 20 query ที่ไม่รู้จักหรือซ้ำต้องถูกปฏิเสธ

Series row: `{id,name,prefix,globalUsage}`; member row: `{staffId,displayName,departmentName}` การค้นหารายชื่อสิทธิ์ด้วย `q` ค้นหารหัสบุคลากรแบบ literal เท่านั้น ชื่อและหน่วยงานมาจาก Core directory โดยดึงเฉพาะหน้าที่ได้รับอนุญาต ไม่ search directory ทั้งหมดหรือ cache ข้าม request

ไม่มี identity/session ที่ใช้ได้: 401; ไม่มีอำนาจใน operation/ชุดเลข: 403; input ไม่ถูกต้อง: 400; service/directory/ฐานไม่พร้อม: 503 แบบไม่เปิดเผยรายละเอียดภายใน ทุก response ของการอ่านและข้อผิดพลาดใช้ no-store และ browser API แยก cache ตาม Cookie

## แนวทางสำหรับงานต่อไป

- #17 และ #18 ใช้ mapping ที่พิสูจน์แล้วและตรวจอำนาจปัจจุบันทุก mutation โดยไม่เพิ่มสิทธิ์อ่านลับ/แก้หนังสือแทน
- ก่อนเพิ่ม mutation ต้องออกแบบ uniqueness, retry/conflict, audit ถาวร และ failure consistency สำหรับ MyISAM/InnoDB พร้อมข้อเสนอ additive migration และ rollback ถ้าจำเป็น งานนี้ไม่เปลี่ยน schema
- #19 อ่าน permission audit แยกจาก document audit ตามขอบเขตที่ผ่านการทบทวน ไม่ใช้การอ่าน mapping เป็นสิทธิ์อ่านประวัติหนังสือ

## การตรวจรับ

ทดสอบหลักผ่าน HTTP API จริงของ genbookno กับฐาน MySQL สังเคราะห์ที่ใช้บัญชี SELECT-only ครอบคลุม admin/manager/ordinary/usage-only, role ที่ไม่ยืนยัน, query ปลอม, ข้ามชุด, pagination/search, mapping ถูกถอนระหว่าง session และ identity/service ล่ม ตรวจ forwarding/session ของ Next.js แยก และดูหน้าจอ desktop/mobile พร้อม keyboard

### ผลวันที่ 27 พฤศจิกายน 2026

- genbook: `npm.cmd run lint`, `npm.cmd run typecheck` และ `npm.cmd run build` ผ่าน รวมถึง build หลังแก้ผลตรวจ QA แล้ว
- genbook: `node --test tools/admin/*.test.mjs tools/issuance/*.test.mjs tools/search/*.test.mjs tools/ronaldo-auth/*.test.mjs` ผ่าน 55/55 ไม่มี skip โดยชุด admin ใหม่มี 16 กรณี
- ronaldo-service: `npm.cmd run lint` (รวม typecheck) และ `npm.cmd run build` ผ่าน มี warnings ใน Core/repair เดิมซึ่งไม่ได้แก้; lifecycle Prisma generate ต้องตั้ง REPAIR_DATABASE_URL แบบสังเคราะห์เพื่อ parse config เท่านั้น ไม่ได้ migrate หรือต่อฐาน repair
- ronaldo-service: `npm.cmd test` ผ่าน 463 กรณี มี 1 skipped ในชุดรวม จึงไม่อ้างว่าผ่านทุกกรณีโดยไม่มีข้อยกเว้น
- genbookno HTTP integration: `npx.cmd vitest run --config test/genbookno/vitest.config.ts` ผ่าน 11/11 ไม่มี skip ใช้ MySQL 8.0.30 datadir/port ชั่วคราว identity สังเคราะห์ และพิสูจน์ว่าบัญชีแอปเขียนไม่ได้ schema fixture อิง SDI เดิมรวม INT(5) UNSIGNED ZEROFILL; cleanup สำเร็จ
- ทดสอบ HTTP ของ Next จริงใน dev runtime แยกกับ service fixture สังเคราะห์: login/session, admin อ่านชุด/สมาชิกได้, ordinary อ่านรายการได้ 403, query role ปลอมได้ 400, SSR แสดงพื้นที่เฉพาะผู้มีสิทธิ์ ผ่าน ผลนี้เป็น HTTP/SSR ไม่ใช่ browser interaction และไม่แทน real-MySQL suite
- QA review หลัง implementation และหลังแก้พบว่าไม่มี Critical/High ค้าง แก้ข้อมูล roster ค้างเมื่อ nav รู้ว่าหมดสิทธิ์แล้ว เพิ่มการ refresh ทั้งสอง resource เมื่อ focus เพื่อจับการถอนสิทธิ์เพียงบางชุด และเพิ่ม Enter/Tab selection ตาม grid เดิม
- **ค้างตรวจ UI จริง:** browser host ไม่พร้อม และ Windows Computer Use หยุดเพราะยืนยัน URL ของ Chrome ไม่ได้ จึงไม่มีหลักฐานภาพ desktop/mobile หรือการกดคีย์บอร์ดจริง ไม่อ้างว่าตรวจ responsive/render ผ่าน และยังไม่ปิด #16
- ยังไม่แต่งตั้งแอดมินจริง ไม่แก้ schema/ข้อมูลจริง ไม่ deploy และไม่ commit งานค้างของผู้ใช้

## แก้ปัญหา runtime หลังผู้ใช้เปิดหน้าจอ — 27 พฤศจิกายน 2026

ผู้ใช้พบข้อความตรวจสอบสิทธิ์ไม่สำเร็จที่ `/workspace/admin` สาเหตุคือ genbookno service บน loopback port 3001 ยังใช้ process ที่เริ่มก่อน build ใหม่: `permissions/access` ตอบ 404 ขณะที่ endpoint เดิมตอบ 401 สำหรับ identity ทดสอบที่ไม่มีอยู่ ยืนยันว่า build มี controller ใหม่แล้ว จึงรีสตาร์ตเฉพาะ local genbookno service ด้วย config เดิม ไม่แก้บัญชีหรือข้อมูล

หลังรีสตาร์ต probe identity ที่ไม่มีอยู่ได้ 401/no-store ตามที่ควรเป็น ส่วน identity จาก session ในเครื่องที่ยังไม่หมดอายุได้ 200 และยืนยัน canAccess/administrator; series และ members ได้ 200/no-store เช่นกัน ข้อมูลตรวจเหล่านี้เป็นผล HTTP จริงแบบอ่านอย่างเดียว ไม่แสดงรหัสบัญชี ชื่อ หรือ secret ในรายงาน และยังไม่แทนการตรวจภาพ/keyboard/mobile จริง

## ไฟล์ในงานนี้

genbook:

- `app/api/admin/access/route.ts`
- `app/api/admin/series/route.ts`
- `app/api/admin/members/route.ts`
- `app/workspace/admin/page.tsx`
- `app/workspace/admin/loading.tsx`
- `app/workspace/admin/permissions-panel.tsx`
- `app/workspace/admin/permissions.css`
- `app/workspace/workspace-nav.tsx`
- `lib/genbookno/permissions.ts`
- `tools/admin/permissions-route.test.mjs`
- เอกสารนี้

ronaldo-service (โมดูล genbookno เท่านั้น ไม่แก้ Core):

- `src/modules/genbookno/permissions-read.ts`
- `src/modules/genbookno/genbookno.module.ts`
- `docs/genbookno/permissions-read.md`
- `test/genbookno/permissions-read.e2e-spec.ts`
- `test/genbookno/support/permissions-mysql.ts`
- `test/genbookno/vitest.config.ts`

รายการ git status มีงานเดิมของผู้ใช้ในทั้งสอง repository แยกจากรายการนี้ ไม่ได้ stage/commit/revert งานเหล่านั้น Runtime fixture และ session สังเคราะห์สำหรับ HTTP/SSR อยู่ใต้ `.local` ที่ gitignore ไว้ ไม่ใช่ส่วนของแอปที่ส่งมอบ
