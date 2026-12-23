# Genbook Offline Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ดับเบิลคลิก `เปิดระบบสาธิต.bat` บน Desktop Windows แล้วนำเสนอหน้าจอจริงกับข้อมูลสมมติได้ครบทุกเมนูโดยไม่มีอินเทอร์เน็ต

**Architecture:** สร้างสำเนา Next.js ในพื้นที่แยกก่อนวันนำเสนอ เปลี่ยนเฉพาะสำเนาให้ใช้บัญชีตัวอย่างและบริการจำลองในโปรเซส Node ที่ควบคุมการเปิดเว็บ ตัวจำลองถือข้อมูลใน RAM และรับเฉพาะคำขอจากเว็บเดโมที่ยืนยันกุญแจประจำรอบ

**Tech Stack:** Node 24, Next.js 16.4.5, TypeScript, Red Wyvern UI Kit, CoreUI 5, AG Grid Community 36, pdf-lib, node:test และ Chrome ผ่าน playwright-core แยกจาก dependencies ของเว็บ

**Spec:** [แบบที่อนุมัติ](../specs/2026-12-18-offline-demo-design.md)

## Global Constraints

- ไฟล์ใหม่ด้านล่างอ้างจาก `tools/offline-demo/full/` เท่านั้น คง `Genbook-Offline.html` เดิม ไม่แก้เว็บจริง ไม่ stage หรือ commit งานของผู้ใช้
- ไม่อ่าน `.env*` ไม่ใช้ฐานข้อมูล รหัสผ่าน หรือบริการจริง เปิดเฉพาะ `127.0.0.1` ปิด telemetry ใช้ชื่อคุกกี้ `genbook_demo_session` กุญแจสุ่มใหม่ต่อรอบ ห้าม fallback ไปภายนอก
- ทุกหน้าแสดง “สาธิตออฟไลน์” และนาฬิกา Asia/Bangkok สมมติวันทำการ 18 ธ.ค. 2569 เวลา 10:00 น. ไม่อ้างว่าตรวจปฏิทินจริง
- ยึดรูปแบบ request/response จาก Route Handlers และผู้เรียกใน `app/workspace` อ่านเอกสารเฉพาะหัวข้อใน `docs/README.md` ก่อนทำแต่ละส่วน หากขัดกันให้รายงาน ไม่สร้างกฎธุรกิจใหม่
- ใช้ node:test ในโฟลเดอร์ข้างต้น แต่ละงานเขียนเคสแรกให้ล้มก่อนทำจริง ทำซ้ำทีละกรณี ตรวจ diff เฉพาะไฟล์ตัวเองก่อนส่งตรวจ ไม่เพิ่ม dependency ในโปรเจกต์

## Review Focus

1. เปิดซ้ำหรือพอร์ตชนโปรแกรมอื่น ต้องไม่เปิดเว็บผิดตัวหรือปิดโปรแกรมอื่น
2. รูปโปรไฟล์และรูปบุคลากรใน Admin ต้องไม่โหลดจากคณะ
3. แท็บเก่าหลังรีเซ็ตต้องไม่ส่งคำขอเดิมเข้าชุดข้อมูลใหม่
4. การส่งซ้ำหลังเครือข่ายในเครื่องสะดุดต้องไม่กินเลขเพิ่ม
5. ถอนสิทธิ์ขณะแบบฟอร์มเปิดอยู่ ต้องปฏิเสธการบันทึกแม้ UI ยังแสดงปุ่ม

---

### Task 1: สำเนาเว็บที่ไม่เชื่อมภายนอก

**Files:** สร้าง pack.mjs, overlay/next.config.ts, overlay/transport.ts และ `pack.test.mjs`

**Interfaces:** prepare(target:string):Promise<void> สร้างสำเนาในโฟลเดอร์ว่างเท่านั้น; call(path:string, body:unknown):Promise<Response> ติดต่อ loopback ที่กำหนดเท่านั้น

