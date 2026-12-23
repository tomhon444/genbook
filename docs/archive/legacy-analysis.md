# Legacy system analysis

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [CONTEXT.md](#context)
- [docs/specs/legacy-numbering-analysis.md](#legacy-numbering-analysis)
- [docs/specs/legacy-identity-permissions-analysis.md](#legacy-identity-permissions-analysis)

<a id="context"></a>

## CONTEXT.md

ต้นฉบับ: `CONTEXT.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="context--ภาพรวมและขอบเขตของระบบออกเลขหนังสือราชการ"></a>
### ภาพรวมและขอบเขตของระบบออกเลขหนังสือราชการ
**คณะวิศวกรรมศาสตร์ มหาวิทยาลัยสงขลานครินทร์**
*จัดทำโดย: นักวิเคราะห์ระบบ (ประสบการณ์ 20 ปี)*

---

<a id="context--1-บทนำ-introduction"></a>
#### 1. บทนำ (Introduction)
เอกสารฉบับนี้จัดทำขึ้นเพื่อวิเคราะห์และสรุปภาพรวม ขอบเขตการทำงาน ตลอดจนฟังก์ชันการใช้งานของ **"ระบบออกเลขหนังสือราชการ (สำหรับผู้ใช้งานทั่วไป)"** ของคณะวิศวกรรมศาสตร์ มหาวิทยาลัยสงขลานครินทร์ จากการศึกษาคู่มือระบบเดิม เพื่อใช้เป็นฐานข้อมูลในการพัฒนา ปรับปรุง หรือออกแบบระบบใหม่ให้ตอบโจทย์การใช้งานของบุคลากรมากยิ่งขึ้น

---

<a id="context--2-วัตถุประสงค์ของระบบ-system-objectives"></a>
#### 2. วัตถุประสงค์ของระบบ (System Objectives)
* เพื่ออำนวยความสะดวกให้บุคลากรภายในคณะฯ สามารถขอรับเลขที่หนังสือราชการ (เช่น ศธ 0521.1.10 หรือ มอ) ได้อย่างเป็นระบบ
* จัดเก็บฐานข้อมูลรายละเอียดหนังสือราชการให้เป็นระเบียบ ค้นหาง่าย และตรวจสอบย้อนหลังได้
* ควบคุมการออกเลขหนังสือให้เป็นไปตามระเบียบและช่วงเวลาทำการของทางราชการ

---

<a id="context--3-ผู้ใช้งานระบบ-target-users"></a>
#### 3. ผู้ใช้งานระบบ (Target Users)
* **ผู้ใช้งานทั่วไป / บุคลากรภายในคณะวิศวกรรมศาสตร์:** ผู้มีสิทธิ์เข้าใช้งานระบบด้วย **Intranet Account ของคณะวิศวกรรมศาสตร์** เพื่อขอออกเลขหนังสือ บันทึกข้อมูล แนบไฟล์เอกสาร ค้นหา และแก้ไขข้อมูลของตนเอง

---

<a id="context--4-ขอบเขตการทำงานของระบบเดิม-as-is-system-scope--workflow"></a>
#### 4. ขอบเขตการทำงานของระบบเดิม (As-Is System Scope & Workflow)

ระบบเดิมถูกออกแบบมาให้รองรับกระบวนการออกเลขหนังสือและการจัดการเอกสารเบื้องต้น โดยมีรายละเอียดฟังก์ชันหลักดังนี้:

<a id="context--41-การเข้าสู่ระบบ-authentication"></a>
##### 4.1 การเข้าสู่ระบบ (Authentication)
* เข้าใช้งานผ่านเว็บแอปพลิเคชัน (ระบบเดิม: `https://infor.eng.psu.ac.th/generate_bookno/book`)
* ยืนยันตัวตนด้วย **Intranet Account** (username และ password ของคณะวิศวกรรมศาสตร์)
* หน้าจอหลัก (Dashboard) จะแสดงรายการขอออกเลขหนังสือล่าสุด 3 รายการ เพื่อให้ตรวจสอบสถานะเบื้องต้นD
<a id="context--42-กฎระเบียบและข้อจำกัดในการออกเลข-business-rules--constraints"></a>
##### 4.2 กฎระเบียบและข้อจำกัดในการออกเลข (Business Rules & Constraints)
* **ช่วงเวลาทำการ:** อนุญาตให้ขอออกเลขได้เฉพาะเวลา **07.00 – 22.30 น.** เท่านั้น
* **วันทำการ:** ไม่อนุญาตให้ออกเลขในวันหยุดเสาร์-อาทิตย์, วันหยุดนักขัตฤกษ์ และวันหยุดราชการพิเศษตามประกาศของมหาวิทยาลัย
* **ไฟล์แนบ:** เมื่อได้เลขหนังสือแล้ว ผู้ใช้ **จำเป็นต้องอัพโหลดไฟล์เอกสารนามสกุล `.pdf` (ขนาดไม่เกิน 2 MB)** เข้าระบบ มิฉะนั้นจะถือว่าเอกสารไม่สมบูรณ์และระบบจะแจ้งเตือน (แสดงสัญลักษณ์ไฟล์แนบสีแดง)

---

<a id="context--5-ฟังก์ชันหลักของระบบ-core-functional-modules"></a>
#### 5. ฟังก์ชันหลักของระบบ (Core Functional Modules)

<a id="context--51-การออกเลขหนังสือปกติ-normal-book-numbering"></a>
##### 5.1 การออกเลขหนังสือปกติ (Normal Book Numbering)
ใช้สำหรับออกเลขหนังสือราชการในวันปัจจุบัน โดยผู้ใช้งานต้องกรอกข้อมูลดังนี้:
* **ประเภทหนังสือ:** เลือกหมวดหมู่เลขหนังสือ (เช่น ศธ, มอ) และระบุรายละเอียด
* **การเผยแพร่เอกสาร:**
  * *ไม่เผยแพร่ (ค่าตั้งต้น):* บุคลากรนอกหน่วยงานจะไม่สามารถมองเห็นข้อมูลนี้จากการค้นหา
  * *เผยแพร่:* บุคลากรภายในคณะวิศวกรรมศาสตร์สามารถค้นหาและมองเห็นข้อมูลได้
* **สถานะความลับ:**
  * *ไม่ลับ (ค่าตั้งต้น)*
  * *ลับ:* เฉพาะเจ้าของ (ผู้ขอเลข) เท่านั้นที่มองเห็นรายละเอียด และได้รับการยกเว้นไม่ต้องอัพโหลดไฟล์ `.pdf`
* **วันที่:** แสดงผลเป็นวันที่ปัจจุบันอัตโนมัติ
* **ข้อมูลเนื้อหา:** ระบุเรื่อง, เรียน (สามารถเพิ่มผู้รับได้มากกว่า 1 คนโดยใช้ปุ่ม "เพิ่มแถว"), หน่วยงานรับเรื่อง (แบ่งเป็น *ภายในคณะ* เลือกได้มากกว่า 1 หน่วยงาน หรือ *ภายนอกคณะ* กรอกข้อความอิสระ), ผู้ลงนาม, และผู้ขอเลข

<a id="context--52-การออกเลขหนังสือย้อนหลัง-backdated-book-numbering"></a>
##### 5.2 การออกเลขหนังสือย้อนหลัง (Backdated Book Numbering)
ใช้สำหรับออกเลขหนังสือในวันที่ย้อนหลังก่อนวันปัจจุบัน:
* ผู้ใช้เลือกประเภทหนังสือและวันที่ต้องการออกเลขย้อนหลัง ระบบจะค้นหาเลขที่ว่างหรือรองรับการแทรกเลข
* คลิกปุ่ม **"แทรกเลข"** เพื่อกรอกรายละเอียดหนังสือตามแบบฟอร์ม
* เมื่อบันทึกสำเร็จ เลขหนังสือย้อนหลังจะแสดงผลต่อท้ายด้วยสัญลักษณ์จุดทศนิยมหรือลำดับย่อย (เช่น `/004.1`) พร้อมบังคับให้อัพโหลดไฟล์ `.pdf` เช่นเดียวกัน

<a id="context--53-การค้นหาและจัดการข้อมูล-search--management"></a>
##### 5.3 การค้นหาและจัดการข้อมูล (Search & Management)
ระบบรองรับการสืบค้นข้อมูลหนังสือราชการที่เคยออกไปแล้ว โดยมีเงื่อนไขการค้นหาดังtoนี้:
1. **ปี:** ปีที่ออกเลขหนังสือ
2. **เลขที่หนังสือ:** ระบุประเภทและเลขที่ต้องการ
3. **วันที่ออกเลขหนังสือ:** ระบุเป็นช่วงเวลา (จากวันที่ - ถึงวันที่)
4. **ชื่อเรื่อง**
5. **ชื่อผู้ขอเลข**

* **การแก้ไขและติดตามสถานะ:** หากผู้ใช้งานเป็นเจ้าของเรื่อง สามารถคลิกที่เลขหนังสือเพื่อแก้ไขข้อมูล หรืออัพโหลดไฟล์แนบเพิ่มเติมในกรณีที่ยังไม่ได้แนบเอกสาร (สังเกตจากไอคอนแจ้งเตือนไฟล์แนบ)

---

<a id="context--6-สรุปประเด็นเพื่อการพัฒนาต่อยอด-system-analysis--recommendations"></a>
#### 6. สรุปประเด็นเพื่อการพัฒนาต่อยอด (System Analysis & Recommendations)
จากการวิเคราะห์ระบบเดิม ระบบมีความกระชับและตรงตามบริบทงานสารบรรณภายใน แต่หากต้องการยกระดับเป็นระบบสมัยใหม่ในอนาคต (To-Be System) ควรพิจารณาประเด็นดังนี้:
1. **การตรวจสอบสิทธิ์และการอนุมัติ:** ระบบเดิมเน้นการออกเลขด้วยตนเองโดยตรง หากเป็นกระบวนการออกเลขกลางของงานสารบรรณคณะ อาจต้องเพิ่ม Workflow การตรวจสอบหรืออนุมัติจากเจ้าหน้าที่สารบรรณกลาง
2. **การแจ้งเตือน:** เพิ่มระบบแจ้งเตือน (Notification) เช่น แจ้งเตือนเมื่อยังไม่ได้อัพโหลดไฟล์เอกสาร หรือแจ้งเตือนสถานะเอกสารลับ
3. **Responsive Design:** ปรับปรุงหน้าจอให้รองรับการใช้งานผ่านอุปกรณ์เคลื่อนที่ (Mobile/Tablet) ได้อย่างสมบูรณ์ เนื่องจากระบบเดิมออกแบบมาในยุคเว็บดั้งเดิม


<a id="legacy-numbering-analysis"></a>

## legacy-numbering-analysis.md

ต้นฉบับ: `docs/specs/legacy-numbering-analysis.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="legacy-numbering-analysis--วิเคราะห์กติกาออกเลขจากระบบเดิมสำหรับ-t01"></a>
### วิเคราะห์กติกาออกเลขจากระบบเดิมสำหรับ T01

วันที่ตรวจ: 11 พฤศจิกายน 2026 (Asia/Bangkok) · [T01](../tickets/Done-01-numbering-rules.md)

สถานะ: หลักฐานจากระบบเดิม ยังไม่ใช่คำยืนยันให้ใช้กติกาทั้งหมดในระบบใหม่

อัปเดต 12 พฤศจิกายน 2026: ผู้ใช้ยืนยันกติกาที่เลือกใช้ในระบบใหม่แล้ว ดู [ข้อสรุป T01](../tickets/Done-01-numbering-rules.md) รายงานนี้คงข้อค้นพบและคำถาม ณ วันวิเคราะห์ไว้เป็นประวัติ โดยไม่ถือว่าทุกพฤติกรรมหรือช่องโหว่เดิมได้รับอนุมัติให้ใช้ต่อ

<a id="legacy-numbering-analysis--แหล่งข้อมูลและขอบเขต"></a>
#### แหล่งข้อมูลและขอบเขต

- ตรวจ source แบบอ่านอย่างเดียวที่ `C:/laragon/www/book-number` (CodeIgniter/PHP) และไฟล์ `C:/Users/dench/Desktop/GenBookno_DB.sql.gz` ที่ผู้ใช้ระบุ ไม่รัน PHP ไม่เชื่อมฐานข้อมูล ไม่ import SQL และไม่แก้ระบบเดิม
- Git HEAD ระบบเดิม: `51458d1f8470c53aed8e687a83027478c36789ee` วันที่ commit 2026-11-08; working tree มีการแก้ config, login/authentication, template และ framework สำหรับ local runtime จึงไม่ถือว่าทุกไฟล์ตรงกับ production แต่ controller `genbook.php` และ model จัดสรรเลขไม่ปรากฏในรายการแก้ไข
- SQL gzip ขนาด 18,267,615 bytes; SHA-256 `78629B14B7FCC8309AEA012AE145FBAE6DFDE3A4D48A1B07FAD9E0FB97411C82` ใช้ระบุ snapshot ไม่ถือว่าเป็นยอดล่าสุดของระบบจริง
- ไม่คัดลอก dump, INSERT ของหนังสือ, ชื่อบุคลากร หรือ secrets ลง repository รายงานใช้โครงสร้าง ชื่อข้อมูลอ้างอิง และข้อมูลสรุปเท่านั้น
- หลักฐานโค้ดด้านล่างอ้างอิงบรรทัดในไฟล์ local ที่ตรวจ เอกสาร `LEGACY-RUNTIME.md` เป็นข้อมูลประกอบ ไม่ใช่คำสั่งให้เปลี่ยน runtime หรือย้ายข้อมูล

<a id="legacy-numbering-analysis--กติกาที่อ่านได้จากโค้ด"></a>
#### กติกาที่อ่านได้จากโค้ด

| เรื่อง | พฤติกรรมที่พบ | หลักฐานในระบบเดิม |
|---|---|---|
| ขอบเขตชุดเลข | ค้นเลขสูงสุดภายใต้ `gen_book_year` + `bookdept`; `user_dept` ไม่ใช่มิติของ query จัดสรร ผู้ใช้ต่างหน่วยงานที่ใช้ `bookdept` เดียวกันจึงอยู่ในลำดับเดียวกัน | [genbook_model.php](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:355) |
| ลำดับและการเติมศูนย์ | นำเลขสูงสุดบวกหนึ่งแล้ว `sprintf('%04d', ...)` เป็นความกว้างขั้นต่ำ 4 หลัก; ไม่ใช่ตัดเลขให้เหลือ 4 หลัก และไม่ใช่หลักฐานรับรองเลขตั้งต้นสำหรับ cutover | [genbook_model.php](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:355) |
| ปี | `book_year = 'b'` เลือกปีงบประมาณ; ทางอื่นใช้ปีปฏิทิน พ.ศ. มีข้อยกเว้น `bookdept = '00006'` ที่อิงปีของวันที่ขอ | [genbook_model.php](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:295), [genbook.php](C:/laragon/www/book-number/application/controllers/genbook.php:914) |
| รอบปีงบประมาณ | คำนวณรอบ 1 ตุลาคม–30 กันยายน; เปลี่ยนปีในคีย์จัดสรร จึงไม่พบความจำเป็นต้องมีงานล้างเลขทุกปีในเส้นทางนี้ | [datelib.php](C:/laragon/www/book-number/application/libraries/datelib.php:314) |
| การขอเลข | เส้นทางบันทึกเรียก model จัดสรรโดยตรง ไม่พบขั้นรออนุมัติในเส้นทางออกเลขปกติที่ตรวจ | [genbook.php](C:/laragon/www/book-number/application/controllers/genbook.php:910) |
| วันเวลา | ตรวจเฉพาะตอนเปิดฟอร์ม: งดเสาร์อาทิตย์และวันหยุด; เปรียบเทียบ `H:i` ช่วง 07:00–22:30 แบบรวมปลาย จึงครอบคลุม 22:30:59 ตามความละเอียดของโค้ด | [genbook.php](C:/laragon/www/book-number/application/controllers/genbook.php:545) |
| ข้อยกเว้นเวลา | `user_dept = '204'` ข้ามการตรวจวันหยุด เสาร์อาทิตย์ และช่วงเวลาในฟอร์ม (comment ระบุงานการเงิน/พัสดุ) | [genbook.php](C:/laragon/www/book-number/application/controllers/genbook.php:551) |
| แหล่งวันหยุด | query `HOLIDAY` ด้วย `H_DATE` จาก connection `central`; ยังไม่ยืนยันแหล่งประกาศ วิธี sync และผู้รับผิดชอบจากหลักฐานนี้ | [holiday_model.php](C:/laragon/www/book-number/application/models/central/holiday_model.php:10) |
| การดูแลประเภท | มี CRUD ประเภทหนังสือ; controller ที่ตรวจมีการตรวจ login แต่ไม่พบ role check ใน constructor จึงใช้เป็นหลักฐานว่ามีผู้ดูแลที่ได้รับอนุญาตตามนโยบายไม่ได้ | [typebook.php](C:/laragon/www/book-number/application/controllers/typebook.php:6) |

`bookdept.book_number` เป็นข้อมูลรหัส/ส่วนแสดงผลของชุดเลข ส่วน `genbook.book_number` เป็นลำดับที่จัดสรร ต้องแยกความหมายขณะออกแบบระบบใหม่ ไม่อาศัยชื่อคอลัมน์อย่างเดียว

Prefix ที่แสดงผลใช้ `bookdept.book_number` ต่อ `/` กับลำดับ ไม่ได้สร้างจากชื่อหน่วยงานตอนขอเลข ([genbook.php](C:/laragon/www/book-number/application/controllers/genbook.php:495), [frm_genbook.php](C:/laragon/www/book-number/application/views/genbook/frm_genbook.php:5)) ตัวเลือกชุดกลางอาศัย `dept_id='*'` และสถานะหนังสือหลักที่เปิดใช้ ร่วมกับชุดที่กำหนดให้บุคลากร ([bookdept_model.php](C:/laragon/www/book-number/application/models/genbook/bookdept_model.php:24), [genbook.php](C:/laragon/www/book-number/application/controllers/genbook.php:712))

ฟอร์มยังตรวจรายการล่าสุดของผู้ขอ หากยังไม่มีไฟล์และไม่ใช่เอกสารลับจะไม่ให้เปิดฟอร์มใหม่ เป็นเงื่อนไขจากระบบเดิมที่ต้องส่งทบทวนกับ T03/T07 ไม่ใช่ขั้นอนุมัติ ([genbook.php](C:/laragon/www/book-number/application/controllers/genbook.php:579)) มีหน้าจอแก้ prefix และปีของชุดเลข แต่รายชื่อผู้ดูแลจริงยังต้องยืนยัน ([frmall.php](C:/laragon/www/book-number/application/views/bookmanage/frmall.php:89), [bookdept_model.php](C:/laragon/www/book-number/application/models/genbook/bookdept_model.php:174))

<a id="legacy-numbering-analysis--ข้อควรแก้ในระบบใหม่"></a>
#### ข้อควรแก้ในระบบใหม่

- โค้ดเดิมใช้เลขสูงสุดบวกหนึ่ง จึงไม่ใช่กลไกรับประกันเลขไม่ซ้ำเมื่อขอพร้อมกัน ระบบใหม่ต้องจัดสรรอย่าง atomic พร้อม unique constraint ตามขอบเขตที่เจ้าของยืนยัน
- การตรวจช่วงเวลา/วันหยุดตอนเปิดฟอร์มไม่ได้รับประกันว่าคำขอที่มาถึงตอนบันทึกยังอยู่ในเงื่อนไข `save()` เรียก model โดยไม่ตรวจเงื่อนไขเวลาเดิมซ้ำ ต้องยืนยันว่าจะใช้เวลารับคำขอหรือเวลาจัดสรร แล้วบังคับฝั่ง server ตอนดำเนินการ
- ยังไม่พบการตั้ง timezone ชัดเจนจากการค้น `date_default_timezone_set` ใน application และ index; ไม่ได้ตรวจ runtime/php.ini จึงยังสรุป timezone ของเครื่องเดิมไม่ได้ ระบบใหม่ยึด Asia/Bangkok ตามสเปกที่ยืนยันแล้ว
- การมี dump และบันทึกย้าย runtime ภายในเครื่อง ไม่ใช่คำอนุมัติย้ายข้อมูลไปยังระบบใหม่ ไม่ใช้ `MAX+1` ของ snapshot เป็นเลขเปิดระบบจริง
- model รับ `user_request` จาก POST และใช้ session เมื่อค่าว่าง จึงไม่ถือเป็นหลักฐานว่าอนุญาตให้ขอแทนบุคคลอื่นโดยถูกต้อง ต้องตรวจสิทธิ์ฝั่ง server ตามตารางสิทธิ์ใหม่ ([genbook_model.php](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:280))

<a id="legacy-numbering-analysis--หลักฐานจาก-sql-snapshot"></a>
#### หลักฐานจาก SQL snapshot

ตำแหน่งบรรทัดต่อไปนี้นับหลังคลาย gzip ครบทุก member ในหน่วยความจำ (94,565,260 bytes / 430,781 lines) ไม่ใช่บรรทัดในไฟล์ gzip Header บรรทัด 6 ระบุ 9 พฤศจิกายน 2026 08:35 โดยไม่บอก timezone; บรรทัด 7 ระบุ MariaDB 10.3.34 ซึ่งต่างจาก local runtime ที่บันทึกไว้ใน `LEGACY-RUNTIME.md` จึงไม่ปะปนผลสองสภาพแวดล้อม คำสั่ง export `SET time_zone='+00:00'` บรรทัด 11 ไม่ยืนยัน timezone ของแอปหรือความหมาย datetime เดิม

| ตาราง / SQL line | ข้อเท็จจริง |
|---|---|
| `book` 29–37 | มีชื่อ/รหัสหนังสือ หน่วยงาน และ reference ประเภท; snapshot มี 78 แถว |
| `bookdept` 129–137 | id เป็น unsigned zerofill int; prefix varchar; `book_year enum('y','b')` มี comment ปีปฏิทิน/ปีงบประมาณ; มี 155 แถว: `y` 154, ค่าว่าง 1, ไม่มี `b` |
| `genbook` 2917–2939 | แยกปี ชุดเลข เลขหลัก เลขแทรก วันที่ขอ datetime และสถานะ `n/c`; reference ชุดเลขเป็น varchar ต่างจาก PK int ของ `bookdept`; snapshot มี 171,506 แถว |
| `typebook` 430434–430449 | ประเภทอ้างอิง ศธ, มอ, คำสั่ง, อว รวม 4 แถว |
| ทั้ง 22 ตาราง | MyISAM; พบ PRIMARY KEY 22 จุด ไม่พบ secondary index, UNIQUE business key หรือ FOREIGN KEY ใน dump |

โค้ดรองรับปีงบประมาณ แต่ snapshot นี้ไม่มีชุดที่ตั้งค่า `b` จึงต้องแยกความสามารถในโค้ดจาก configuration ที่มีอยู่ ชุด `00047` มี prefix และปีว่าง (SQL line 184) ต้องทบทวนหากย้าย ไม่เลือก default แทนเอง

ตัวอย่าง configuration จริง (แสดงเฉพาะข้อมูลอ้างอิง ไม่ใช่หนังสือหรือข้อมูลบุคคล):

| SQL line | ชุด `bookdept_id` | prefix | ปี | หน่วยงาน | หนังสือหลัก |
|---:|---|---|---|---|---:|
| 144 | `00001` | มอ 202.1 | y | 202 | 2 |
| 145 | `00005` | ศธ 0521.1.10 | y | * | 6 |
| 146 | `00006` | คำสั่ง | y | 202 | 8 |
| 147 | `00007` | มอ 202.2 | y | 202 | 2 |
| 148 | `00008` | มอ 202.5 | y | 202 | 2 |
| 149 | `00009` | มอ 203.1 | y | 204 | 9 |

หน่วยงาน 202 และหนังสือหลัก 2 มีได้หลายชุด จึงไม่ใช้หน่วยงานหรือประเภทอย่างเดียวแทน `bookdept` ในการจับคู่ข้อมูล การมี configuration ใน dump ไม่รับรองว่าชุดนั้นยังเปิดให้ใช้จริงในปัจจุบัน

ปีหนังสือใน snapshot อยู่ในช่วง 2557–2569; พบสถานะยกเลิก `c` 1,369 แถว เมื่อจัดกลุ่ม `(gen_book_year, bookdept ที่แปลงเป็นตัวเลข, book_number, IFNULL(book_number_insert,0))` พบ **1,308 กลุ่มเข้าข่ายซ้ำ / 1,324 แถวเกินจากหนึ่งแถวต่อกลุ่ม**; เฉพาะสถานะ `n` พบ 1,287 กลุ่ม / 1,302 แถวเกิน การตรวจนี้รวม NULL กับ 0 และ normalize รหัสชุดที่มีศูนย์นำหน้าโดยระบุสมมติฐานชัดเจน ไม่ใช่คำตัดสินว่าแต่ละกลุ่มผิดจริงหรือเกิดจาก concurrency ทั้งหมด ห้ามลบหรือเปลี่ยนเลขเพื่อให้ unique โดยอัตโนมัติ

Dump นี้ไม่มีตารางวันหยุดของ connection `central` จึงยืนยันความครบถ้วนของปฏิทินไม่ได้ หากย้ายข้อมูลต้องตรวจ mapping, กลุ่มซ้ำ, สถานะยกเลิก และยอดรายชุดก่อนกำหนด counter โดยเก็บ source ID และประวัติเดิมไว้ แผนย้ายละเอียดอยู่ในขอบเขต T12 เมื่อเจ้าของยืนยันให้ย้าย

<a id="legacy-numbering-analysis--ตัวอย่างผลตามโค้ดเพื่อเสนอให้ยืนยัน"></a>
#### ตัวอย่างผลตามโค้ดเพื่อเสนอให้ยืนยัน

ทุกกรณีเป็นการไล่ตรรกะแบบ static ไม่ใช่หนังสือจริงหรือผลทดสอบ runtime สมมติว่าผู้ขอมีสิทธิ์ ใช้เส้นทางปกติ และไม่มีการขอพร้อมกัน

| Given | When | Then ตามโค้ดเดิม |
|---|---|---|
| ชุด `00001`, ปี 2569, เลขสูงสุด 42 | ผู้ขอสองคนใช้ชุดเดียวกันต่อกัน | มอ 202.1/0043 แล้ว มอ 202.1/0044; หน่วยงานผู้ขอไม่ได้แบ่งลำดับเพิ่มเติม |
| ชุด `00007`, ปี 2569 ยังไม่มีรายการ | ขอเลขในชุดนี้ | มอ 202.2/0001 แยกจากชุด `00001` แม้มีหน่วยงานและหนังสือหลักเดียวกัน |
| ชุด `00001` ปีปฏิทิน | วันที่ปัจจุบันเปลี่ยนจาก 31 ธ.ค. 2026 เป็น 1 ม.ค. 2027 | คีย์ปีเปลี่ยน 2569 → 2570; เลขแรกปีใหม่เป็น มอ 202.1/0001 หากปีใหม่นั้นยังไม่มีรายการ |
| ชุดที่ตั้ง `book_year='b'` (ไม่มี configuration นี้ใน dump) | เปลี่ยนจาก 30 ก.ย. เป็น 1 ต.ค. 2026 | ปีจัดสรรเปลี่ยน 2569 → 2570; เลขเริ่ม 0001 หากยังไม่มีรายการในรอบใหม่ |
| ฟอร์มใหม่ของหน่วยงานอื่นที่ไม่ใช่ 204 ในวันทำการและไม่ติดเงื่อนไขไฟล์ | เปิดเวลา 06:59:59 / 07:00:00 / 22:30:59 / 22:31:00 | ปฏิเสธ / ผ่านเวลา / ผ่านเวลา / ปฏิเสธ ตามเวลาของ runtime เดิมที่ยังไม่ยืนยัน timezone |
| หน่วยงาน 204 | เปิดฟอร์มในวันหยุดหรือเวลานอกช่วง | ข้ามการตรวจวันเวลา แต่ยังอาจถูกปฏิเสธด้วยเงื่อนไขอื่น |

สำหรับชุด `00006` ต้องยืนยันเพิ่มว่าใช้ปีของ `date_request` ต่อไปหรือไม่ และแยกจากอัลกอริทึมเลขย้อนหลังของ T10 ห้ามตีความว่าการกำหนดปีนี้อนุมัติให้ขอเลขย้อนหลังได้ทุกกรณี

<a id="legacy-numbering-analysis--ผลการตรวจและข้อจำกัด"></a>
#### ผลการตรวจและข้อจำกัด

- ไล่เส้นทาง controller → model → formatter และตรวจโครงสร้าง/aggregate ของ SQL เต็มโดย agent คนละส่วน ไม่ execute โค้ดเก่าหรือ SQL
- ไม่ทดสอบ login, runtime, concurrency, rollback หรือสิทธิ์จริง และไม่ถือว่าการวิเคราะห์นี้ผ่านเกณฑ์ยืนยันของเจ้าของระบบ
- กติกาเลขไม่ซ้ำของระบบใหม่ยังต้องทดสอบกับ implementation ใหม่หลังยืนยัน scope; รายงานนี้พบข้อจำกัดของระบบเดิม ไม่ได้แก้ข้อจำกัดนั้น
- QA ตรวจเทียบ source และลิงก์ 50 จุดในรอบก่อนเพิ่มส่วน SQL/ตัวอย่างท้ายรายงาน ไม่พบข้อขวางหรือข้อมูลลับ ส่วน SQL/ตัวอย่างที่เพิ่มท้ายยังไม่ได้ตรวจซ้ำครบโดย QA; ตัวเลข SQL อาศัยผลตรวจโดย database agent ไม่อ้างว่า QA คำนวณ aggregate ซ้ำแล้ว งานรอบนี้เปลี่ยนเอกสารเท่านั้นจึงไม่รัน lint/typecheck ซ้ำจากรอบก่อนที่ผ่านแล้ว

<a id="legacy-numbering-analysis--ประเด็นที่ยังต้องให้เจ้าของระบบตัดสินใจ"></a>
#### ประเด็นที่ยังต้องให้เจ้าของระบบตัดสินใจ

1. ใช้ขอบเขตชุดเลขและการแชร์ชุดเดิมต่อทั้งหมดหรือไม่ รวมรายชื่อชุดที่ยังใช้งานและข้อยกเว้นของ `00006`
2. ใช้ปีปฏิทิน/ปีงบประมาณและรูปแบบแสดงผลของแต่ละชุดเดิมต่อหรือปรับอย่างไร
3. ออกเลขทันทีต่อไปหรือเพิ่มอนุมัติ; ใครมีสิทธิ์ขอในแต่ละชุด (รายละเอียดส่งต่อ T02)
4. รักษาช่วงเวลาเดิมถึง 22:30:59 หรือกำหนดใหม่; คงข้อยกเว้นหน่วยงาน 204 หรือไม่; ใช้แหล่งวันหยุดใดและใครดูแล
5. เริ่มใหม่หรือย้ายข้อมูล วันตัดระบบ หลักฐานยอด/เลขตั้งต้นรายชุด ผู้ตรวจและอนุมัติเปิดระบบ รวมการจัดการคำขอค้าง

เมื่อได้รับคำตอบ ให้ลงชื่อผู้ยืนยัน วันที่ และตัวอย่างผลลัพธ์ใน T01 ก่อนเปลี่ยนข้อใดเป็นกติกายืนยันของระบบใหม่


<a id="legacy-identity-permissions-analysis"></a>

## legacy-identity-permissions-analysis.md

ต้นฉบับ: `docs/specs/legacy-identity-permissions-analysis.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="legacy-identity-permissions-analysis--หลักฐานบัญชีและสิทธิ์จากระบบเดิม--t02"></a>
### หลักฐานบัญชีและสิทธิ์จากระบบเดิม — T02

ตรวจ 12 พฤศจิกายน 2026 (Asia/Bangkok) ตามแนวทางยึดระบบเดิมและปรับ UI เป็นหลัก รอบแรกอ่าน source ต่อมาตรวจ config/HTTP GET ตาม HTTP-01/02 โดยไม่ล็อกอิน หลังผู้ใช้อนุมัติจึงสร้าง localhost-only sandbox และทดสอบ login ด้วยข้อมูลสังเคราะห์ตามส่วนท้าย ไม่ติดต่อบัญชีคณะ ไม่แสดงข้อมูลบัญชีจริง/รหัสผ่าน และไม่แก้ source ระบบเดิม

<a id="legacy-identity-permissions-analysis--ขอบเขตหลักฐาน"></a>
#### ขอบเขตหลักฐาน

- Source: `C:/laragon/www/book-number`, HEAD `51458d1f8470c53aed8e687a83027478c36789ee`; working tree มีการแก้ login, library และ config/runtime จึงไม่ใช่หลักฐาน production
- เทียบ diff `user.php` รอบนี้: working tree เพิ่มการปฏิเสธ input ว่าง/ชนิดไม่ถูกต้อง แต่เส้นทางฐานข้อมูลบุคลากรโดยตรงและ SOAP ที่คอมเมนต์ไว้มีอยู่ใน HEAD แล้ว ไม่คัดลอก config secrets ลงรายงาน
- [T02](../tickets/02-identity-permissions.md) เป็นบันทึกคำยืนยันและเกณฑ์รับงาน; รายงานนี้บอกพฤติกรรมที่ตรวจพบ ไม่เปลี่ยนคำยืนยันทางธุรกิจ

<a id="legacy-identity-permissions-analysis--การล็อกอินและข้อมูลตัวตน"></a>
#### การล็อกอินและข้อมูลตัวตน

| ประเด็น | หลักฐาน source | ข้อสรุปและข้อจำกัด |
|---|---|---|
| ทางเข้า | [user.php:30](C:/laragon/www/book-number/application/controllers/user.php:30) | รับ username/password ผ่าน POST; [บรรทัด 46](C:/laragon/www/book-number/application/controllers/user.php:46) คอมเมนต์ SOAP แล้ว query `STAFF_INFO` ด้วย `LOGIN`, `PASSWORD`, `ACTIVE=1` ไม่ใช่ SSO และไม่พิสูจน์รูปแบบการเก็บรหัสผ่านต้นทาง |
| บุคลากรที่ผ่านขั้นถัดไป | [staff_info_model.php:10](C:/laragon/www/book-number/application/models/central/staff_info_model.php:10) | `STAFF_ID`, `ACTIVE='1'`, `START_DATE IS NOT NULL` และ join `PREFIX`; ต้องยืนยันว่ากฎสถานะ/สังกัดนี้ยังใช้จริง |
| เจ้าของและหน่วยงาน | [user.php:61](C:/laragon/www/book-number/application/controllers/user.php:61) | `STAFF_ID` → `user_id`, `DEPT_ID` → `user_dept` ใน session; ไม่ยืนยันว่า ID ไม่เปลี่ยนหรือไม่ถูกนำกลับมาใช้ |
| บทบาทเมื่อเข้าใช้ | [user.php:66](C:/laragon/www/book-number/application/controllers/user.php:66) | ถ้ามี `userlevel` ใช้ค่านั้น ก่อน fallback เป็นระดับ 3 เมื่อมี `userbook`; หากไม่มีทั้งคู่ยัง logged_in ได้แต่ระดับว่าง ต้องแยกผู้เข้าสู่ระบบได้จากผู้มีสิทธิ์ชุดเลข |
| ออกจากระบบ | [user.php:117](C:/laragon/www/book-number/application/controllers/user.php:117) | ล้าง user/department/role/logged_in และทำลาย session ของผู้ใช้ที่ logout ไม่ใช่การเพิกถอน session ของบัญชีอื่น |
| ตรวจคำขอถัดไป | [genbook.php:5](C:/laragon/www/book-number/application/controllers/genbook.php:5), [genbooklist.php:5](C:/laragon/www/book-number/application/controllers/genbooklist.php:5) | constructor ที่ตรวจดู `logged_in` ไม่ได้ตรวจสถานะบุคลากรหรือ refresh department/role ทุกคำขอ การ lookup บุคลากรเพื่อแสดงชื่อในฟอร์มที่ [genbook.php:596](C:/laragon/www/book-number/application/controllers/genbook.php:596) ไม่ใช่หลักฐานว่าระงับ session |
| เวลา session ใน local config | `application/config/config.php:249–256` | expiration 7200 วินาที, ไม่หมดเมื่อปิด browser, ไม่เก็บ session ใน DB, update interval 300 วินาที เป็นค่า config ไม่ใช่ผลทดสอบ runtime และ update interval ไม่ได้พิสูจน์ว่าโหลดสิทธิ์ใหม่ |

ระบบใหม่ต้องรักษาประสบการณ์บัญชีเดิม แต่ต้องตรวจช่องทางเชื่อมที่คณะอนุญาตจริงก่อนนำไปใช้ ไม่เพิ่มฐานรหัสผ่านในแอปใหม่หรือคัดลอกการตรวจรหัสผ่านที่ไม่ปลอดภัยโดยอ้างว่าเป็นระบบเดิม

<a id="legacy-identity-permissions-analysis--ย้ายหน่วยงาน-พ้นสภาพ-และประวัติหนังสือ"></a>
#### ย้ายหน่วยงาน พ้นสภาพ และประวัติหนังสือ

<a id="legacy-identity-permissions-analysis--ผู้จัดการชุดเลขกับผู้มีสิทธิ์ขอเลข"></a>
##### ผู้จัดการชุดเลขกับผู้มีสิทธิ์ขอเลข

| ข้อมูล/หน้าจอ | หลักฐาน | ความหมายที่ตรวจพบ |
|---|---|---|
| `userlevel` | [userlevel_model.php:39](C:/laragon/www/book-number/application/models/genbook/userlevel_model.php:39), [user.php:66](C:/laragon/www/book-number/application/controllers/user.php:66) | login lookup ด้วย `staff_id` แล้วตั้ง role จากค่า `userlevel` |
| `userbook` | [bookdept_model.php:157](C:/laragon/www/book-number/application/models/genbook/bookdept_model.php:157), [frmall.php:72](C:/laragon/www/book-number/application/views/bookmanage/frmall.php:72) | mapping ผู้มีสิทธิ์จัดการชุดเลข: `staff_id`, `bookdept_bookdeptid`, `userlevel_iduserlevel` ไม่ใช่ตาราง grant ขอเลข |
| `bookdept_user` | [bookdept_user_model.php:57](C:/laragon/www/book-number/application/models/genbook/bookdept_user_model.php:57) | grant ผู้ใช้เลขรายชุดเป็นคู่ `staff_id` + `bookdept_id`; `staff_list` และ `agent_list` ในฟอร์มนี้เป็นผู้รับ grant ไม่ใช่ manager |
| ขอบเขตเลือกชุด | [bookdept.php:36](C:/laragon/www/book-number/application/controllers/bookdept.php:36), [178](C:/laragon/www/book-number/application/controllers/bookdept.php:178) | role 0/1 เห็นทุกชุด คนอื่นเลือกชุดจาก `userbook`; ค่า 0 ปรากฏในเงื่อนไขแต่หน้าที่และการแต่งตั้งยังไม่ชัด ห้ามตั้งเป็น superadmin เอง |
| ให้สิทธิ์ข้ามหน่วยงาน | [bookdept.php:266](C:/laragon/www/book-number/application/controllers/bookdept.php:266), [viewstaff.php:77](C:/laragon/www/book-number/application/views/bookdept/viewstaff.php:77) | มีตัวเลือกบุคลากรหน่วยงานอื่นสำหรับ grant ใช้เลข ไม่ได้ให้สิทธิ์อ่านหนังสือไม่เผยแพร่ข้ามหน่วยงาน |
| ถอน grant ใช้เลข | [bookdept.php:339](C:/laragon/www/book-number/application/controllers/bookdept.php:339), [bookdept_user_model.php:111](C:/laragon/www/book-number/application/models/genbook/bookdept_user_model.php:111) | ลบแถวตาม `bookdept_user_id` ที่รับจาก URL ต้องตรวจขอบเขตผู้กระทำในระบบใหม่ |

`userbook.userlevel_iduserlevel='2'` ไม่ใช่ session role โดยตรง เพราะ login fallback ตั้งระดับ 3 เมื่อพบ `userbook` ต้องทำ mapping อย่างชัดเจนแทนการนำตัวเลขจากทุกตารางมาปนกัน

<a id="legacy-identity-permissions-analysis--ข้อจำกัดการจัดการสิทธิ์ที่ต้องแก้เมื่อพัฒนา"></a>
##### ข้อจำกัดการจัดการสิทธิ์ที่ต้องแก้เมื่อพัฒนา

- **High — ตรวจสิทธิ์ mutation ไม่ครบ:** [userlevel.php:8](C:/laragon/www/book-number/application/controllers/userlevel.php:8), [bookdept.php:9](C:/laragon/www/book-number/application/controllers/bookdept.php:9), [bookmanage.php:9](C:/laragon/www/book-number/application/controllers/bookmanage.php:9) ตรวจ login แต่ `userlevel/save:60`, `userlevel/del:95`, `bookdept/save:315`, `bookdept/del:339`, `bookmanage/save:278` ไม่พบการตรวจ role/ขอบเขตซ้ำในเส้นทางที่อ่าน การซ่อนเมนูจึงไม่ใช่หลักฐานว่า server บังคับสิทธิ์แล้ว
- **Medium — ถอน manager คนสุดท้าย:** [bookdept_model.php:198](C:/laragon/www/book-number/application/models/genbook/bookdept_model.php:198) ข้ามการเปลี่ยน mapping เมื่อ `agent_list` ว่าง จึงไม่รับรองว่าล้าง manager ทั้งหมดสำเร็จ
- **Medium — cleanup mapping:** [userbook_model.php:42](C:/laragon/www/book-number/application/models/genbook/userbook_model.php:42) ใช้ `book_idbook` ใน `set_null` ขณะที่ mapping ส่วนอื่นใช้ `bookdept_bookdeptid`; ต้องตรวจ schema/ทดสอบก่อนยืนยันผลจริง
- UI/CRUD ที่ [userlevel_model.php:54](C:/laragon/www/book-number/application/models/genbook/userlevel_model.php:54) เพิ่มเพียงค่าระดับ และ update ด้วย `iduserlevel`; ยังไม่พบ workflow แต่งตั้ง `staff_id` เป็น admin ที่ครบในหน้าที่ตรวจ จึงต้องให้เจ้าของระบุผู้มีอำนาจแต่งตั้ง
- ไม่พบ audit ผู้มอบถอน/เหตุผล/ก่อนหลังใน mutation paths ที่ตรวจ ไม่อ้างว่าไม่มี audit ทั้งระบบ และไม่อ้างว่าได้ exploit ช่องโหว่ใน production

กรณีตรวจรับเพิ่ม: P13 admin มอบถอน manager ได้แต่ผู้ใช้ทั่วไปไม่ได้; P14 manager ชุด A มอบถอนผู้ใช้ใน A ได้แต่ปลอมชุด B ไม่ได้; P15 ถอน grant แล้วคำขอเลขถัดไปปฏิเสธแม้ session ยังอยู่; P16 ลบ manager คนสุดท้ายมีผลตาม policy ไม่คง grant เงียบ ๆ; P17 grant ข้ามหน่วยงานไม่เพิ่มสิทธิ์อ่านลับ/แก้แทนและต้องมี audit ทุกกรณี ผู้ใช้รับรองขอบเขต manager แล้ว 12 พฤศจิกายน 2026 พร้อมกฎย้ายหน่วยงาน/พ้นสภาพ ดูผลคาดหวังปัจจุบัน P12–P18 ใน T02 ไม่ใช่ผลรันจริง

| เหตุการณ์ | พฤติกรรมที่ไล่จากโค้ดได้ | สิ่งที่ยังสรุปเป็นนโยบายไม่ได้ |
|---|---|---|
| เปลี่ยน `DEPT_ID` ระหว่างมี session | session เก็บค่าตอน login; ไม่พบการ refresh ในเส้นทาง constructor ที่ตรวจ | ความเร็วในการเปลี่ยนสิทธิ์จริง; ไม่รับรองว่า session เดิมต้องคงหน่วยงานเก่าในระบบใหม่ |
| พ้นสภาพ/`ACTIVE` เปลี่ยน | login ใหม่ต้องผ่านตัวกรองบุคลากร; session เดิมในเส้นทางที่ตรวจยังผ่าน `logged_in` ได้ | ไม่พบกลไก revoke ครบทั้งระบบ จึงยืนยันการตัดสิทธิ์ทันทีไม่ได้ |
| ออกหนังสือ | [genbook_model.php:280](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:280), [บรรทัด 360](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:360) เก็บ `user_request`, `user_dept`, `user_login` แยกกัน | `user_request` รับจาก POST ได้ ไม่ใช่หลักฐานอนุมัติขอแทน; ต้องแยกผู้ขอเลขกับผู้ทำรายการใน migration |
| แก้หนังสือ | [genbook_model.php:614](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:614) และ [642](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:642) อาจเขียนเจ้าของ/หน่วยงานใหม่ตาม POST | ห้ามถือว่า `user_dept` เป็น snapshot ที่ไม่เปลี่ยนตลอดไป; ต้องตรวจข้อมูลจริงใน T12 และไม่เปิดโอนเจ้าของโดยไม่มี policy |
| แสดงชื่อ/หน่วยงาน | [genbook.php:1164](C:/laragon/www/book-number/application/controllers/genbook.php:1164) lookup หน่วยงานปัจจุบันของผู้ขอ แต่การกรองใช้หน่วยงานที่เก็บกับหนังสือ | ชื่อหน่วยงานที่แสดงอาจต่างจากหน่วยงานที่ใช้ตัดสินสิทธิ์ ห้ามสรุปนโยบายจากหน้าจอเพียงอย่างเดียว |

<a id="legacy-identity-permissions-analysis--ความต่างจากตารางสิทธิ์ที่ผู้ใช้ยืนยัน"></a>
#### ความต่างจากตารางสิทธิ์ที่ผู้ใช้ยืนยัน

| รหัส | พฤติกรรม source / หลักฐาน | กติกาที่ต้องคงในระบบใหม่ |
|---|---|---|
| D1 | [genbook.php:1204](C:/laragon/www/book-number/application/controllers/genbook.php:1204) ให้ระดับ 1/2 ผ่านการกรองไม่ลับ/ไม่เผยแพร่แม้ต่างหน่วยงาน | สิทธิ์ผู้ดูแลข้อมูลอ้างอิงไม่ข้ามกฎหน่วยงานของหนังสือโดยอัตโนมัติ |
| D2 | [genbook.php:1224](C:/laragon/www/book-number/application/controllers/genbook.php:1224) เมื่อเผยแพร่เพิ่มรายการโดยไม่ตรวจ secret ซ้ำใน branch นี้ | ลับมีลำดับเหนือเผยแพร่ เฉพาะเจ้าของเห็นตามคำยืนยัน |
| D3 | [genbook.php:1313](C:/laragon/www/book-number/application/controllers/genbook.php:1313), [genbook_model.php:5](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:5) นับรายการตามระดับ/หน่วยงาน/ผู้ขอ โดยไม่ใช้กฎลับ/เผยแพร่ครบ | รายการและจำนวนต้องผ่านกฎอ่านเดียวกันก่อนแบ่งหน้า |
| D4 | [view_search.php:112](C:/laragon/www/book-number/application/views/genbook/view_search.php:112) และ [viewall.php:58](C:/laragon/www/book-number/application/views/genbook/viewall.php:58) สร้างลิงก์ `uploads/<year>/<file>` โดยตรง | ระบบใหม่ตรวจสิทธิ์เมื่อดาวน์โหลดทุกครั้ง การเปิดไฟล์เดิมโดย URL จริงยังไม่ได้ทดสอบ และการป้องกันระดับ web server ยังไม่ยืนยัน |
| D5 | [genbook.php:1015](C:/laragon/www/book-number/application/controllers/genbook.php:1015) เรียก model update; [genbook_model.php:584](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:584) รับ ID จาก POST และไม่พบ owner predicate ในเส้นทางที่ตรวจ | เฉพาะเจ้าของแก้ได้ ตรวจสิทธิ์ server ทั้งหนังสือและไฟล์ ไม่รับ owner/department ที่ปลอมมาเป็นสิทธิ์ |
| D6 | **High — ความเสี่ยง SQL injection จาก static source:** [genbook_model.php:631](C:/laragon/www/book-number/application/models/genbook/genbook_model.php:631) ประกอบ raw UPDATE จาก POST รวม title และ ID โดยไม่ใช้ parameter binding ในเส้นทางที่ตรวจ | ระบบใหม่ใช้ parameterized SQL/ตัว query ที่ปลอดภัยร่วมกับ authorization ไม่คัดลอก raw SQL นี้ ไม่รัน exploit หรือยืนยันผลกระทบ production |

ข้อ D1–D6 เป็นข้อค้นพบ static สำหรับการออกแบบระบบใหม่ ไม่อ้างว่าทดสอบโจมตีหรือยืนยันการรั่วใน production แล้ว ต้องไม่คัดลอกเงื่อนไขเหล่านี้ข้ามคำยืนยัน T02

<a id="legacy-identity-permissions-analysis--วิธีใช้-identity-สำหรับทดสอบ-ข้อกำหนดการทดสอบ-t02"></a>
#### วิธีใช้ identity สำหรับทดสอบ (ข้อกำหนดการทดสอบ T02)

- Unit/integration: ใช้บุคลากรสังเคราะห์ A–E ตาม T02 และสลับตัวอ่าน identity ภายใน test harness เท่านั้น ไม่เพิ่ม endpoint/header/query สำหรับเลือกผู้ใช้ในแอปจริง
- E2E: แยกกระบวนการทดสอบและข้อมูลออกจาก production artifact; ทดสอบการเชื่อมจริงเฉพาะบัญชี/สภาพแวดล้อมที่ได้รับอนุญาต หากใช้ตัวจำลองให้รายงานว่าไม่พิสูจน์บัญชีคณะจริง
- production: ไม่มี mock provider, master password หรือ fallback login; หาก config เลือก test adapter ใน production ต้องปฏิเสธการเริ่มระบบหรือ build ตามวิธีที่ T04 เลือก ไม่ใช้เพียงการซ่อนเมนู
- กรณีต้องทดสอบใน T04: login สำเร็จ/รหัสผิด/ระงับ/ไม่พบ ID/หน่วยงาน; provider fault; logout แล้ว session ใช้ซ้ำไม่ได้; ปลอม identity header/cookie/role ไม่เพิ่มสิทธิ์; ถอน grant แล้วขอเลขไม่สำเร็จ; provider ล่มไม่สร้าง session ใหม่
- **Blocker integration ปัจจุบัน:** ผู้ใช้เลือกทดสอบเฉพาะ localhost ด้วยข้อมูลจำลอง มี runtime compatibility pass ตามส่วน sandbox ด้านท้ายแล้ว ไม่เชื่อมปลายทาง `central` ใน config เดิม และยังไม่มีหลักฐาน faculty integration/ID ถาวรที่รับรอง จึงยังไม่ผ่าน AC1

ส่วนนี้ทำให้ AC5 มีวิธีทดสอบที่ระบุชัดและรายงาน blocker แล้ว ไม่ได้หมายความว่าเขียนหรือรันทดสอบเหล่านี้ผ่านแล้ว งาน implementation/ตรวจ artifact จริงอยู่ใน T04

<a id="legacy-identity-permissions-analysis--ผลตรวจและงานต่อ-รอบก่อนสร้าง-synthetic-sandbox"></a>
#### ผลตรวจและงานต่อ (รอบก่อนสร้าง synthetic sandbox)

<a id="legacy-identity-permissions-analysis--ตรวจ-config-และ-http-ของสภาพแวดล้อมที่ผู้ใช้ระบุ-12-พฤศจิกายน-2026"></a>
##### ตรวจ config และ HTTP ของสภาพแวดล้อมที่ผู้ใช้ระบุ (12 พฤศจิกายน 2026)

ผู้ใช้ระบุ `http://localhost/book-number/genbook/form` และ `C:/laragon/www/book-number/application/config` แล้วสั่งดำเนินการตรวจต่อ รอบนี้อ่านไฟล์ config แบบปิดบังค่า credential ในผลลัพธ์ ไม่รันไฟล์ PHP/config และไม่คัดลอกรหัสผ่าน username DB หรือ host ของระบบบุคลากรลง repository ตรวจโครงสร้าง active config โดยตัด block comments ออกก่อนสรุป

| สิ่งที่ตรวจ | ผลที่ได้ | ขอบเขตหลักฐาน |
|---|---|---|
| [database.php:48](C:/laragon/www/book-number/application/config/database.php:48) และ [51](C:/laragon/www/book-number/application/config/database.php:51) | default group `genbook`, ฐานหนังสือ `GenBookno_DB`, host loopback, driver `mysqli` | เป็นค่าจากไฟล์ local ไม่ได้ query ฐานข้อมูลหรือยืนยันว่า DB ใช้งานได้ |
| [database.php:67](C:/laragon/www/book-number/application/config/database.php:67) | group `central` ใช้ `CENTRAL`/`mysqli` และ host ไม่ใช่ loopback มีการกำหนด credential ไว้แต่ไม่เปิดเผยค่า | เว็บ localhost ไม่ได้แปลว่าฐานบัญชีเป็น sandbox บนเครื่องเดียวกัน ต้องยืนยันปลายทางและสิทธิ์ทดสอบก่อนส่งข้อมูลบัญชี |
| [autoload.php:55](C:/laragon/www/book-number/application/config/autoload.php:55) | active libraries `template`, `session`, `extralib`; รายการที่มี `database` ใน comment ไม่ใช่ค่า active | เชื่อม DB ใน controller/model ตามเส้นทางที่ตรวจ ไม่สรุปจาก comment |
| [routes.php:41](C:/laragon/www/book-number/application/config/routes.php:41) | default controller `welcome` | ระบุหน้าทางเข้าเดิม |
| HTTP-01: `GET /book-number/genbook/form` โดยไม่มี Cookie/credentials | HTTP 302, Location กลับ origin เดิม path `/book-number/`; ไม่พบ PHP/DB error ใน response | พิสูจน์เส้นทางปฏิเสธ unauthenticated ของ route นี้หนึ่งกรณี ไม่ใช่ทุก endpoint หรือผล login |
| HTTP-02: `GET /book-number/` โดยไม่มี Cookie/credentials | HTTP 200, มี form POST ไป `/book-number/user/authen` ที่ origin เดิม มีช่อง `uname`/`upass` และ input แบบ password; ไม่พบ PHP error ใน response | หน้าล็อกอินตอบสนองและ action ตรง source ไม่ส่งฟอร์ม ไม่อ่านค่าที่กรอก และไม่สร้าง session ที่ยืนยันตัวตน |

HTTP checks ใช้คำขออ่านผ่าน Node HTTP fetch แยกจาก browser ไม่ใช้ Cookie/session ของผู้ใช้ ไม่บันทึก raw HTML/headers/Set-Cookie ลงไฟล์หรือรายงาน และไม่เรียก `user/authen` จึงไม่ส่งรหัสผ่านไปยัง `central` ไม่ออกเลข ไม่อัปโหลดไฟล์ ไม่แก้ข้อมูล

**ผลต่อ AC1:** ยังไม่ผ่าน — ยืนยัน config และหน้าทางเข้าได้ แต่ยังไม่มีผล login สำเร็จหรือหลักฐาน mapping `STAFF_ID`/`DEPT_ID` ใน runtime ต้องให้ผู้ใช้ยืนยันว่า `central` ที่ config อ้างถึงเป็นปลายทางที่ทดสอบได้ และใช้บัญชีทดสอบที่ผู้ใช้กรอกเอง จากนั้นตรวจหลักฐานแบบไม่คัดลอกข้อมูลบุคลากรจริง ระยะเวลารับรู้การเปลี่ยนสถานะจากต้นทางยังไม่ยืนยัน

- ไม่มีโค้ดแอป/ฐานข้อมูลเปลี่ยน ไม่รัน login, concurrency หรือ migration; ตรวจ unauthenticated rejection เฉพาะ HTTP-01 ยังไม่ทดสอบสิทธิ์หลังล็อกอินหรือสิทธิ์รายรายการ ใช้ผล lint/typecheck รอบก่อนเพราะรอบนี้เปลี่ยน Markdown เท่านั้น
- ต้องเทียบการจัดการ `userlevel`, `userbook`, `bookdept_user` และบันทึกผู้มอบถอนสิทธิ์ที่ตั้งใจอนุญาตแยกจากช่องโหว่ใน controller
- AC2/AC4 มีคำยืนยันผู้มอบถอนสิทธิ์และกฎย้ายหน่วยงาน/พ้นสภาพแล้วตามบันทึก T02; เหลือ AC1 เอกสารรับรองหรือผลทดสอบเชื่อม identity ที่ได้รับอนุญาต ไม่ปิดจาก source เพียงอย่างเดียว
- QA รอบนี้ตรวจลิงก์ local ในรายงาน/T02/README และเทียบหลักฐานตัวอย่างกับ source ไม่พบ Medium ขึ้นไปในเอกสารหรือข้อมูลลับรั่ว; ยืนยัน AC5 เป็นเกณฑ์ระบุวิธีทดสอบ/รายงาน blocker ไม่ใช่ runtime pass พบความเสี่ยง SQL injection เดิมเพิ่มเติมจึงบันทึก D6 ไว้ส่งต่อ implementation ข้อเสี่ยง High/Medium ในรายงานเป็นของ source เดิม ยังไม่ได้แก้โค้ดระบบเก่าหรืออ้างว่าระบบใหม่ผ่านแล้ว
- QA รอบ config/HTTP: ไม่พบ Medium ขึ้นไปหรือ secrets ในเอกสาร AC1 ยังคงไม่ผ่านถูกต้อง แก้ถ้อยคำ Low ให้แยก HTTP unauthenticated check ออกจากการทดสอบสิทธิ์หลัง login และแยกบันทึกก่อน/หลังผู้ใช้ให้ URL แล้ว

<a id="legacy-identity-permissions-analysis--localhost-only-sandbox-ที่ผู้ใช้อนุมัติ"></a>
#### Localhost-only sandbox ที่ผู้ใช้อนุมัติ

12 พฤศจิกายน 2026 ผู้ใช้ตอบ “เอาตามที่แนะนำ” ต่อการแยกฐานบัญชีจำลองในเครื่อง จัดทำ [เครื่องมือและคู่มือ](runtime-history.md#legacy-sandbox-readme) โดยใช้ PHP login/query เดิมในสำเนา testing และข้อมูลใหม่ทั้งหมด:

- เว็บ `http://127.0.0.1:18082/` bind เฉพาะ loopback; config สำเนาชี้ `127.0.0.1:3306` ทั้ง `central` และ `genbook` ไม่คัดลอก database.php เดิมไปใช้ในเว็บสำเนา
- สร้างฐานใหม่ `t02_central`/`t02_genbook` กับผู้ใช้ใหม่ `t02_fixture` มีเพียง SELECT ไม่อ่าน/คัดลอกข้อมูลจากฐานเดิม; bootstrap ใช้ข้อมูลการเชื่อมต่อ group genbook เดิมเฉพาะในหน่วยความจำหลังตรวจ loopback เพื่อสร้าง fixture ใหม่เท่านั้น ไม่ใช้ group central เดิม
- เก็บ runtime สำเนาและรหัสสุ่มของบัญชีจำลองใน `.local/legacy-sandbox` ซึ่ง Git ignore ไม่มี secrets ใน source หรือผลทดสอบ ไม่มี endpoint ทดสอบเพิ่มใน Next.js app
- ใช้ MySQL 5.6.51 ที่มีอยู่พร้อม PHP 5.3.29 CGI; DDL เป็น subset สังเคราะห์ที่เข้ากับ query ไม่ใช่ schema คณะจริง; collation `utf8mb4_unicode_ci` รองรับ runtime เดิม
- ก่อนหน้านี้พยายามเริ่ม MySQL อีก instance แล้วพบดิสก์ไม่พอ จึงลบเฉพาะไฟล์ sandbox ที่สร้างล้มเหลวหลังตรวจ absolute paths ว่าอยู่ใต้ `.local` แล้วเปลี่ยนมาใช้ MySQL local ที่มีอยู่กับ schemas ใหม่ ไม่แก้ Apache/Laragon หรือข้อมูลใน schemas เดิม

<a id="legacy-identity-permissions-analysis--ผลตรวจ-runtime-ด้วยข้อมูลจำลอง"></a>
##### ผลตรวจ runtime ด้วยข้อมูลจำลอง

คำสั่ง `node tools/legacy-sandbox/test.mjs`: **12 กลุ่มผ่าน**

| กรณี | ผล |
|---|---|
| ไม่มี session เปิดฟอร์ม/identity | ฟอร์ม redirect ไป login; identity ตอบ 401 |
| หน้าล็อกอินเดิม | render password form ได้ |
| owner / other / manager | POST ผ่านโค้ด user/authen เดิม, redirect genbook, เปิด dashboard ได้ |
| mapping owner | `STAFF_ID=T02-OWNER`, `DEPT_ID=T01`, role ว่าง |
| mapping other | `STAFF_ID=T02-OTHER`, `DEPT_ID=T02`, role ว่าง |
| mapping manager | `STAFF_ID=T02-MANAGER`, `DEPT_ID=T01`, role 3 ตาม fallback userbook แม้ mapping userbook เก็บค่า 2 |
| รหัสผิด / inactive / START_DATE ว่าง / PREFIX ไม่พบ | ไม่สร้าง authenticated session |
| เส้นทาง save/debug/config, บัญชีที่ไม่ใช่ t02_, Host ต่าง origin | wrapper ตอบ 403 |
| NODE_ENV production | launcher ปฏิเสธก่อนเปิด listener/เชื่อม DB |
| logout | cookie ใหม่เข้าไม่ได้; cookie เก่าที่ replay ถูกปฏิเสธโดย wrapper sandbox เท่านั้น ดูข้อจำกัดด้านล่าง |

คำสั่ง `php tools/legacy-sandbox/verify.php <private-settings>`: ตรวจ MySQL **5.6.51**, staff สังเคราะห์ **6 แถว**, หนังสือ **0 แถว**, INSERT ของบัญชีแอปถูกปฏิเสธ code 1142 ภายใน transaction ที่ rollback และ SOAP adapter ที่ไม่ได้ใช้คืน FALSE แบบไม่ติดต่อภายนอก

<a id="legacy-identity-permissions-analysis--ข้อจำกัดและการส่งต่อ"></a>
##### ข้อจำกัดและการส่งต่อ

- พบจริงใน sandbox ก่อนเพิ่ม wrapper mitigation ว่า cookie เดิมก่อน logout ยัง replay แล้ว authenticated ได้ เนื่องจาก session เดิมอยู่ฝั่ง client เป็นความเสี่ยงของโค้ดเดิม ไม่รับรองว่า production ถูกแก้แล้ว
- wrapper ทดสอบเก็บ hash ของค่า session ที่ logout แล้วเพื่อปฏิเสธ replay และหมุน encryption key เมื่อ resume; การแก้ production ต้องใช้ server-side invalidation ใน T04 แยกจาก test harness
- SOAP ของสำเนาถูกแทนด้วย deny-only adapter ถ้า source เปลี่ยนกลับไปเรียก SOAP จะถูกปฏิเสธ ไม่กลายเป็น login ปลอมสำเร็จและไม่ติดต่อ WSDL เดิม
- ไม่เปิด save/issue/upload routes และ DB user ไม่มีสิทธิ์เขียน ไม่มีการทดสอบออกเลข concurrency หรือย้ายประวัติ
- เว็บเดิม `http://localhost/book-number/` และ config เดิมยังเหมือนเดิม ผู้ทดสอบต้องใช้ URL port 18082 และบัญชีสังเคราะห์ที่สร้างใน `.local` เท่านั้น
- รหัสผ่านใน fixture ใช้รูปแบบที่ query เดิมต้องการเพื่อทดสอบ compatibility ไม่ใช่ข้อเสนอการเก็บรหัสผ่าน production
- ผลนี้ทำให้ทดสอบในเครื่องได้ตามที่ผู้ใช้ขอ แต่ไม่ยืนยัน protocol/contract และรหัสบุคลากรถาวรของบริการบัญชีคณะ จึงคง T02 4/5 และไม่ปิด AC1 จากข้อมูลสังเคราะห์
- หยุดเฉพาะเว็บด้วย `node tools/legacy-sandbox/start.mjs --stop`; เปิดใหม่ใช้ `--resume` ซึ่งไม่ seed ซ้ำ ไม่มี DROP/DELETE/TRUNCATE schema เดิมหรือ fixture อัตโนมัติ
- ผลตรวจสุดท้าย: 12 กลุ่ม runtime ผ่าน, verify ฐานข้อมูลผ่าน, PHP syntax ผ่าน, `npm.cmd run lint` และ `npx.cmd tsc --noEmit` ผ่าน QA ทบทวน sandbox แล้วไม่พบ Critical/High/Medium ค้างหลังแก้ replay coverage, SOAP deny adapter และการสร้าง config/index/key ใหม่ทุก resume ตรวจ hash adapter ที่ติดตั้งจริงก่อนเปิดเว็บแล้ว
- แก้หน้าไม่มีสไตล์หลังผู้ใช้ส่งภาพ dashboard: regression เดิมพบ `/css/templatemo_style.css` ตอบ403 จึงเพิ่ม static handler แบบ extension allowlist/GET-HEAD/realpath confinement/nosniff และ aliases สองจุดที่พาธเดิมคลาดเคลื่อนตามคู่มือ sandbox ไม่เปิด PHP/config/เส้นทางแก้ข้อมูล ทดสอบ template assets19รายการรวมภาพจากCSSผ่าน และคำขอ traversal/PHP/POST/cross-Origin ถูกปฏิเสธ ไม่ได้ตรวจภาพหน้าจอหลังแก้ด้วยเบราว์เซอร์

