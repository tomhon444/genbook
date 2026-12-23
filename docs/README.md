# สารบัญเอกสารสำหรับการพัฒนา

อ่านเฉพาะแถวที่ตรงกับงาน แล้วเปิดหัวข้อที่เกี่ยวข้องในเอกสารนั้น ไม่ต้องอ่านทุกไฟล์ก่อนเริ่มงาน AGENTS.md เก็บกฎหลัก; CLAUDE.md อ้างไฟล์เดียวกันเพื่อไม่ทำสำเนาคำสั่ง

## เอกสารปัจจุบัน (Active)

| งาน | เอกสารที่ต้องใช้ |
| --- | --- |
| เปิดระบบ/ตรวจ runtime | [README](../README.md), [Core identity และ runtime](specs/ronaldo-auth.md) — ใช้คำแก้ไข instance ล่าสุดวันที่ 2 ธันวาคม 2026 |
| ขอบเขต client/API/database | [ADR 0004](adr/0004-client-api-database-layers.md), [T14 data API](tickets/14-genbookno-data-api.md), [T15 ฐานเดียว](tickets/15-genbookno-db-consolidation.md) |
| กฎชุดเลข ปี เวลา เลขย้อนหลัง retry/PDF/แก้ไข | [วันทำการและวันหยุด — 4 ธันวาคม](specs/issuance-working-days.md), [T01 กฎเลข](tickets/Done-01-numbering-rules.md), [T03 คำยืนยันข้อยกเว้น](tickets/Done-03-document-exceptions.md), [ADR 0002](adr/0002-backdated-subnumber-allocation.md); อ่าน scope T15 สำหรับ cancellation |
| สิทธิ์อ่าน/ค้นหา/รายละเอียด/PDF | [สิทธิ์อ่านที่รับรอง 1 ธันวาคม](specs/document-read-permissions.md), [สัญญาค้นหาและประวัติการปรับ](specs/local-document-search.md) |
| Login และวงจรบุคลากร | [Core identity](specs/ronaldo-auth.md), [T02](tickets/02-identity-permissions.md), [T13 release gate](tickets/13-faculty-identity-release-gate.md) |
| สิทธิ์จัดการชุดเลข | [ภาพรวมและคำยืนยัน](specs/admin-permissions.md), [read API/mapping ที่พิสูจน์แล้ว](specs/admin-permissions-read.md) |
| เปลี่ยนผู้จัดการ/ผู้ใช้เลข | [manager writer และ rollout](specs/admin-manager-changes.md), [usage writer](specs/admin-usage-changes.md) |
| อ่านประวัติสิทธิ์ | [history API และขอบเขตที่รับรอง](specs/admin-permission-history.md) |
| จัดการหน่วยงาน/ประเภท/ชุดเลข | [configuration #20](specs/admin-book-series-configuration.md) — lifecycle/version/schema/rollout แยกจากสมาชิก |
| PDF validation และสัญญาเดิม | [PDF](specs/local-pdf-attachments.md), T14/T15 — storage/atomicity เดิมเป็นประวัติ local ให้ตรวจ service ปัจจุบัน |
| UI/ฟอร์ม | [ลำดับฟอร์ม](specs/workspace-legacy-layout.md); อ่าน node_modules/red-wyvern-ui-kit/AGENTS.md และคู่มือ kit ตามงาน สี/shell ของ kit เป็นกฎปัจจุบัน |
| คำศัพท์/คำตัดสิน | [GLOSSARY](../GLOSSARY.md), [domain conventions](agents/domain.md), เฉพาะ ADR ที่ได้รับผลกระทบ |
| ติดตาม GitHub Issues | [tracker conventions](agents/issue-tracker.md), [ticket index](tickets/README.md) — local เป็น snapshot ไม่ใช่ผล sync สด |
| ย้าย/ตรวจรับข้อมูลเดิม | [T12](tickets/12-legacy-migration.md), T15, [ADR 0001](adr/0001-preserve-unresolved-legacy-history.md), [ADR 0003](adr/0003-live-central-and-genbook-cutover.md); ค้น archive เฉพาะ snapshot ที่เกี่ยวข้อง |

## หลักฐานประวัติ (Historical)

แต่ละคอลเลกชันมีสารบัญชื่อไฟล์ต้นฉบับและ anchor ประจำเอกสาร คงรายละเอียดทางเทคนิค เงื่อนไข คำสั่ง ผลตรวจ hash/จำนวนข้อมูล และงานที่ยังไม่รับรอง อ่านเฉพาะหัวข้อ ไม่ใช้คำสั่งเก่าเป็นคู่มือเปิดระบบปัจจุบัน

| คำถาม/หลักฐาน | คอลเลกชัน |
| --- | --- |
| ระบบเดิม/ที่มาความต้องการ/สิทธิ์ | [Legacy analysis](archive/legacy-analysis.md) |
| Raw preservation/reservations/promotion/rollback | [Migration preservation](archive/migration-preservation.md) |
| ประวัติถาวร/reference mapping | [Migration mapping](archive/migration-mapping.md) |
| เลขซ้ำ/ข้อมูลผิด/ชื่อและประเภทที่มีข้อยกเว้น | [Migration investigations](archive/migration-investigations.md) |
| ตาราง mapping/CENTRAL/AC2 | [Migration review](archive/migration-review.md) |
| ผลซ้อม mapping ที่รับรอง/HTTP AC4 | [Migration rehearsals](archive/migration-rehearsals.md) |
| Source discovery/dump/native/live import | [Import history](archive/import-history.md) |
| Local identity/launcher/MySQL instance/พอร์ต | [Runtime history](archive/runtime-history.md) |
| ออกเลขปกติ/ย้อนหลังรุ่น local | [Issuance history](archive/issuance-history.md) |
| รายละเอียด/แก้ไข/version/audit รุ่น local | [Document history](archive/document-history.md) |
| สี/layout ก่อนใช้ kit ปัจจุบัน | [UI history](archive/ui-history.md) |

[สเปกรุ่นแรก](specs/correspondence-numbering.md) และ completed tickets คงไว้เพื่ออ้าง requirement/คำยืนยัน/เกณฑ์รับงานตามรุ่น ไม่ใช่หลักฐานว่าปัจจุบัน production ผ่านแล้ว [T11](tickets/11-cancellation.md) บันทึกขอบเขตรุ่นแรกที่ไม่ทำ cancellation; T15 เพิ่มขอบเขตภายหลัง

## ความต่างระหว่างรุ่นและสิ่งที่ยังต้องรับรอง

- ปัจจุบัน service → genbookno_db ตาม ADR 0004/T15; genbook_db และ direct DB ในประวัติเป็นแผนเดิม แก้ diagram AGENTS ให้ตรง ADR แล้ว F:/Work/project/ronaldo-service เป็น path เครื่องเดิม ใช้ sibling checkout/โมดูลเดียวกันในเครื่องนี้
- Runtime ใช้ Laragon C:/laragon/data/mysql-8 ตามคำแก้ไข auth วันที่ 2 ธันวาคม ไม่ใช้ .local/t12-persistent/genbook-db แม้พอร์ตตรงกัน; npm run dev ปัจจุบันเปิดเฉพาะ Next.js ไม่เปิด service/DB ตาม local-stack รุ่นเดิม
- สิทธิ์อ่าน 1 ธันวาคมแทน publication เดิม; สี/shell ใช้ kit แทน UI history เก็บคำยืนยันเก่าไว้ตามวัน ไม่สร้างกฎใหม่
- ยอดและผลซ้อม T12 ผูกคนละ snapshot กับฐาน T15 ที่คงปี 2569 ห้ามนำผลเดิมมารับรอง mapping/PDF/สิทธิ์ฐานปัจจุบันโดยอัตโนมัติ
- admin-permissions มีข้อเสนอและ prerequisites ก่อนพิสูจน์ mapping; admin-permissions-read บันทึกผลพิสูจน์แล้ว history ใช้คำยืนยัน #19 วันที่ 1 ธันวาคม manager writer มีทั้งก่อน rollout และผล rollout ที่อนุมัติ 30 พฤศจิกายน ต้องอ่านวันที่กำกับ
- วันที่ 4 ธันวาคม ผู้ใช้รับรองรายการตรวจ UI หลักครบ 8/8 ตาม T14/T15; วันที่ 8 ธันวาคม ผู้ใช้รับรองรายการตรวจหน้าแอดมินครบแล้ว (ไม่รวมหน้าประวัติที่นำออก) ตาม [บันทึกตรวจรับ](tickets/README.md#ผลตรวจรับหน้าแอดมิน--8-ธันวาคม-2026-asiabangkok) และ usage schema rollout local แล้ว ส่วน configuration #20 rollout ฐานสำเนา local แล้วเช่นกัน ยังเหลือ T13/T02, หลักฐานแต่งตั้งผู้ดูแลแรก, ตรวจรับข้อมูลปี 2569, เกณฑ์ API/audit ของ T14 และการเตรียมเปิดใช้จริง ไม่ถือว่ารับรองฐานใช้งานร่วม/production หรือปิด GitHub Issues
- DB guidance ใน profile .codex/agents/*.toml อยู่ใต้ขอบเขต AGENTS/ADR 0004 เสมอ ไม่อนุญาต DB ใน client; profile ไม่บังคับอ่านทุกเอกสาร

## การดูแลเอกสาร

อัปเดตข้อกำหนดที่แหล่งหลักของงานนั้น ให้ประวัติระบุรุ่น/scope คง ADR รายคำตัดสินและ ticket รายเกณฑ์รับงานเพราะหน้าที่ต่างกัน ไม่ถือว่าไฟล์เป็น Obsolete จากอายุหรือชื่อ หากขัดแย้งและยังไม่มีคำยืนยัน ให้คงทั้งสองข้อความพร้อมหลักฐาน/ผู้ตัดสินที่ต้องได้

เอกสารแพ็กเกจ node_modules และ skills .agents ไม่ใช่เอกสารหลักที่ทุก agent ต้องอ่าน ร่างและรายงานเก่าใน .local/.scratch รวมไว้ที่ `.local/markdown-history-20261204.zip` พร้อมดัชนี JSON และ SHA-256; เปิดเฉพาะเมื่อต้องตรวจหลักฐานเก่า ไม่อ่านทั้งชุดเป็นบริบทเริ่มต้น