- [ ] เขียน `isolated build` เตรียมข้อมูลสมมติและตรวจ `assert.deepEqual(forbiddenFiles, []); assert.deepEqual(externalPhotoUrls, []); assert.equal(unknownOperation.status,404)`
- [ ] รัน `node --test pack.test.mjs` ยืนยัน FAIL เพราะยังไม่มีพฤติกรรมนี้
- [ ] คัดลอกตามรายการอนุญาต app, lib, assets และไฟล์ตั้งค่าที่จำเป็นจาก working tree ไม่ใช้ git archive แทนไฟล์ที่ยังไม่ commit สร้าง build แยก ใช้โมดูลที่ติดตั้งแล้ว ปิดรูปภายนอกใน profile-avatar.tsx และ admin/personnel-identity.tsx ใช้รูป kit แทน ปิด redirect และจำกัด CSP เฉพาะทรัพยากรท้องถิ่น
- [ ] รัน `node --test pack.test.mjs` อีกครั้ง ต้องผ่านทุกกรณีและไม่มี skip

### Task 2: บัญชี สถานะ และรีเซ็ต

**Files:** สร้าง service.mjs, state.mjs, overlay/auth.ts, overlay/login.tsx, overlay/banner.tsx, overlay/reset.ts และ `session.test.mjs`

**Interfaces:** createState():DemoState; dispatch(state:DemoState, request:Request):Promise<Response> ส่งต่อให้ handler ภายในด้วย Context={state,actor,now} และ body ที่ตรวจแล้ว; handler(ctx:Context, op:string, body:unknown):Response

- [ ] เขียน `reset revokes all tabs` เตรียมข้อมูลสมมติและตรวจ `assert.equal(oldTab.status,401); assert.equal(wrongOrigin.status,403); assert.equal(afterSwitch.bookCount,beforeSwitch.bookCount); assert.equal(afterReset.pdfCount,0)`
- [ ] รัน `node --test session.test.mjs` ยืนยัน FAIL เพราะยังไม่มีพฤติกรรมนี้
- [ ] ใช้ตัวเลือกบัญชี 5 บทบาทตามสเปกแทนช่องรหัสผ่านในสำเนา รักษา interface ของ lib/auth/server.ts และ lib/genbookno/client.ts ในสำเนา ตรวจ host/origin และ token ฝั่งบริการ แสดงโปรไฟล์และปุ่มรีเซ็ตที่ต้องยืนยัน เปลี่ยน generation ของ session และ retry key ทุกครั้งที่รีเซ็ต ล้างสิทธิ์ ประวัติ PDF และรายการที่เพิ่ม ทดสอบยกเลิกกล่องยืนยันแล้วข้อมูลไม่หาย
- [ ] รัน `node --test session.test.mjs` อีกครั้ง ต้องผ่านทุกกรณีและไม่มี skip

### Task 3: ค้นหาและสิทธิ์เอกสาร

**Files:** สร้าง seed.mjs, read.mjs และ `read.test.mjs`

**Interfaces:** seed():DemoState สำหรับ createState; canRead(ctx:Context, book:Book):boolean; read(ctx,op,body):Response ตาม handler งาน 2

- [ ] เขียน `confidential scope` เตรียมข้อมูลสมมติและตรวจ `assert.equal(owner.status,200); assert.equal(peer.subject,''); assert.equal(peer.canRead,false); assert.equal(facultySecretCount,0); assert.equal(hiddenQueryCount,0)`
- [ ] รัน `node --test read.test.mjs` ยืนยัน FAIL เพราะยังไม่มีพฤติกรรมนี้
- [ ] เตรียมหนังสือเก่าและใหม่มากกว่าหนึ่งหน้าต่อขอบเขต รองรับ search, history, detail, books/detail กรองสิทธิ์ก่อนค้น เรียง นับ และแบ่งหน้า ตาม docs/specs/document-read-permissions.md ทดสอบทั้ง 3 แท็บและการเข้ารายละเอียดโดยตรงจากต่างหน่วยงาน
- [ ] รัน `node --test read.test.mjs` อีกครั้ง ต้องผ่านทุกกรณีและไม่มี skip

