'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== POS & SALES API ====================
  router.get('/api/pos/items', requireAuth, async (req, res) => {
    try {
      const { search = '', category_id = '', page = '1', limit = '10' } = req.query;
      const conditions = ['p.is_active = 1'];
      const params = [];

      if (search.trim()) {
        conditions.push('(p.sku LIKE ? OR p.item_name LIKE ? OR p.model_spec LIKE ?)');
        const kw = `%${search.trim()}%`;
        params.push(kw, kw, kw);
      }
      if (category_id) {
        conditions.push('p.category_id = ?');
        params.push(category_id);
      }

      const whereClause = conditions.join(' AND ');
      const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const offset = (parsedPage - 1) * parsedLimit;

      const [[countRow]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM products_parts p
         WHERE ${whereClause}`,
        params
      );
      const totalItems = Number(countRow.total || 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / parsedLimit));
      const safePage = Math.min(parsedPage, totalPages);
      const safeOffset = (safePage - 1) * parsedLimit;

      const [items] = await pool.query(
        `SELECT p.item_id, p.sku, p.item_name, p.item_type, p.category_id, c.category_name,
                p.brand, p.model_spec, p.cost_price, p.selling_price, p.stock_qty, p.default_warranty_days
         FROM products_parts p
         LEFT JOIN categories c ON p.category_id = c.category_id
         WHERE ${whereClause}
         ORDER BY p.item_type ASC, p.item_name ASC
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

      if ((!items || items.length === 0) && (!repair_ids || repair_ids.length === 0)) {
        return res.status(400).json({ success: false, message: 'ไม่มีรายการสินค้าหรือบิลซ่อมในตะกร้า' });
      }

      await conn.beginTransaction();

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

      // ตรวจสอบสต็อกและคำนวณยอดสินค้า
      const validatedItems = [];
      for (const item of items) {
        const [[dbItem]] = await conn.query(
          'SELECT item_id, item_name, cost_price, selling_price, stock_qty, default_warranty_days FROM products_parts WHERE item_id = ? FOR UPDATE',
          [item.item_id]
        );
        if (!dbItem) {
          throw new Error(`ไม่พบสินค้า ID: ${item.item_id}`);
        }
        const qty = Math.max(1, Number(item.qty) || 1);
        if (dbItem.stock_qty < qty) {
          throw new Error(`สินค้า "${dbItem.item_name}" มีในคลังไม่เพียงพอ (คงเหลือ ${dbItem.stock_qty})`);
        }
        const unitPrice = Number(item.unit_price ?? dbItem.selling_price);
        subtotalAmount += unitPrice * qty;
        validatedItems.push({
          item_id: dbItem.item_id,
          qty,
          unit_cost: Number(dbItem.cost_price),
          unit_price: unitPrice,
          serial_number: item.serial_number || null,
          warranty_days: Number(dbItem.default_warranty_days) || 0,
        });
      }

      // ตรวจสอบยอดบิลซ่อมที่แนบมาคิดเงินด้วย
      for (const rId of repair_ids) {
        const [[rep]] = await conn.query(
          'SELECT repair_id, repair_no, labor_cost, parts_total_cost, discount_amount, net_total, payment_status FROM repair_orders WHERE repair_id = ? FOR UPDATE',
          [rId]
        );
        if (!rep) throw new Error(`ไม่พบใบงานซ่อม ID: ${rId}`);
        if (rep.payment_status === 'paid') throw new Error(`ใบงาน ${rep.repair_no} ชำระเงินไปแล้ว`);

        const repairPayable = Number(rep.net_total) > 0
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

      // บันทึกหัวบิลขาย (เฉพาะกรณีมีสินค้า หรือบันทึกบิลรวม)
      let saleId = null;
      if (validatedItems.length > 0 || repair_ids.length > 0) {
        const [saleRes] = await conn.query(
          `INSERT INTO sales (invoice_no, customer_id, staff_id, subtotal_amount, discount_amount, vat_amount, grand_total, payment_method, sale_status, note)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'completed', ?)`,
          [
            invoiceNo,
            customer_id || null,
            req.session.user.staff_id,
            subtotalAmount,
            discount,
            grandTotal,
            payment_method,
            repair_ids.length > 0 ? `รวมชำระบิลซ่อม (${repair_ids.join(',')}) ${note}`.trim() : note || null,
          ]
        );
        saleId = saleRes.insertId;

        for (const vItem of validatedItems) {
          const [stockResult] = await conn.query(
            `UPDATE products_parts
             SET stock_qty = stock_qty - ?
             WHERE item_id = ? AND stock_qty >= ?`,
            [vItem.qty, vItem.item_id, vItem.qty]
          );
          if (stockResult.affectedRows !== 1) {
            throw new Error(`สินค้า ID ${vItem.item_id} มีในคลังไม่เพียงพอ`);
          }

          const expireExpr = vItem.warranty_days > 0 ? `DATE_ADD(NOW(), INTERVAL ${vItem.warranty_days} DAY)` : 'NULL';
          await conn.query(
            `INSERT INTO sale_items (sale_id, item_id, qty, unit_cost, unit_price, serial_number, warranty_days, warranty_expire_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ${expireExpr})`,
            [saleId, vItem.item_id, vItem.qty, vItem.unit_cost, vItem.unit_price, vItem.serial_number, vItem.warranty_days]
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
