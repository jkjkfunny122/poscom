# README: Receipts Service API (`pos-receipts`)

คู่มือการใช้งานและเชื่อมต่อ **Receipts Service** สำหรับระบบจัดการใบเสร็จ (`sales` / `sale_items`) ที่แยกเป็นบริการบนพอร์ต `3010` และเชื่อมต่อผ่าน Nginx Reverse Proxy

---

## 1. ภาพรวมสถาปัตยกรรมและการเชื่อมต่อ

* **Service Name:** `receipts` (PM2 Process: `pos-receipts`)
* **Port:** `3010` (`http://127.0.0.1:3010`)
* **Entry Point:** `main.js` รับ argument `receipts` ผ่าน `ecosystem.config.js`
* **Nginx Route:** `location ~ ^/api/receipts(/|$)` ส่งต่อคำขอไปยัง `http://127.0.0.1:3010`
* **ฐานข้อมูลหลัก:** MySQL (`sales`, `sale_items`, `customers`, `staff`, `products_parts`, `stock_movements`)

### ลำดับการทำงานของคำขอ
1. Client เรียก `/api/receipts...` ผ่าน Nginx (`:80`)
2. Nginx ส่งต่อคำขอไปยัง `127.0.0.1:3010` (`pos-receipts`)
3. `main.js` เตรียม `pool` (`mysql2` promise pool) และ `sessionMiddleware` แล้วส่งเข้า `createApp(...)`
4. Router ของ `receipts` ตรวจสอบสิทธิ์ (`requireAuth`) และประมวลผลคำสั่งกับฐานข้อมูล (กรณี `POST /api/receipts/:id/cancel` จะใช้ Transaction แบบ `BEGIN` / `COMMIT` / `ROLLBACK` พร้อม `FOR UPDATE`)

---

## 2. รายการ Endpoint ทั้งหมด

### 2.1 ดึงรายการใบเสร็จ + ระบบกรอง + สรุปยอด + แบ่งหน้า
* **Method & Path:** `GET /api/receipts`
* **Authentication:** ต้องผ่าน `requireAuth`

#### Query Parameters
| พารามิเตอร์ | ประเภท | ค่าเริ่มต้น | คำอธิบาย |
| :--- | :--- | :--- | :--- |
| `search` | `string` | `""` | ค้นหาจากเลขที่ใบเสร็จ (`invoice_no`), ชื่อ/เบอร์/รหัสลูกค้า (`full_name`, `phone`, `customer_code`) หรือ Serial Number (`sale_items.serial_number`) |
| `status` | `string` | `""` | กรองตามสถานะบิล เช่น `completed` หรือ `voided` |
| `payment_method` | `string` | `""` | กรองตามช่องทางชำระเงิน เช่น `cash`, `transfer`, `qr_promptpay`, `credit_card` |
| `start_date` | `string` | `""` | วันที่เริ่มต้นรูปแบบ `YYYY-MM-DD` (เทียบกับ `DATE(s.sale_date)`) |
| `end_date` | `string` | `""` | วันที่สิ้นสุดรูปแบบ `YYYY-MM-DD` (เทียบกับ `DATE(s.sale_date)`) |
| `page` | `number` | `1` | หน้าปัจจุบัน (ขั้นต่ำ `1`) |
| `limit` | `number` | `10` | จำนวนรายการต่อหน้า (ขั้นต่ำ `1`, สูงสุด `100`) |

