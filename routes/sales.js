'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== POS & SALES API ====================
  router.get('/api/pos/items', requireAuth, async (req, res) => {
    try {
      const { search = '', category_id = '', page = '1', limit = '10' } = req.query;
      const conditions = ['p.is_active = 1', "l.status = 'active'"];
      const params = [];

      if (search.trim()) {
        const trimmed = search.trim();
        conditions.push("(p.sku LIKE ? OR p.item_name LIKE ? OR p.model_spec LIKE ? OR p.brand LIKE ? OR UPPER(CONCAT('LOT-', l.lot_id)) LIKE ?)");
        const kw = `%${trimmed}%`;
        params.push(kw, kw, kw, kw, `%${trimmed.toUpperCase()}%`);
      }
      if (category_id) {
        conditions.push('p.category_id = ?');
        params.push(category_id);
      }

      const whereClause = conditions.join(' AND ');
      const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);

      const [[countRow]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM product_lots l
         JOIN products_parts p ON p.sku = l.barcode
         WHERE ${whereClause}`,
        params
      );
      const totalItems = Number(countRow.total || 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / parsedLimit));
      const safePage = Math.min(parsedPage, totalPages);
      const safeOffset = (safePage - 1) * parsedLimit;

      const [items] = await pool.query(
        `SELECT l.lot_id, l.barcode, l.cost_price AS lot_cost_price, l.quantity AS stock_qty,
                DATE_FORMAT(l.received_date, '%Y-%m-%d') AS received_date,
                DATE_FORMAT(l.expiration_date, '%Y-%m-%d') AS expiration_date,
                p.item_id, p.sku, p.item_name, p.item_type, p.category_id, c.category_name,
                p.brand, p.model_spec, p.selling_price, p.default_warranty_days
         FROM product_lots l
         JOIN products_parts p ON p.sku = l.barcode
         LEFT JOIN categories c ON p.category_id = c.category_id
         WHERE ${whereClause}
         ORDER BY CASE WHEN l.quantity > 0 THEN 0 ELSE 1 END ASC,
                  CASE WHEN l.expiration_date IS NULL THEN 1 ELSE 0 END ASC,
                  l.expiration_date ASC,
                  l.lot_id ASC
         LIMIT ? OFFSET ?`,
        [...params, parsedLimit, safeOffset]
      );

      const [categories] = await pool.query('SELECT category_id, category_name FROM categories ORDER BY category_id ASC');
      res.json({
        success: true,
        items,
        categories,
        pagination: {
          page: safePage,
          limit: parsedLimit,
          totalItems,
          totalPages,
        },
      });
    } catch (err) {
      console.error('POS items error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถดึงรายการสินค้าได้' });
    }
  });

  // สแกนบาร์โค้ดเพื่อค้นหาล็อตสินค้า (รองรับทั้ง LOT-<id> และรหัส SKU/Barcode)
  router.get('/api/pos/scan', requireAuth, async (req, res) => {
    try {
      const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
      if (!code) {
        return res.status(400).json({ success: false, message: 'กรุณาระบุรหัสบาร์โค้ด' });
      }

      const lotMatch = code.match(/^LOT-(\d+)$/i);
      const baseSelect = `
        SELECT l.lot_id, l.barcode, l.cost_price AS lot_cost_price, l.quantity AS stock_qty,
               DATE_FORMAT(l.received_date, '%Y-%m-%d') AS received_date,
               DATE_FORMAT(l.expiration_date, '%Y-%m-%d') AS expiration_date,
               p.item_id, p.sku, p.item_name, p.item_type, p.category_id, c.category_name,
               p.brand, p.model_spec, p.selling_price, p.default_warranty_days
        FROM product_lots l
        JOIN products_parts p ON p.sku = l.barcode
        LEFT JOIN categories c ON p.category_id = c.category_id
      `;

      if (lotMatch) {
        const lotId = Number(lotMatch[1]);
        const [rows] = await pool.query(
          `${baseSelect} WHERE l.lot_id = ? AND p.is_active = 1 AND l.status = 'active' LIMIT 1`,
          [lotId]
        );
        if (rows.length === 0) {
          return res.status(404).json({ success: false, message: `ไม่พบล็อต LOT-${lotId} ที่พร้อมใช้งาน` });
        }
        if (Number(rows[0].stock_qty) <= 0) {
          return res.status(409).json({ success: false, message: `ล็อต LOT-${lotId} (${rows[0].item_name}) สินค้าหมดสต็อก` });
        }
        return res.json({ success: true, mode: 'lot', lots: rows });
      }

      const [rows] = await pool.query(
        `${baseSelect}
         WHERE l.barcode = ? AND p.is_active = 1 AND l.status = 'active'
         ORDER BY CASE WHEN l.quantity > 0 THEN 0 ELSE 1 END ASC,
                  CASE WHEN l.expiration_date IS NULL THEN 1 ELSE 0 END ASC,
                  l.expiration_date ASC,
                  l.lot_id ASC`,
        [code]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: `ไม่พบสินค้าหรือบาร์โค้ด "${code}"` });
      }
      const availableLots = rows.filter((row) => Number(row.stock_qty) > 0);
      if (availableLots.length === 0) {
        return res.status(409).json({ success: false, message: `สินค้า "${rows[0].item_name}" หมดสต็อกทุกแล้ว` });
      }
      return res.json({ success: true, mode: 'barcode', lots: availableLots });
    } catch (err) {
      console.error('POS scan error:', err);
      res.status(500).json({ success: false, message: 'สแกนบาร์โค้ดไม่สำเร็จ' });
    }
  });

  // ดึงบิลซ่อมมาคิดเงินที่หน้า POS
  router.get('/api/pos/repair-bill/:repairNo', requireAuth, async (req, res) => {
    try {
      const repairNo = req.params.repairNo.trim();
      const [rows] = await pool.query(
        `SELECT r.*, c.full_name AS customer_name, c.phone AS customer_phone
         FROM repair_orders r
         JOIN customers c ON r.customer_id = c.customer_id
         WHERE r.repair_no = ? LIMIT 1`,
        [repairNo]
      );

      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: `ไม่พบใบงานซ่อมเลขที่ ${repairNo}` });
      }

      const repair = rows[0];
      if (repair.payment_status === 'paid') {
        return res.status(400).json({ success: false, message: `ใบงาน ${repairNo} ชำระเงินเรียบร้อยแล้ว` });
      }

      const [parts] = await pool.query(
        `SELECT rp.*, p.item_name, p.sku
         FROM repair_parts rp
         JOIN products_parts p ON rp.item_id = p.item_id
         WHERE rp.repair_id = ?`,
        [repair.repair_id]
      );

      res.json({ success: true, repair, parts });
    } catch (err) {
      console.error('POS repair bill error:', err);
      res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงบิลซ่อม' });
    }
  });

  // ชำระเงินหน้า POS (รองรับทั้งขายสินค้าและปิดยอดบิลซ่อม)
  router.post('/api/sales', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      customer_id = null,
      items = [],
      repair_ids = [],
      discount_amount = 0,
      payment_method = 'cash',
      note = '',
    } = req.body;

    if ((!Array.isArray(items) || items.length === 0) && (!Array.isArray(repair_ids) || repair_ids.length === 0)) {
      return res.status(400).json({ success: false, message: 'ไม่มีรายการสินค้าหรือบิลซ่อมในตะกร้า' });
    }

    await conn.beginTransaction();

    // 1. ตรวจสอบ customer_id ว่ามีจริงไหม (กรณีระบุมา)
    let verifiedCustomerId = null;
    if (customer_id !== null && customer_id !== undefined && customer_id !== '') {
      const parsedCustomerId = Number(customer_id);
      if (!Number.isInteger(parsedCustomerId) || parsedCustomerId <= 0) {
        throw new Error('รหัสลูกค้า (customer_id) ไม่ถูกต้อง');
      }
      const [[cust]] = await conn.query(
        'SELECT customer_id, full_name FROM customers WHERE customer_id = ?',
        [parsedCustomerId]
      );
      if (!cust) {
        throw new Error(`ไม่พบข้อมูลลูกค้า ID: ${parsedCustomerId} ในระบบ`);
      }
      verifiedCustomerId = cust.customer_id;
    }

    // สร้างเลขที่ใบเสร็จ INV-YYYYMM-XXXX
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [[lastInv]] = await conn.query(
      `SELECT invoice_no FROM sales WHERE invoice_no LIKE ? ORDER BY sale_id DESC LIMIT 1`,
      [`INV-${ym}-%`]
    );
    let nextSeq = 1;
    if (lastInv && lastInv.invoice_no) {
      const m = lastInv.invoice_no.match(/(\d+)$/);
      if (m) nextSeq = parseInt(m[1], 10) + 1;
    }
    const invoiceNo = `INV-${ym}-${String(nextSeq).padStart(4, '0')}`;

    let subtotalAmount = 0;
    const validatedItems = [];

    // 2. ตรวจสอบสินค้าและ Lot (นับยอดจาก product_lots เป็นหลัก + เช็กวันหมดอายุ)
    for (const item of items) {
      const parsedItemId = Number(item.item_id);
      const [[dbItem]] = await conn.query(
        `SELECT item_id, sku, item_name, selling_price, is_active, default_warranty_days,
                COALESCE((
                  SELECT SUM(quantity)
                  FROM product_lots
                  WHERE barcode = products_parts.sku
                    AND status = 'active'
                    AND quantity > 0
                    AND (expiration_date IS NULL OR expiration_date >= CURDATE())
                ), 0) AS available_lot_qty
         FROM products_parts
         WHERE item_id = ? FOR UPDATE`,
        [parsedItemId]
      );

      if (!dbItem) {
        throw new Error(`ไม่พบสินค้า ID: ${item.item_id}`);
      }
      if (!dbItem.is_active) {
        throw new Error(`สินค้า "${dbItem.item_name}" ถูกปิดใช้งานอยู่`);
      }

      const qty = Math.max(1, Number(item.qty) || 1);
      let lotId = null;
      let unitCost = 0;

      if (item.lot_id != null && item.lot_id !== '') {
        const parsedLotId = Number(item.lot_id);
        const [[lot]] = await conn.query(
          `SELECT lot_id, barcode, cost_price, quantity, expiration_date, status,
                  (expiration_date IS NOT NULL AND expiration_date < CURDATE()) AS is_expired
           FROM product_lots
           WHERE lot_id = ? FOR UPDATE`,
          [parsedLotId]
        );

        if (!lot || lot.barcode !== dbItem.sku) {
          throw new Error(`ไม่พบล็อต LOT-${parsedLotId} สำหรับสินค้า "${dbItem.item_name}"`);
        }
        if (lot.status !== 'active') {
          throw new Error(`ล็อต LOT-${parsedLotId} (${dbItem.item_name}) ไม่อยู่ในสถานะพร้อมใช้งาน (${lot.status})`);
        }
        if (lot.is_expired) {
          throw new Error(`ล็อต LOT-${parsedLotId} (${dbItem.item_name}) หมดอายุแล้ว (${lot.expiration_date})`);
        }
        if (Number(lot.quantity) <= 0 || Number(lot.quantity) < qty) {
          throw new Error(`ล็อต LOT-${parsedLotId} (${dbItem.item_name}) สินค้าไม่เพียงพอหรือหมดแล้ว (คงเหลือ ${lot.quantity})`);
        }

        lotId = lot.lot_id;
        unitCost = Number(lot.cost_price) || 0;
      } else {
        // กรณีไม่ได้ระบุ lot_id ให้เลือก Lot ที่พร้อมขายตามวันหมดอายุก่อน (FEFO) แล้วตามด้วย lot_id
        const [[autoLot]] = await conn.query(
          `SELECT lot_id, cost_price, quantity
           FROM product_lots
           WHERE barcode = ?
             AND status = 'active'
             AND quantity >= ?
             AND (expiration_date IS NULL OR expiration_date >= CURDATE())
           ORDER BY (expiration_date IS NULL) ASC, expiration_date ASC, lot_id ASC
           LIMIT 1 FOR UPDATE`,
          [dbItem.sku, qty]
        );

        if (!autoLot) {
          throw new Error(`สินค้า "${dbItem.item_name}" ไม่มีล็อตที่พร้อมขายหรือหมดอายุแล้ว (คงเหลือพร้อมขาย ${dbItem.available_lot_qty})`);
        }

        lotId = autoLot.lot_id;
        unitCost = Number(autoLot.cost_price) || 0;
      }

      const unitPrice = item.unit_price != null ? Number(item.unit_price) : Number(dbItem.selling_price);
      if (Number.isNaN(unitPrice) || unitPrice < 0) {
        throw new Error(`ราคาขายของสินค้า "${dbItem.item_name}" ไม่ถูกต้อง`);
      }

      subtotalAmount += unitPrice * qty;
      validatedItems.push({
        item_id: dbItem.item_id,
        item_name: dbItem.item_name,
        lot_id: lotId,
        qty,
        unit_cost: unitCost,
        unit_price: unitPrice,
        serial_number: item.serial_number || null,
        warranty_days: Number(dbItem.default_warranty_days) || 0,
      });
    }

    // 3. ตรวจสอบยอดบิลซ่อมที่แนบมาคิดเงินด้วย
    for (const rId of repair_ids) {
      const [[rep]] = await conn.query(
        'SELECT repair_id, repair_no, labor_cost, parts_total_cost, discount_amount, net_total, payment_status FROM repair_orders WHERE repair_id = ? FOR UPDATE',
        [rId]
      );
      if (!rep) throw new Error(`ไม่พบใบงานซ่อม ID: ${rId}`);
      if (rep.payment_status === 'paid') throw new Error(`ใบงาน ${rep.repair_no} ชำระเงินไปแล้ว`);

      const repairPayable =
        Number(rep.net_total) > 0
          ? Number(rep.net_total)
          : Number(rep.labor_cost) + Number(rep.parts_total_cost) - Number(rep.discount_amount);

      subtotalAmount += repairPayable;

      await conn.query(
        `UPDATE repair_orders
         SET payment_status = 'paid',
             net_total = ?,
             status = CASE WHEN status IN ('received', 'diagnosing', 'waiting_quote', 'waiting_parts', 'repairing') THEN 'completed' ELSE status END,
             repaired_at = COALESCE(repaired_at, NOW())
         WHERE repair_id = ?`,
        [repairPayable, rId]
      );
    }

    const discount = Math.max(0, Number(discount_amount) || 0);
    const grandTotal = Math.max(0, subtotalAmount - discount);

    // 4. ออกใบเสร็จ (บันทึกหัวบิลขาย)
    let saleId = null;
    if (validatedItems.length > 0 || repair_ids.length > 0) {
      const [saleRes] = await conn.query(
        `INSERT INTO sales (invoice_no, customer_id, staff_id, subtotal_amount, discount_amount, vat_amount, grand_total, payment_method, sale_status, note)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'completed', ?)`,
        [
          invoiceNo,
          verifiedCustomerId,
          req.session.user.staff_id,
          subtotalAmount,
          discount,
          grandTotal,
          payment_method,
          repair_ids.length > 0 ? `รวมชำระบิลซ่อม (${repair_ids.join(',')}) ${note}`.trim() : note || null,
        ]
      );
      saleId = saleRes.insertId;

      // 5. ตัดสต็อกใน product_lots เท่านั้น และบันทึก lot_id ลง sale_items + stock_movements
      for (const vItem of validatedItems) {
        const [lotStockResult] = await conn.query(
          `UPDATE product_lots
           SET quantity = quantity - ?
           WHERE lot_id = ?
             AND status = 'active'
             AND quantity >= ?
             AND (expiration_date IS NULL OR expiration_date >= CURDATE())`,
          [vItem.qty, vItem.lot_id, vItem.qty]
        );
        if (lotStockResult.affectedRows !== 1) {
          throw new Error(`ล็อต LOT-${vItem.lot_id} (${vItem.item_name}) ไม่พร้อมตัดสต็อกหรือจำนวนไม่พอ`);
        }

        const expireExpr =
          vItem.warranty_days > 0 ? `DATE_ADD(NOW(), INTERVAL ${vItem.warranty_days} DAY)` : 'NULL';

        // Trigger trg_after_sale_item_insert จะสร้างแถวใน stock_movements ให้อัตโนมัติ
        await conn.query(
          `INSERT INTO sale_items (sale_id, item_id, lot_id, qty, unit_cost, unit_price, serial_number, warranty_days, warranty_expire_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${expireExpr})`,
          [saleId, vItem.item_id, vItem.lot_id, vItem.qty, vItem.unit_cost, vItem.unit_price, vItem.serial_number, vItem.warranty_days]
        );

        // อัปเดต lot_id และระบุสาเหตุการตัดลงใน stock_movements ของบิลนี้
        const cutReason = `ขายหน้าร้าน (บิล ${invoiceNo}, LOT-${vItem.lot_id})${note ? ` - ${note}` : ''}`;
        await conn.query(
          `UPDATE stock_movements
           SET lot_id = ?, note = ?
           WHERE reference_no = ?
             AND item_id = ?
             AND movement_type = 'out_sale'
             AND lot_id IS NULL
           ORDER BY movement_id DESC
           LIMIT 1`,
          [vItem.lot_id, cutReason, invoiceNo, vItem.item_id]
        );
      }
    }

    await conn.commit();
    res.status(201).json({
      success: true,
      message: `ชำระเงินสำเร็จ เลขที่ใบเสร็จ ${invoiceNo}`,
      invoice_no: invoiceNo,
      sale_id: saleId,
      grand_total: grandTotal,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Create sale error:', err);
    res.status(400).json({ success: false, message: err.message || 'ไม่สามารถบันทึกการขายได้' });
  } finally {
    conn.release();
  }
});

  return router;
};
