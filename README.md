# poscom
# นี้คือเวอร์ชั่น BETA 1.3.2 SERVICES UPDATE (seperate api update)
+ รัน api แต่ละหน้าให้แยกจากกัน

# อัพเดทนี้แก้ไข
- ปัญหา การล่มทั้งระบบ

# วิธีใช้งาน
+ คำสั้ง npm install > เพื่อลง node_module
+ สร้างไฟล์ .env ก็อปจาก .env.example แล้วกรอกข้อมูลฐานข้อมูล
+ ฐานข้อมูลชื่อ electronics_repair_pos สร้างแล้วเพิ่มตารางจากไฟล์ database/db.sql
+ คำสั้ง npm start > เพื่อรันเว็ป

# แยก API เป็น process

โหมดเดิม `npm start` ยังคงรวมทุก API ใน process เดียว หากใช้ Nginx ให้แทนที่ server block เดิมด้วยตัวอย่างใน `nginx/poscom.conf` แล้วรัน `nginx -t` และ reload Nginx จากนั้นใช้ `npm run start:split` เพื่อเริ่มเว็บและ API ทุกกลุ่ม เปิดเว็บผ่าน Nginx ที่ `http://localhost` ไม่ใช่พอร์ต 3000 โดยตรง

| Process | พอร์ต | เส้นทาง |
| --- | --- | --- |
| web | 3000 | หน้าเว็บและไฟล์ static |
| auth | 3001 | `/login`, `/logout`, `/api/user`, `/api/profile` |
| dashboard | 3002 | `/api/dashboard` |
| inventory | 3003 | `/api/inventory`, `/api/categories` |
| finance | 3004 | `/api/finance/movements`, `/api/expenses` |
| sales | 3005 | `/api/pos`, `/api/sales` |
| repairs | 3006 | `/api/repairs` |
| warranties | 3007 | `/api/warranties` |
| customers | 3008 | `/api/customers` |
| staff | 3009 | `/api/staff` |

สำหรับอัปเดตแยก process ให้รันแต่ละกลุ่มใน terminal หรือ process manager แยกกันด้วย `node main.js web`, `node main.js auth` ฯลฯ แล้ว restart เฉพาะกลุ่มที่แก้ หลังแก้ CSS ให้รัน `npm run build:css` แยกต่างหาก ห้ามรันโหมดเดิมและโหมดแยกบนพอร์ตเดียวกัน หากตั้งตัวแปร `PORT` ต้องนำออกก่อนรันหลาย process หรือกำหนดแยกแต่ละ process และปรับ Nginx ให้ตรงกัน

ทุก process ใช้ `.env`, `SESSION_SECRET` และ MySQL session store เดียวกัน โดยฟังเฉพาะ `127.0.0.1` ในโหมดแยก การเปลี่ยนโค้ดร่วม เช่น `app.js`, `services.js`, session หรือ dependency อาจต้อง restart หลาย process และการล่มของ MySQL, auth หรือ Nginx ยังคงกระทบหลายหน้า แต่ละ process มี connection pool ของตัวเอง (สูงสุด 10 connections) จึงต้องตรวจสอบจำนวน connections ที่ MySQL รองรับ โหมดนี้เป็น HTTP; หากเปิดใช้งานจากภายนอกควรตั้งค่า HTTPS และ cookie ให้เหมาะสมก่อนใช้งานจริง

## จัดการ process ด้วย PM2

PM2 ใช้ดูสถานะและ restart แต่ละ process แยกกันได้ หาก process หยุดโดยไม่คาดคิด PM2 จะพยายามเริ่มใหม่ แต่ถ้าโค้ดยังมีข้อผิดพลาด process อาจล้มซ้ำและต้องตรวจสอบ log

ติดตั้ง PM2 ครั้งเดียว แล้วเปิด PowerShell ในโฟลเดอร์โปรเจกต์:

```powershell
npm install -g pm2
npm run build:css
```