#### ตัวอย่าง Response (`200 OK`)
```json
{
  "success": true,
  "receipts": [
    {
      "sale_id": 1,
      "invoice_no": "INV-202611-0001",
      "customer_id": 5,
      "customer_code": "CUS-0005",
      "customer_name": "สมชาย ใจดี",
      "customer_phone": "0812345678",
      "staff_id": 2,
      "staff_name": "แอดมินร้าน",
      "sale_date": "2026-11-21T15:20:00.000Z",
      "subtotal_amount": "1780.00",
      "discount_amount": "0.00",
      "vat_amount": "0.00",
      "grand_total": "1780.00",
      "payment_method": "transfer",
      "sale_status": "completed",
      "total_qty": 2,
      "line_count": 2
    }
  ],
  "summary": {
    "total": 1,
    "net_sales_amount": 1780,
    "voided_amount": 0,
    "voided_count": 0
  },
  "pagination": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

---

### 2.2 ดูรายละเอียดใบเสร็จรายใบ
* **Method & Path:** `GET /api/receipts/:id`
* **Authentication:** ต้องผ่าน `requireAuth`
* **Path Parameter:** `id` — รหัส `sale_id` (จำนวนเต็มบวก)

#### ข้อมูลที่ส่งกลับ (`200 OK`)
* `receipt`: ข้อมูลหัวบิลจาก `sales` ร่วมกับข้อมูลลูกค้า (`customers`) และพนักงาน (`staff`)
* `items`: รายการสินค้าจาก `sale_items` ร่วมกับข้อมูลสินค้า (`products_parts`) และสถานะประกัน (`warranty_status`: `'no_warranty'`, `'active'`, `'expired'`)

#### ตัวอย่าง Response (`200 OK`)
```json
{
  "success": true,
  "receipt": {
    "sale_id": 1,
    "invoice_no": "INV-202611-0001",
    "customer_name": "สมชาย ใจดี",
    "customer_phone": "0812345678",
    "staff_name": "แอดมินร้าน",
    "grand_total": "1780.00",
    "sale_status": "completed"
  },
  "items": [
    {
      "sale_item_id": 1,
      "sale_id": 1,
      "item_id": 1,
      "qty": 1,
      "unit_cost": "950.00",
      "unit_price": "1490.00",
      "subtotal": "1490.00",
      "serial_number": "SN-MICRON-112233",
      "warranty_days": 1095,
      "warranty_expire_at": "2029-11-21T15:20:00.000Z",
      "warranty_status": "active"
    }
  ]
}
```

---

### 2.3 ยกเลิกใบเสร็จ (คืนสต็อก หรือ ตัดจ่าย)
* **Method & Path:** `POST /api/receipts/:id/cancel`
* **Authentication:** ต้องผ่าน `requireAuth`
* **Path Parameter:** `id` — รหัส `sale_id` (จำนวนเต็มบวก)

#### Request Body (`application/json`)
```json
{
  "action": "restock",
  "reason": "ลูกค้าเปลี่ยนใจคืนสินค้า สภาพสมบูรณ์"
}
```

| ฟิลด์ | ประเภท | บังคับ | ค่าที่รองรับ / คำอธิบาย |
| :--- | :--- | :--- | :--- |
| `action` | `string` | ใช่ | `'restock'` (คืนจำนวนสินค้ากลับเข้าคลังและบันทึก `in_return` ใน `stock_movements`) หรือ `'write_off'` (ไม่คืนสต็อกเข้าคลัง แต่บันทึก `write_off` ใน `stock_movements`) |
| `reason` | `string` | ใช่ | เหตุผลการยกเลิกใบเสร็จ (ห้ามเป็นค่าว่าง) |

#### พฤติกรรมสำคัญของการยกเลิกใบเสร็จ
1. ล็อกแถวใบเสร็จด้วย `SELECT ... FOR UPDATE` ภายใน Transaction ป้องกันการกดยกเลิกซ้ำพร้อมกัน
2. หากบิลมีสถานะ `'voided'` อยู่แล้ว จะคืน HTTP `409` (`ใบเสร็จนี้ถูกยกเลิกไปแล้ว`)
3. เปลี่ยน `sales.sale_status` เป็น `'voided'` และผนวกบันทึกเหตุผลลงใน `sales.note`
4. หากเกิดข้อผิดพลาดกลางคัน ระบบจะ `ROLLBACK` ข้อมูลทั้งหมดให้กลับสู่สถานะเดิม

#### ตัวอย่าง Response (`200 OK`)
```json
{
  "success": true,
  "message": "ยกเลิกใบเสร็จ INV-202611-0001 และคืนสต็อกเรียบร้อยแล้ว",
  "data": {
    "sale_id": 1,
    "invoice_no": "INV-202611-0001",
    "sale_status": "voided",
    "action": "restock",
    "reason": "ลูกค้าเปลี่ยนใจคืนสินค้า สภาพสมบูรณ์"
  }
}
```

---

## 3. การรันด้วย PM2 และตรวจสอบระบบ

### คำสั่งรันและดู Log
```bash
pm2 start ecosystem.config.js --only pos-receipts
pm2 status
pm2 logs pos-receipts --lines 50
```

### คำสั่งตรวจสอบ Nginx
```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## 4. ข้อควรตรวจสอบก่อนใช้งานจริงในฐานข้อมูล

1. **คอลัมน์สต็อกใน `products_parts`:** ตรวจสอบชื่อคอลัมน์จำนวนสินค้าคงคลังในตาราง `products_parts` (เช่น `stock_qty` หรือชื่ออื่นที่ระบบใช้อยู่) ให้ตรงกับคำสั่ง `UPDATE products_parts` ในโหมด `restock`
2. **ค่าใน `stock_movements.movement_type`:** หากคอลัมน์ `movement_type` เป็น `ENUM` ให้ตรวจสอบว่ามีค่า `'in_return'` และ `'write_off'` รองรับอยู่แล้วหรือไม่
3. **การเชื่อมต่อใน `./app`:** ตรวจสอบว่า `createApp({ service, pool, sessionMiddleware })` ได้ผูก router ของ `receipts` เมื่อ `service === 'receipts'` แล้ว และตัวแปร `SESSION_SECRET` ใน `.env` มีความยาวอย่างน้อย 32 ตัวอักษร