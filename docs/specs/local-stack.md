# เปิดเว็บและบริการบัญชีด้วยคำสั่งเดียว

ใช้ `npm.cmd run dev` สำหรับเครื่องพัฒนา การใช้ `npm.cmd start` เป็นโหมด production ซึ่งไม่รับค่า HTTP loopback สำหรับการยืนยันตัวตนแบบนี้ หากฐานในเครื่องตั้ง host เป็น `localhost` ตัวเปิดระบบจะใช้ `127.0.0.1` ให้ตรงกับ MySQL ที่เปิดรับ IPv4 โดยไม่เปลี่ยนบัญชีหรือฐานข้อมูล

สำหรับพัฒนาในเครื่อง ใช้บัญชีบุคลากรจริงผ่าน CENTRAL และเชื่อมฐานหนังสือที่กำหนดใน `.env` ของ ronaldo-service:

```powershell
cd C:\Users\dench\Desktop\work1\my-app
npm.cmd run dev
```

คำสั่งนี้ตรวจ source/build ของ `../ronaldo-service`, ตรวจ secret ระหว่างไฟล์ private ของสองโปรเจกต์ เปิด MySQL เดิมด้วยตัวตรวจ receipt/instance เดิม เปิดบริการ Genbookno บน 3001 แล้วรอให้ฐานหนังสือและ CENTRAL พร้อมก่อนเปิด Next.js บน 3000 เปิด http://127.0.0.1:3000/login และใช้บัญชีจริง ไม่ใช้ `demo.staff`

เปิด Terminal ค้างไว้ระหว่างใช้งาน กด Ctrl+C เพื่อหยุดเว็บและบริการที่คำสั่งนี้เปิดก่อนปิด MySQL อย่างเรียบร้อย หากใช้บริการที่เปิดอยู่แล้ว ตัวเปิดระบบจะไม่ปิดบริการนั้น หากบริการที่เปิดเองหยุด ตัวเปิดระบบจะหยุดเว็บและแจ้งให้รันใหม่ หาก CENTRAL ขาดการเชื่อมต่อระหว่างใช้งาน Terminal จะแจ้งสถานะและแจ้งอีกครั้งเมื่อเชื่อมกลับได้

`npm.cmd run dev:stack` เป็นชื่ออีกแบบของคำสั่งเดียวกัน ไม่ต้องรันคำสั่งใน `ronaldo-service` เพิ่ม หากต้องการเปิดเฉพาะ Next.js ใช้ `npm.cmd run dev:web` และดูแลบริการอื่นเอง

## เตรียมเครื่องครั้งแรก

รองรับ `GENBOOKNO_DATABASE_URL` แบบ URL เต็ม หรือ host แยกกับ `GENBOOKNO_DATABASE_PORT`, `GENBOOKNO_DATABASE_USERNAME`, `GENBOOKNO_DATABASE_PASSWORD` และ `GENBOOKNO_DATABASE_DATABASE` (หรือ `GENBOOKNO_DATABASE_NAME`) โดยชื่อฐานต้องเป็น `genbookno_db` เมื่อกำหนด host ระยะไกล ตัวเปิดระบบจะไม่เปิด MySQL สำเนาในเครื่อง การเริ่มระบบตรวจด้วย health query เท่านั้น ไม่รัน migration หรือ seed ส่วนการยืนยันตัวตนยังใช้ CENTRAL ผ่าน `LEGACY_ENV_FILE` ตามเดิม

- ใช้ Node/dependencies ตาม lockfile ของแต่ละโปรเจกต์
- `ronaldo-service` ต้องอยู่บน revision ที่มี `src/modules/genbookno/server.ts` และ Core identity HTTP API ณ 24 พฤศจิกายน 2026 โค้ดนี้อยู่ใน `master` แต่ไม่มีใน `dev-genbook` ตรวจงานค้างก่อนสลับสาขา ตัวเปิดระบบจะไม่สลับ Git หรือแก้ Core ให้เอง
- Build service จาก source ที่ตรงกัน คำสั่งปกติคือ `npm.cmd run build` ใน service; หาก prebuild ขอ `REPAIR_DATABASE_URL` ต้องใช้ค่าพัฒนาเดิมของ service อย่าสร้าง credential หรือเชื่อมฐาน Repair เพิ่มเพื่อเปิดเว็บหนังสือ หาก generated client เดิมพร้อมอยู่แล้ว ใช้ `node node_modules/@nestjs/cli/bin/nest.js build` เพื่อ compile โดยตรงได้
- `.env.local` ของเว็บ: `BOOK_DATA_PROVIDER=ronaldo`, `RONALDO_SERVICE_URL=http://127.0.0.1:3001`, secret สองชุดตรงกับ `.env` ของ service
- `.env` ของ service: `PORT=3001`, `IDENTITY_PROVIDER=central`, `GENBOOKNO_DATABASE_URL` ชี้ฐานเดิม `127.0.0.1:3306/genbookno_db` และค่า CENTRAL เดิมใน `.env.legacy`
- เชื่อมเครือข่ายคณะหรือ VPN ที่เข้าถึง CENTRAL ได้ การเปิดบริการอัตโนมัติไม่สามารถทดแทนเครือข่าย CENTRAL ได้ ไม่มีการ fallback ไปบัญชีจำลอง

หากเว็บเดิมใช้พอร์ต 3000 อยู่ ให้กด Ctrl+C ใน Terminal เดิมก่อนเริ่มคำสั่งใหม่ ไม่ควรเปิด `dev:ronaldo` และ `dev:stack` พร้อมกัน ตัวเปิดระบบไม่ยึดหรือหยุด MySQL/เว็บอื่น และไม่ลบ runtime.lock อัตโนมัติ ดูข้อกำหนดของฐานเดิมใน [local-mysql-port3306.md](local-mysql-port3306.md)

โหมดนี้เป็นเครื่องมือพัฒนา ยังต้องเปิดคำสั่งหลังเปิดเครื่อง หากต้องการระบบใช้งานจริงตลอดเวลาต้องจัดโฮสต์ที่เข้าถึง CENTRAL และตัวดูแลบริการแยกต่างหาก