ก่อนเริ่ม ให้หยุด server เดิมที่ใช้พอร์ต 3000–3009 รวมถึง `npm start` หรือ `npm run start:split` เพื่อไม่ให้พอร์ตชนกัน และตรวจสอบว่าไม่ได้ตั้ง `PORT` เดียวกันให้ทุก process ใน environment หรือ `.env` ใช้ Nginx ตามตัวอย่างข้างต้น

เริ่มทุก process จากไฟล์ตั้งค่า PM2:

```powershell
pm2 start .\ecosystem.config.cjs
```

ไฟล์ตั้งค่าระบุ argument ของแต่ละ service ให้ PM2 โดยตรง ชื่อ process คือ `pos-web`, `pos-auth`, `pos-dashboard`, `pos-inventory`, `pos-finance`, `pos-sales`, `pos-repairs`, `pos-warranties`, `pos-customers` และ `pos-staff` หากต้องการเริ่มเฉพาะกลุ่ม เช่น dashboard ใช้ `pm2 start .\ecosystem.config.cjs --only pos-dashboard` เปิดเว็บผ่าน `http://localhost`

หากเคยสร้าง process ชื่อเหล่านี้ด้วยคำสั่ง `pm2 start .\main.js --name ... -- ...` รุ่นก่อน ให้หยุดและนำเฉพาะ process ของโปรเจกต์ออกก่อน แล้วสร้างใหม่ด้วยไฟล์ตั้งค่า การนำออกจะทำให้เว็บหยุดชั่วคราว:

```powershell
pm2 delete pos-web pos-auth pos-dashboard pos-inventory pos-finance pos-sales pos-repairs pos-warranties pos-customers pos-staff
pm2 start .\ecosystem.config.cjs
```

ตรวจสอบว่า `pm2 list` แสดงสถานะ `online` และ log ของแต่ละ process แสดงชื่อ service และพอร์ตตรงกับตารางด้านบน หาก process หยุดไว้ให้ใช้ `pm2 restart` กับชื่อเดิมแทนการเพิ่มซ้ำ

ตัวอย่างจัดการ dashboard:

```powershell
pm2 list                    # ดูสถานะทุก process
pm2 logs pos-dashboard      # ดู log; กด Ctrl+C เพื่อออกจากการดู log
pm2 stop pos-dashboard      # หยุด dashboard
pm2 restart pos-dashboard   # เริ่มใหม่หลังแก้โค้ด หรือเริ่ม process ที่หยุดไว้
pm2 delete pos-dashboard    # หยุดและนำ dashboard ออกจากรายการ PM2
```

เปลี่ยน `pos-dashboard` เป็นชื่อ process อื่นจากรายการด้านบนเพื่อจัดการเฉพาะส่วนนั้น เช่น แก้ `routes/expenses.js` แล้วใช้ `pm2 restart pos-finance` หากลบ process ออกจาก PM2 แล้ว ให้ใช้ `pm2 start .\ecosystem.config.cjs --only pos-dashboard` โดยเปลี่ยนชื่อให้ตรงกับ process ที่ต้องการเพิ่มกลับ

### Tailwind watcher สำหรับพัฒนา

สามารถให้ PM2 เฝ้าดูการเปลี่ยนแปลงและ build CSS อัตโนมัติได้ โดยเปิดแยกจาก API:

```powershell
pm2 start .\ecosystem.tailwind.config.cjs
pm2 logs pos-tailwind
pm2 stop pos-tailwind
pm2 restart pos-tailwind
```

watcher จะเขียนทับ `asset/css/output.css` ห้ามรัน watcher หรือ build CSS หลายตัวพร้อมกัน หากหยุด watcher แล้วแก้ CSS หรือ class ใน HTML/JS ให้รัน `npm run build:css` ก่อนใช้งาน สำหรับ production ไม่จำเป็นต้องเปิด watcher หาก deploy ไฟล์ CSS ที่ build จากโค้ดล่าสุดแล้ว

PM2 ไม่ได้ตั้งค่าให้เริ่มหลังรีบูต Windows โดยอัตโนมัติ การเริ่มพร้อมเครื่องต้องตั้งค่าเพิ่มเติมตามสภาพแวดล้อมที่ใช้งาน
