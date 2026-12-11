# poscom
# นี้คือเวอร์ชั่น BETA 1.4.4 REVEVANT
+ แก้ระบบ api ให้รองรับการเงินแบบเชื่อมโยงให้มากขึ้น และเป็นระบบมากขึ้น
+ ทำให้รับรอง กับหน้าจอขนาดเล็กได้ดีขึ้น แก้ไขเน้นส่วนของตาราง
+ เพิ่มระบบสแกน barcode ให้มากขึ้นเพื่ออำนวยความสะดวก
+ แก้ไขระบบเบิกสินค้า
+ แก้ไขระบบสิทธิ
+ พิมพ์ฉลากแบบใส่ราคาได้
+ แก้ไขระบบช่างให้เห็นเฉพาะ งานตนเอง หรืองานที่ไม่มีผู้ซ่อมลดภาระช่างในการหางานตนเอง

# อัพเดทนี้แก้ไข
- การคำนวนเงินที่ไม่เป็นระบบ
- DATABASE มีการแก้ไข
- เปลี่ยนตำแหน่งคอลัมหน้าคิดเงินสะดวกเวลาใช้บนมือถือ

# สิ่งที่อยากทำในอัพเดทถัดไป
+ เพิ่มระบบพิมฉลากใบงาน
+ เพิ่มระบบให้ช่างเห็นเฉพาะงานตนเอง หรือ ใบงานที่ยังไม่มีคนรับ (null)
+ เพิ่มระบบให้พนักงานขายมองไม่เห็นใบงานแต่เพิ่มใบงานได้

# วิธีใช้งาน
+ คำสั้ง npm install > เพื่อลง node_module
+ สร้างไฟล์ .env ก็อปจาก .env.example แล้วกรอกข้อมูลฐานข้อมูล
+ ฐานข้อมูลชื่อ electronics_repair_pos สร้างแล้วเพิ่มตารางจากไฟล์ database/db.sql
+ คำสั้ง npm start > เพื่อรันเว็ป

## โครงสร้างล็อตสินค้า

`product_lots` เก็บต้นทุนต่อหน่วย วันที่รับเข้า จำนวน วันหมดอายุ และ `barcode` ซึ่งอ้างอิง `products_parts.sku` โดยวันที่เป็น `NULL` ได้เมื่อไม่มีข้อมูล ล็อตตัวอย่างใน `database/db.sql` ใช้ยอดคงเหลือเดิมเป็นจำนวนเริ่มต้น ไม่ใช่จำนวนรับเข้าดั้งเดิม

สำหรับฐานข้อมูลเดิม ให้สำรองข้อมูลและหยุดการเขียนจากแอปก่อน แล้วรัน `database/add_product_lots.sql` เพียงครั้งเดียว สคริปต์สร้างล็อตเริ่มต้นหนึ่งล็อตต่อสินค้าโดยคัดลอกต้นทุนและยอดคงเหลือเดิม วันที่รับเข้าและหมดอายุจะเป็น `NULL` ตรวจสอบข้อมูลที่คัดลอกให้ครบและเปรียบเทียบยอดรวมล็อตกับยอดเดิมด้วย query ที่ระบุไว้ในสคริปต์ หากยอดไม่ตรงให้ตรวจสอบก่อน ห้ามเขียนทับข้อมูลล็อตที่ใหม่กว่า รันคำสั่ง `ALTER TABLE` ที่คอมเมนต์ไว้เพื่อลบคอลัมน์เดิมเฉพาะหลังปรับแอปและ trigger ให้รองรับล็อตแล้ว MySQL ทำ implicit commit กับ DDL จึงไม่สามารถย้อนการเปลี่ยนแปลงทั้งหมดด้วย rollback ได้

หากมีตาราง `product_lots` จากสคริปต์รุ่นก่อนแล้ว ให้สำรองข้อมูล หยุดการเขียน และรัน `database/enable_lot_management.sql` หนึ่งครั้งเพื่อเพิ่มสถานะล็อตและเชื่อมประวัติสต็อก ไม่ต้องรันสคริปต์นี้กับฐานข้อมูลใหม่ที่สร้างจาก `database/db.sql` ปัจจุบัน หากยังไม่มีตารางล็อต ให้รัน `database/add_product_lots.sql` ก่อน แล้วจึงรัน `database/enable_lot_management.sql` MySQL ทำ implicit commit กับ DDL หากรันไม่สำเร็จให้ตรวจสอบโครงสร้างก่อนดำเนินการต่อ

เมนูจัดการล็อตใช้เพิ่ม แก้ไข ตัดจ่าย และยกเลิกล็อตโดยไม่ลบประวัติ จำนวนคือยอดคงเหลือปัจจุบัน การเพิ่มล็อต ปรับจำนวน และตัดจ่ายบันทึกประวัติสต็อกที่เชื่อมกับล็อต การตัดจ่ายเป็นรายการปรับสต็อก ไม่สร้างรายการขายหรือธุรกรรมการเงิน ยอดคงเหลือและยอดสรุปประวัติสต็อกไม่นับล็อตที่ยกเลิก แต่ยังแสดงประวัติพร้อมสถานะยกเลิก หน้าคลังรวมจำนวนของล็อตใช้งานตามบาร์โค้ด รวมล็อตที่หมดอายุด้วย สินค้าที่ไม่มีล็อตใช้งานมียอด 0 การเพิ่มล็อตไม่สร้างรายจ่ายหรือธุรกรรมการเงิน

**ยังไม่ได้ปรับระบบทั้งหมดให้ใช้ล็อต:** หลังลบ `products_parts.cost_price` และ `products_parts.stock_qty` แดชบอร์ด ระบบขายและเบิกอะไหล่เดิมจะใช้งานไม่ได้ จนกว่าจะปรับให้รองรับการเลือกลล็อตและการคืนสต็อก trigger เบิก/คืนอะไหล่ใน `database/db.sql` จะปฏิเสธรายการจนกว่าจะมีระบบจัดการล็อต ห้ามรัน `database/update_stock_movement_staff.sql` กับสคีมาใหม่นี้ ห้ามใช้สคีมานี้กับแอปปัจจุบันโดยไม่ปรับระบบก่อน ประวัติ `sale_items.unit_cost` และ `repair_parts.unit_cost` ยังคงเดิมและยังไม่เชื่อมกับล็อต การยกเลิกล็อตจึงไม่เปลี่ยนยอดขายหรือซ่อมย้อนหลัง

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
| receipts | 3010 | `/api/receipts` |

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