### Task 4: การออกเลขและเลขย่อย

**Files:** สร้าง issue.mjs, mutation.mjs และ `issue.test.mjs`

**Interfaces:** issue(ctx,op,body):Response; mutate(ctx:Context, apply:(draft:DemoState)=>Response):Response เผยแพร่ draft หลังตรวจสำเร็จเท่านั้น

- [ ] เขียน `allocation retry` เตรียมข้อมูลสมมติและตรวจ `assert.equal(new Set(numbers).size,numbers.length); assert.equal(replay.id,first.id); assert.equal(afterFault.books.length,before.books.length); assert.notEqual(nextNumber,reservedNumber)`
- [ ] รัน `node --test issue.test.mjs` ยืนยัน FAIL เพราะยังไม่มีพฤติกรรมนี้
- [ ] รองรับ books/overview, preview, sources, issue, issue-backdated ตามรูปแบบที่ Route Handler ใช้ อ่าน ADR 0002 และกฎวันทำการ ใช้ข้อมูลเวลาเดียวกับแถบเดโม แยกชุด+ปี และเลขย่อยตามเลขหลัก ตรวจสิทธิ์ต้นทางก่อนเขียน ทำ mutation แบบ synchronous หลังรับข้อมูลครบ ทดสอบพร้อมกันผ่าน Promise.all, preview ไม่กินเลข, retry ต่าง payload, failure หลังกันเลขและ audit
- [ ] รัน `node --test issue.test.mjs` อีกครั้ง ต้องผ่านทุกกรณีและไม่มี skip

### Task 5: แก้ไข ยกเลิก และ PDF

**Files:** สร้าง document.mjs, sample-pdf.mjs และ `document.test.mjs`

**Interfaces:** documentAction(ctx,op,body):Response ใช้ canRead และ mutate; samplePdf():Promise<Uint8Array> ใช้ pdf-lib

- [ ] เขียน `document lifecycle` เตรียมข้อมูลสมมติและตรวจ `assert.deepEqual(downloaded,uploaded); assert.equal(stale.status,409); assert.equal(secretPdf.ok,false); assert.equal(reissued,false); assert.ok(audit.includes(reason))`
- [ ] รัน `node --test document.test.mjs` ยืนยัน FAIL เพราะยังไม่มีพฤติกรรมนี้
- [ ] ทำ books/amend, books/cancel, books/no-pdf และ binary upload/download ตามสัญญา client ตรวจ version เจ้าของ ชนิดและขนาดก่อนเปลี่ยนข้อมูล ทดสอบเปิดไฟล์ตัวอย่าง อ่านกลับหลังแก้ไข ปฏิเสธไฟล์เสียและสิทธิ์ข้ามบัญชี เก็บประวัติและเหตุผลยกเลิกโดยไม่คืนเลข
- [ ] รัน `node --test document.test.mjs` อีกครั้ง ต้องผ่านทุกกรณีและไม่มี skip

### Task 6: Admin และสิทธิ์ที่มีผลต่อการออกเลข

**Files:** สร้าง admin.mjs, permissions.mjs, configuration.mjs และ `admin.test.mjs`

**Interfaces:** admin(ctx,op,body):Response; mayUse(ctx:Context,seriesId:string):boolean ให้ issue ตรวจ ณ การบันทึกด้วย

