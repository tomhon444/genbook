# Legacy source discovery and import history

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/specs/remote-readonly-discovery.md](#remote-readonly-discovery)
- [docs/specs/live-legacy-import.md](#live-legacy-import)
- [docs/specs/native-genbook-import.md](#native-genbook-import)

<a id="remote-readonly-discovery"></a>

## remote-readonly-discovery.md

ต้นฉบับ: `docs/specs/remote-readonly-discovery.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="remote-readonly-discovery--t02t12t13--ตรวจฐานเดิมแบบอ่านอย่างเดียว"></a>
### T02/T12/T13 — ตรวจฐานเดิมแบบอ่านอย่างเดียว

วันที่: 16 พฤศจิกายน 2026 (Asia/Bangkok)

<a id="remote-readonly-discovery--ขอบเขตที่ได้รับอนุญาต"></a>
#### ขอบเขตที่ได้รับอนุญาต

ผู้ใช้ระบุฐานบัญชี `CENTRAL` และฐานหนังสือ `GenBookno_DB` พร้อมอนุญาตให้อ่านฐานเดิมเท่านั้น และให้นำข้อมูล/ผู้ใช้มาระบบใหม่ การเขียนปลายทางต้องแยกจากฐานเดิม ไม่รวมการเปิดใช้งานจริงหรือเปลี่ยนข้อมูลต้นทาง ห้ามเก็บ credential ที่ได้รับลงเอกสารนี้ source code หรือผลทดสอบ

<a id="remote-readonly-discovery--สิ่งที่ตรวจได้"></a>
#### สิ่งที่ตรวจได้

- DNS และ TCP/3306 ของปลายทางที่ระบุเข้าถึงได้
- การเชื่อม MySQL โดยบังคับ TLS ทั้งสองเครื่องหยุดด้วย `HANDSHAKE_NO_SSL_SUPPORT` ก่อนอ่าน schema หรือข้อมูล
- ระบบตรวจอนุมัติอัตโนมัติปฏิเสธการเชื่อมแบบไม่เข้ารหัส เนื่องจากสิทธิ์อ่านที่ได้รับยังไม่รับรองความเสี่ยงการส่ง credential/ข้อมูลโดยไม่มี TLS จึงยังไม่ได้ลองต่อแบบนั้น ต้องมีช่องทางเข้ารหัสหรือคำอนุญาตเพิ่มเติมก่อนดำเนินส่วนที่ติดเงื่อนไข
- ยังไม่มีผล query ข้อมูลจริง ไม่มีการ login ด้วยบัญชีบุคลากร ไม่มีการนำเข้าหรือเขียนฐานเดิม/ฐานใหม่ในรอบนี้

<a id="remote-readonly-discovery--ผลตรวจ-static-source-เดิม"></a>
#### ผลตรวจ static source เดิม

เส้นทาง `application/controllers/user.php` ตรวจ `STAFF_INFO.LOGIN`/`PASSWORD` แบบ parameter binding และ `ACTIVE=1` ไม่พบการ hash รหัสผ่านใน controller นี้ จากนั้น lookup `STAFF_ID` โดยต้องมี `START_DATE` และ reference `PREFIX` รหัสผู้ใช้ที่เก็บใน session คือ `STAFF_ID` และหน่วยงานคือ `DEPT_ID` รายละเอียดนี้เป็นผลจาก source ในเครื่อง ยังไม่ใช่หลักฐาน schema/ข้อมูลของ server ปัจจุบัน

`userlevel` เก็บระดับผู้ใช้, `userbook` เก็บผู้จัดการชุดเลข, `bookdept_user` เก็บสิทธิ์ใช้ชุดเลข ต้องไม่ตีความทั้งสามเป็นสิทธิ์เดียวกัน และต้องไม่ยกระดับสิทธิ์อ่านหนังสือลับหรือแก้แทนจาก numeric role เดิมโดยอัตโนมัติ

การ import ผู้ใช้จะเก็บรหัส/profile ที่จำเป็นและความเชื่อมโยงต้นทาง ไม่คัดลอก `PASSWORD` เข้าฐานใหม่ ต้องตรวจรหัสซ้ำ ผู้พ้นสภาพ เจ้าของประวัติที่ไม่มีบัญชี และหน่วยงาน ณ วันออกแยกจากหน่วยงานปัจจุบัน ห้ามจับคู่ด้วยชื่อหรือ email แทนรหัสที่ยังไม่พิสูจน์

<a id="remote-readonly-discovery--งานที่ต้องทำหลังเชื่อมได้"></a>
#### งานที่ต้องทำหลังเชื่อมได้

1. อ่าน schema/charset/collation/engine และคีย์ของตารางที่จำเป็นใน read-only transaction ไม่ใช้ DDL/DML หรือ table locks ที่ต้นทาง
2. อ่าน snapshot หนังสือและตารางสิทธิ์ พร้อม profile เฉพาะบุคลากรที่เกี่ยวข้อง โดยไม่ SELECT ค่า `PASSWORD`; ตรวจว่าตาราง transactional หรือไม่ก่อนอ้าง consistent snapshot
3. ตรวจ exact-ID mapping, orphan, duplicate, สถานะ, เรื่องว่าง และยอดรายชุด/ปี; เก็บต้นฉบับและกันเลขตาม ADR 0001
4. เตรียมฐานใหม่แบบคงข้อมูลข้าม restart แยกจาก `dev:local` ที่ล้างข้อมูลทุกครั้ง ปิด issuance gate ระหว่างนำเข้าและตรวจ replay/rollback/สิทธิ์อ่าน
5. เชื่อมการตรวจบัญชีจริงกับ session ที่เพิกถอนได้ ทดสอบบัญชีที่ได้รับอนุญาตและ failure cases ก่อนตรวจรับ T13; รหัสบริการ DB ไม่ใช่บัญชีบุคลากรที่ใช้พิสูจน์ login สำเร็จ

เกณฑ์ยังคง T02 4/5, T12 3/6, T13 0/6 ไม่ถือว่าการให้ข้อมูลเชื่อมต่อหรือการเข้าถึง TCP เป็นการตรวจรับงาน

<a id="remote-readonly-discovery--เครื่องมือและผลตรวจในเครื่อง"></a>
#### เครื่องมือและผลตรวจในเครื่อง

เพิ่ม `tools/migration/remote-source.mjs` เป็นตัวเชื่อมอ่านอย่างเดียวที่จำกัดปลายทางตามที่ได้รับอนุญาต ใช้ TLS พร้อมตรวจ certificate/hostname เป็นค่าเริ่มต้น ไม่มี fallback อัตโนมัติ และเปิด `START TRANSACTION READ ONLY` ก่อน query เครื่องมือให้เรียกได้เฉพาะ SELECT/SHOW ในรูปแบบที่จำกัด ปฏิเสธ DML/DDL, หลาย statement, comments, row locks, การเขียน/อ่านไฟล์ และ function ที่ไม่ได้อนุญาต พร้อม rollback/ปิด connection เมื่อจบและปิดบังรายละเอียด error

คำสั่งที่มีค่าพารามิเตอร์ต้องใช้ `execute()` เพื่อ bind ที่ server; `query()` รับเฉพาะ SQL คงที่โดยไม่มีค่าพารามิเตอร์ เพื่อไม่พึ่งการ escape ข้อความกับ `sql_mode` ของฐานเดิมที่ยังไม่ทราบ

ตัวเลือกไม่ใช้ TLS ต้องเลือกโดยชัดแจ้ง ตรวจว่า DNS ทุก address เป็น RFC1918 และตรึง address ที่ตรวจแล้ว การมีตัวเลือกนี้ไม่ใช่คำอนุญาตให้เชื่อมจริง รอบนี้ไม่ได้เรียกใช้หลังระบบตรวจอนุมัติปฏิเสธ

ผลตรวจ 16 พฤศจิกายน 2026: `node --test tools/migration/remote-source.test.mjs` ผ่าน **6/6** ด้วย connection/DNS จำลองทั้งหมด รวมการปฏิเสธ SQL ที่มีผลข้างเคียง การไม่ retry แบบไม่เข้ารหัส การปิด connection และ error redaction; `npm run lint` และ `npm run typecheck` ผ่าน ผลเหล่านี้ตรวจเครื่องมือในเครื่อง ไม่ใช่ผล query schema, import หรือ login จริง


<a id="live-legacy-import"></a>

## live-legacy-import.md

ต้นฉบับ: `docs/specs/live-legacy-import.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="live-legacy-import--นำเข้าฐานหนังสือและไฟล์จากระบบเดิม"></a>
### นำเข้าฐานหนังสือและไฟล์จากระบบเดิม

สถานะปัจจุบัน 19 พฤศจิกายน 2026: ฐาน local ถาวรย้ายไป **127.0.0.1:3306** แล้ว ดู [การตั้งค่าปัจจุบันและ rollback](runtime-history.md#local-mysql-port3306) พอร์ต 3338 ในบันทึกผลเดิมเป็นข้อมูลประวัติ ไม่ใช่ค่าปัจจุบัน

วันที่ตรวจ: 18 พฤศจิกายน 2026 (Asia/Bangkok)

ผู้ใช้สั่งให้นำข้อมูลระบบเดิมพร้อมไฟล์ดาวน์โหลดเข้าระบบใหม่ ขอบเขตดำเนินการปัจจุบันคือสำรองและนำเข้าในพื้นที่ local แยก ไม่เขียนฐานต้นทาง ไม่เปลี่ยนเลขเดิม ไม่เปิด production หรือรับรอง mapping ที่ยังไม่ได้ตรวจ

<a id="live-legacy-import--ต้นทางฐานข้อมูล"></a>
#### ต้นทางฐานข้อมูล

ผู้ใช้ระบุฐาน `Genbook_DB` บน `infor.eng.psu.ac.th` แต่เครื่องมือ/สำรองก่อนหน้านี้อ้าง `GenBookno_DB` ต้องตรวจชื่อจริงจาก metadata ผ่านช่องทางที่ได้รับอนุญาตก่อนเลือก schema ห้ามเปลี่ยนไปใช้ชื่ออื่นเงียบ ๆ Credential อยู่เฉพาะไฟล์ local ที่ Git ignore และไม่ปรากฏในรายงาน

การตรวจ TLS ตอบ `HANDSHAKE_NO_SSL_SUPPORT` ช่วงแรกผู้ใช้เลือก VPN/SSH ต่อมาผู้ใช้ยืนยันว่าไม่ต้องใช้ VPN จึงอนุญาตโหมดอ่านโดยตรงในเครือข่ายภายในอย่างชัดเจน เครื่องมือตรวจ DNS ว่าเป็น private IP และ pin ปลายทางก่อนใช้ `--private-network-no-tls` ไม่มี automatic downgrade การลองบัญชีต้นทางยังถูกปฏิเสธด้วย `ER_ACCESS_DENIED_ERROR` (1045) และยังไม่มี snapshot สดจากรอบนี้

`tools/migration/source-snapshot.mjs` เตรียมส่งออก BASE TABLES ทุกตาราง โดยใช้ session/transaction อ่านอย่างเดียว เก็บ schema metadata จำนวนแถว และ SHA-256 พร้อม gzip ที่นำเข้า core 6 ตารางด้วย parser เดิมได้ ไม่ execute SQL ใน dump การส่งออกที่มีตาราง non-transactional ต้องระบุข้อจำกัดความสอดคล้องขณะต้นทางยังมีการแก้ไข

<a id="live-legacy-import--พบไฟล์เก่าที่ใด"></a>
#### พบไฟล์เก่าที่ใด

- URL เว็บ: `https://infor.eng.psu.ac.th/generate_bookno/book`
- รูปแบบไฟล์: `https://infor.eng.psu.ac.th/generate_bookno/book/uploads/<gen_book_year>/<document_file><document_extension>`
- พาธ physical ที่พบใน log ปี 2020: `/opt/www/generate_bookno/book/uploads/<ปี>/` ยังไม่ใช่ผลตรวจ filesystem ของ server ปัจจุบัน
- สำเนา `C:/laragon/www/book-number` ในเครื่องไม่มีโฟลเดอร์ uploads

หลักฐาน source: `application/controllers/genbook.php:1035` กำหนด upload_path, `:1057` อ้าง realpath, `application/models/genbook/genbook_model.php:573` เก็บชื่อไฟล์และนามสกุลผูก source ID และ `application/views/genbook/viewall_list.php:52` สร้างลิงก์ตรง ข้อมูล physical path อยู่ `application/logs/log-2020-09-03.php:181`

HTTPS ของเว็บเดิมใช้ค่า default แล้วพบ `ERR_SSL_DH_KEY_TOO_SMALL` การตัด cipher DHE ออกจากรายการ (`DEFAULT:!DHE`) เชื่อมสำเร็จด้วย TLS 1.2 / `TLS_RSA_WITH_AES_256_GCM_SHA384` และยังตรวจใบรับรองตามปกติ ไม่ใช้ `rejectUnauthorized=false`

<a id="live-legacy-import--หลักฐานและขนาดเบื้องต้น"></a>
#### หลักฐานและขนาดเบื้องต้น

ตัวเลขนี้อ้าง snapshot เดิม SHA-256 `78629b14b7fcc8309aea012ae145fbae6dfde3a4d48a1b07fad9e0fb97411c82` ไม่ใช่ยอดฐานสด:

- หนังสือ 171,506 แถว จาก core 6 ตารางรวม 383,338 แถว
- มีค่า document_file 168,280 รายการ; รูปแบบอ้างอิง PDF ที่ตรวจเบื้องต้นได้ 168,278 รายการ
- HEAD ตัวอย่างกระจาย 40 ไฟล์: พบ PDF 39 รายการ, 404 จำนวน 1 รายการ
- ขนาดเฉลี่ยตัวอย่างประมาณ 144,707 ไบต์ ประเมินคร่าว ๆ 22.68 GiB ไม่ใช่ขนาดที่ยืนยันครบทุกไฟล์
- พื้นที่ C ว่างขณะตรวจประมาณ 22.72 GiB จึงต้องกำหนดพื้นที่เก็บที่มีระยะเผื่อสำหรับไฟล์ ฐานข้อมูล และ temp ก่อนดาวน์โหลดทั้งชุด

ไฟล์หายจะคงสถานะและ source ID ใน manifest ไม่สร้างไฟล์เปล่ามาแทน และไม่ถือว่า PDF พร้อมเพียงเพราะต้นทางมีชื่อไฟล์ หนังสือลับเก็บใน archive ส่วนตัวเช่นเดียวกับไฟล์อื่น ไม่เผยแพร่เป็น static download

ทดลอง GET แบบจำกัด 100 ไฟล์จาก snapshot เดิมแล้ว: เก็บสำเร็จ 93 รายการ อีก 7 รายการไม่ผ่านและมีเหตุผลแยกใน journal จำนวนเอกสารที่ยังไม่ดำเนินการ 168,178 รายการ อ้างอิงที่ไม่มีชื่อไฟล์ 3,226 รายการ และอ้างอิงที่รูปแบบไม่ถูกต้อง 2 รายการ เก็บ inventory/journal/summary และ blobs แบบ SHA-256 ใต้ `.local/legacy-import/attachments-78629b14/` ผลนี้เป็นเพียงตัวอย่าง archive จาก snapshot เดิม ไม่ใช่การนำเข้าฐานสดหรือไฟล์ทั้งชุด และยังไม่เปิดดาวน์โหลดในแอป

<a id="live-legacy-import--การเก็บตัวไฟล์ในฐานข้อมูล"></a>
#### การเก็บตัวไฟล์ในฐานข้อมูล

ผู้ใช้เลือกให้เก็บตัวไฟล์ใน `LONGBLOB` พร้อม SHA-256 เมื่อ 18 พฤศจิกายน 2026 ไม่ใช้ค่า hash แทนตัวไฟล์ เพราะ hash แปลงกลับเป็น PDF ไม่ได้

- `legacy_attachment_blobs.content` เก็บ bytes ของ PDF ใน LONGBLOB พร้อม `sha256` แบบ BINARY(32), `byte_size` และ `media_type` เนื้อหา hash เดียวกันเก็บครั้งเดียวและต้องตรวจ bytes/hash ก่อนเขียนและหลังอ่านกลับ
- `legacy_attachment_links` เชื่อม snapshot/source table/source ID กับ blob ผ่าน foreign key ไปยัง raw source ที่เก็บไว้เดิม พร้อม inventory hash, original source path และสถานะ downloaded/failed/pending/missing_reference/invalid_reference
- รายการที่หาไฟล์ไม่พบคงสถานะ/เหตุผล ไม่มี BLOB เปล่าหรือปลอมสถานะว่าดาวน์โหลดได้ ทุกการเขียนเป็น additive ในฐาน local แยก ไม่มีการเขียนฐานเก่าหรือเพิ่มสิทธิ์ออกเลข
- การเก็บ LONGBLOB ไม่ใช่การบีบอัดไฟล์ และยังต้องเผื่อพื้นที่ InnoDB/transaction/backup ฐานข้อมูลทั้งชุดจึงต้องมีพื้นที่มากกว่าขนาด PDF รวม การทดลอง local ใช้เพียงตัวอย่างที่ดาวน์โหลดแล้วก่อนยืนยันพื้นที่ปลายทางเต็มชุด

DDL สำหรับฐานนำเข้า local อยู่ `tools/migration/attachment-blobs.sql` การมี BLOB ใน archive ไม่ได้เปิดให้ browser ดาวน์โหลดเอง ต้องเชื่อม normalized history และตรวจสิทธิ์เจ้าของ/หน่วยงาน/หนังสือลับใน API ก่อน

<a id="live-legacy-import--ฐาน-local-ถาวร"></a>
#### ฐาน local ถาวร

(บันทึกเดิม — ปัจจุบันแอปใช้ `genbook_db` บน 3306 เพียงฐานเดียว และยกเลิก `t05_synthetic` แล้ว) ตรวจแล้วแอปเดิมใช้ `t05_synthetic` บน 3315 ไม่ใช่ genbook_db พอร์ต 3306 เป็น MySQL 5.6.51 ที่ไม่รองรับ JSON schema รุ่นปัจจุบัน การสร้างเริ่มต้นไว้ 6 ตารางยังไม่มีข้อมูล และไม่ถูกนำมาใช้โดยแอป/ไม่ถูกลบทิ้งอัตโนมัติ

ใช้ MySQL 8.0.30 ที่ติดตั้งอยู่แล้วใน runtime แยก `127.0.0.1:3338/genbook_db` โดยไม่อัปเกรด/แทนบริการที่ 3306 ข้อมูลอยู่ `.local/t12-persistent/genbook-db/data/` และ receipt ฝั่งแอปอยู่ `.local/genbook-local8.json` (มี credential local ต้องไม่เข้า Git)

`tools/migration/managed-local.mjs` ตรวจ runtime UUID/พอร์ต/ชื่อฐานและ gate ก่อนผูก connection เป็นปลายทางที่อนุมัติใน `local-target.mjs` ฐานชื่อเหมือนกันหรือ marker ไม่ตรงไม่ทำให้ผ่านการตรวจ ฐานซ้อม `genbook_test` (เดิมชื่อ `t05_synthetic`) ยังคงข้อจำกัดเดิม ไม่ปลดล็อกฐานอื่นที่ 3306

`import-local-files.mjs <snapshot.sql.gz> <private-archive>` ทำ preservation dry-run/commit/replay และนำไฟล์ที่ตรวจ bytes/hash แล้วเข้า LONGBLOB ด้วย association ครบ source IDs จากนั้น shutdown/reopen และตรวจ SHA จาก bytes ใน DB อีกครั้ง ไม่มีการเปิด issuance gate หรือเพิ่ม grants จากการนำเข้า

ผลตรวจจริงของ snapshot เดิม: raw 383,338 แถว/6 ตาราง, กันเลข 171,506 รายการ, dispositions 47 รายการ, source links 171,506 รายการ ไฟล์ตัวอย่าง 93 association เก็บเป็น BLOB เนื้อหาไม่ซ้ำ 91 แถว รวม 7,818,787 ไบต์ ตรวจ SHA ใน DB และ restart ผ่าน สถานะอื่นคือ failed 7 (HTTP 404), pending 168,178, ไม่มีชื่อไฟล์ 3,226 และ reference ไม่ถูกต้อง 2 รายการ ยังไม่มี app-readable history, legacy download API, grants หรือ counters ที่เปิดใช้

แอปตั้ง `ISSUANCE_DATABASE_URL` ใน `.env.local` ให้ตรงกับ receipt ของ `127.0.0.1:3338/genbook_db` แล้ว `npm.cmd run dev:ronaldo` เปิด runtime ถาวรให้อัตโนมัติและปิดเมื่อหยุดแอป ไม่สร้างฐานทดสอบใหม่ทับ หากต้องนำเข้าเพิ่มให้หยุดแอปก่อนใช้ `migration:local:files` เพราะ runtime มี lock กันเปิดซ้อน แล้วเปิดแอปใหม่หลังตรวจเสร็จ user ของแอปไม่มีสิทธิ์อ่าน raw staging หรือ LONGBLOB archive โดยตรง

ตรวจเครื่องมือด้วย `npm.cmd run test:migration:files` และ regression `test:migration`/`test:migration:local` ผลผ่านไม่ได้หมายความว่าฐานสดถูกส่งออกสำเร็จหรือไฟล์ทั้งหมดถูกย้ายแล้ว

<a id="live-legacy-import--ขั้นนำเข้า"></a>
#### ขั้นนำเข้า

1. ตรวจชื่อฐาน/โครงสร้าง/จำนวนแถวจากช่องทาง VPN/SSH ที่ยืนยันแล้ว
2. ส่งออก snapshot ใหม่และตรวจ hash/จำนวนทุกตาราง เก็บ originals แบบไม่เขียนทับ
3. ใช้ `migration:local import` ลง target ชื่อใหม่แยกจาก snapshot ก่อนหน้า พร้อม dry-run, replay, ตรวจทุกฟิลด์และเปิดฐานซ้ำจากดิสก์
4. สร้าง inventory ของไฟล์ผูก source SHA/ID ดาวน์โหลดแบบ resume เก็บ bytes/SHA และรายงาน downloaded/missing/failed/blocked ให้ครบ
5. ทำ mapping เจ้าของ/หน่วยงาน/ชุดเลข ตรวจสิทธิ์ และเชื่อมไฟล์กับ normalized history ก่อนเปิดอ่านผ่านเว็บ ระบบออกเลขยังถูกปิดไว้จนตรวจรับครบ

คำสั่งเมื่อมีช่องทางและพื้นที่ปลายทางพร้อม (ไม่ใส่ password ใน command line):

```powershell
# ตรวจชื่อฐานผ่าน SSH forward ที่เปิดไว้แล้ว; เปลี่ยน port ให้ตรงของจริง
node tools/migration/export-live.mjs --env-file .local/legacy-import/source.env --inspect --tunnel 127.0.0.1 --port 13306
# เมื่อยืนยันว่า VPN เปิดอยู่และคุ้มครองเส้นทางไปต้นทาง จึงใช้ --vpn แทน --tunnel/--port
node tools/migration/export-live.mjs --env-file .local/legacy-import/source.env --output .local/legacy-import/source-20261118.sql.gz --tunnel 127.0.0.1 --port 13306
npm.cmd run migration:local -- import .local/legacy-import/source-20261118.sql.gz genbook-20261118
node tools/migration/attachments.mjs download .local/legacy-import/source-20261118.sql.gz <absolute-private-directory>
```

ไฟล์ `.env` ระบุชื่อฐานตามที่ผู้ใช้ให้มา หากตรวจ metadata แล้วพบชื่ออื่นต้องเลือก `--schema` อย่างชัดเจน ไม่ fallback การรันซ้ำไม่เขียนทับ snapshot เดิม; downloader ใช้ manifest/journal และตรวจ bytes/SHA ก่อนข้ามไฟล์ที่เคยสำเร็จ มี storage floor 2 GiB บวกเผื่อไฟล์ที่กำลังโหลดพร้อมกันก่อนหยุดรอพื้นที่เพิ่ม

ฐาน preservation เดิมเก็บ raw และกันเลขได้แล้ว แต่ไม่ได้เปิดประวัติหรือไฟล์ในแอป การนำเข้า snapshot ใหม่หรือได้ archive ของไฟล์ไม่ใช่หลักฐานว่า normalized history, grants, counters หรือ legacy download API พร้อมใช้งาน ต้องรายงานแยกตามผลจริง


<a id="native-genbook-import"></a>

## native-genbook-import.md

ต้นฉบับ: `docs/specs/native-genbook-import.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="native-genbook-import--import-sql-เดิมเข้า-genbookno_db"></a>
### Import SQL เดิมเข้า Genbookno_db

สถานะปัจจุบัน 19 พฤศจิกายน 2026: ย้าย MySQL ตัวเดิมไป **127.0.0.1:3306** แล้ว ดู [ค่าที่ใช้งานและ rollback](runtime-history.md#local-mysql-port3306) พอร์ต 3338 ในผลตรวจด้านล่างเป็นข้อมูลประวัติรอบนำเข้าเดิม

วันที่: 18 พฤศจิกายน 2026 (Asia/Bangkok)

ผู้ใช้ส่งไฟล์ `C:/Users/dench/Desktop/GenBookno_DB.sql.gz` และสั่งให้นำเข้าในเครื่องนี้ที่ `Genbookno_db` รอบนี้ใช้ไฟล์ที่ส่งมา ไม่ต้องเชื่อมบัญชี userGen บน server เดิม และไม่แตะข้อมูลต้นทางหรือฐาน `genbook_db` ที่เก็บ preservation ก่อนหน้า

<a id="native-genbook-import--ผลนำเข้า"></a>
#### ผลนำเข้า

- ปลายทาง `127.0.0.1:3338/Genbookno_db` บน MySQL 8.0.30; Windows แสดง schema เป็น `genbookno_db`
- 22 ตาราง รวม 429,780 แถว ตามโครงสร้างเดิม ไม่แปลงเป็นตาราง issuance/staging
- ตาราง `genbook` 172,131 แถว, `genbook_inform` 174,017 แถว, `genbook_dept` 38,340 แถว
- SHA-256 ของไฟล์ gzip: `d5f97eb2131c0ba0d7eaee8659f9c9e02f87bf092092385c6dbd4b5181e2d6bb`
- ตรวจจำนวนและค่าทุกฟิลด์แบบ multiset จึงรักษารายการซ้ำและค่าตัวเลขเดิม ไม่เปลี่ยนเลขหนังสือ
- shutdown/reopen MySQL แล้วตรวจซ้ำครบทุกตารางผ่าน การรันซ้ำเป็น verification ไม่เขียนทับฐาน

ต้นฉบับกู้คืนและรายงานจำนวนรายตารางอยู่ `.local/legacy-import/native-d5f97eb2131c/source.sql.gz` และ `import.json` ไม่อยู่ใน Git และไม่เผยแพร่ข้อมูลในแถวหรือ credential ผ่าน log

`tools/migration/import-native.mjs` ตรวจพอร์ต รุ่น server, data directory และ UUID ของ runtime ให้ตรง receipt ก่อนสร้าง/ตรวจฐาน ปฏิเสธฐานที่มีอยู่หากไม่มีรายงาน complete ของ source SHA เดียวกัน ไม่ DROP/เขียนทับฐานเดิมเมื่อพบปัญหา

SQL input ตรวจโครงสร้างก่อนทำงาน อนุญาตเฉพาะ session settings ที่กำหนด, CREATE TABLE ของ target แบบไม่ข้ามฐาน และ INSERT ของ literal ที่ parse ได้ ไม่ execute คำสั่ง/คำแนะนำใน comments, ไม่รับ USE/GRANT/คำสั่งระบบหรือ qualified foreign key ข้ามฐาน หากนำเข้าไม่จบจะเก็บฐาน/ต้นฉบับไว้เพื่อตรวจ ไม่ลบข้อมูลอัตโนมัติ

```powershell
npm.cmd run test:migration:native
npm.cmd run migration:native -- C:/Users/dench/Desktop/GenBookno_DB.sql.gz
```

ฐานที่ 3306 เป็น MySQL 5.6 เดิมและไม่ได้ใช้สำหรับการนำเข้านี้ MySQL 8 ที่ 3338 ใช้ runtime ถาวรของโปรเจกต์ (`npm.cmd run dev:ronaldo` เปิด runtime ให้) ถ้าปิด runtime ไว้ต้องเปิดก่อนตรวจฐาน

<a id="native-genbook-import--การเชื่อม-ronaldo-service-ประวัติ--ยกเลิกแล้ว"></a>
#### การเชื่อม ronaldo-service (ประวัติ — ยกเลิกแล้ว)

> 24 พฤศจิกายน 2026: ยกเลิกฐาน `genbookno_db` และลบโมดูล `src/modules/genbookno/` ออกจาก ronaldo-service แล้ว ข้อมูลหนังสือทั้งหมดอยู่ใน `genbook_db` (127.0.0.1:3306) ที่ Next.js อ่าน/เขียนเอง ronaldo-service ใช้เฉพาะ Core identity ตรวจ `CENTRAL.STAFF_INFO` เนื้อหาด้านล่างเป็นบันทึกเดิม

โมดูล `src/modules/genbookno/` ใช้ `GENBOOKNO_DATABASE_URL` ชี้ local clone ด้วยบัญชี SELECT-only แยกจาก root ข้อมูลเชื่อมต่อจริงอยู่ใน `.env` ที่ Git ignore ไม่อยู่ในเอกสารนี้

Standalone `node dist/modules/genbookno/server.js` เปิด Core identity + Core health + การเชื่อมฐานหนังสือ local โดยไม่เปิด Repair ขณะตรวจ `/api/v1/health` ตอบ 200/db up/central up และ identity status ของบุคลากรเป้าหมายตอบ provider central ผ่าน Authen ยังคงอ่าน CENTRAL บน phoenix ไม่ได้คัดลอก CENTRAL เข้า Genbookno_db

โมดูลนี้เป็น connection/health เท่านั้น ไม่มี endpoint อ่านข้อมูลหนังสือหรือ CRUD ใหม่ และไม่เปลี่ยน SQL ออกเลขของ Next.js ให้ใช้ schema เดิมโดยอัตโนมัติ SQL dump มีข้อมูลอ้างอิงไฟล์ตามต้นทาง ไม่ได้รวม PDF ที่เก็บแยกบน web server

Activation check: service connection confirmed 127.0.0.1:3338/genbookno_db, 22 tables and 172131 genbook rows. Next login page returns 200. Live identity-dependent read requests currently return 503 because phoenix.eng.psu.ac.th resolves to ENOTFOUND on this machine; no fallback identity or bypass was enabled.