- [ ] เขียน `admin revocation` เตรียมข้อมูลสมมติและตรวจ `assert.equal(ordinaryAdmin.ok,false); assert.equal(openFormAfterRevoke.ok,false); assert.equal(afterGrant.ok,true); assert.equal(historyActor,adminId)`
- [ ] รัน `node --test admin.test.mjs` ยืนยัน FAIL เพราะยังไม่มีพฤติกรรมนี้
- [ ] ต่อ permissions/*, admin-appointments/* และ configuration/* ตาม operation ที่ตัวแปลง query อนุญาต ตรวจสิทธิ์และ revision ทุกครั้ง ทดสอบอ่านกลับการแต่งตั้งและถอนสิทธิ์ การเพิ่มแก้ไขและเปลี่ยนสถานะประเภทหนังสือ เลขที่หนังสือ การผูกหน่วยงานและผู้ใช้ ตรวจประวัติ สลับบัญชีตรวจผลกับหน้าออกเลขจริงในสำเนา
- [ ] รัน `node --test admin.test.mjs` อีกครั้ง ต้องผ่านทุกกรณีและไม่มี skip

### Task 7: ตัวเปิด Windows และตรวจรับนอกเครือข่าย

**Files:** สร้าง launch.mjs, install.mjs, check-browser.mjs, README.md และ `launch.test.mjs`

**Interfaces:** start():Promise<{url:string,close:()=>Promise<void>}> ใช้ dispatch และสำเนาจาก prepare; node install.mjs จัดชุดใน %LOCALAPPDATA%/GenbookDemo และสร้าง Desktop/เปิดระบบสาธิต.bat ไม่ทับไฟล์อื่น

- [ ] เขียน `launcher collision` เตรียมข้อมูลสมมติและตรวจ `assert.equal(second.url,first.url); assert.notEqual(first.url,unrelated.url); assert.deepEqual(nonLoopbackRequests,[]); assert.equal(restarted.extraBooks,0)`
- [ ] รัน `node --test launch.test.mjs` ยืนยัน FAIL เพราะยังไม่มีพฤติกรรมนี้
- [ ] กำหนด environment รายการอนุญาตทั้งสองโปรเซส ตรวจ instance ด้วย nonce ก่อน reuse รอ ready ก่อนเปิด browser ปิดลูกเมื่อปิดหน้าต่าง launcher แจ้งข้อผิดพลาดภาษาไทย ทดสอบเส้นทาง Windows ที่มีช่องว่างและภาษาไทย ตรวจซ้ำจากไฟล์ Desktop จริงโดยปิดทางออกภายนอกเฉพาะชุดทดสอบ ไม่เปลี่ยนค่าเครือข่ายเครื่อง
- [ ] รัน `node --test launch.test.mjs` อีกครั้ง ต้องผ่านทุกกรณีและไม่มี skip

### ตรวจรับก่อนส่ง

- [ ] จากโฟลเดอร์ full รัน `node --test` และ `node install.mjs` ต้องผ่านและพบไฟล์เปิดจริงบน Desktop
- [ ] รัน `node check-browser.mjs` ใช้ Chrome กับ playwright-core จาก scratch บันทึกคำขอทั้งเว็บและบริการ ตรวจ `assert.deepEqual(failedFlows, [])` และ `assert.deepEqual(nonLoopbackRequests, [])` ระหว่างทำทุก flow งาน 2–7 รวมการรีเฟรช แบ่งหน้า ดู PDF และ Admin ทั้ง 5 หน้า ห้ามนับเพียงโหลดหน้าสำเร็จ
- [ ] ที่รากโปรเจกต์รัน `npm run lint && npm run typecheck && npm run build` ต้อง exit 0 ตรวจ git status เทียบก่อนเริ่ม ไม่เปลี่ยนเว็บหรือข้อมูลจริง
- [ ] QA ตรวจแยกจากผู้พัฒนา บันทึกผลผ่าน/ไม่ผ่าน/ไม่ได้ทดสอบรายเมนูใน README พร้อมวิธีเปิด ปิด รีเซ็ต และข้อจำกัดไฟล์ที่ดาวน์โหลด คง HTML เดิมเป็นทางสำรอง ห้ามส่งมอบว่าครบหากยังมีปัญหาวิกฤตด้านสิทธิ์หรือความถูกต้องของข้อมูล
