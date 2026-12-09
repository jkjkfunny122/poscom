'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== RECEIPTS / SALES API ====================

  // 1. ดูรายการใบเสร็จ + ระบบกรอง + สรุปยอด + แบ่งหน้า
  router.get('/api/receipts', requireAuth, async (req, res) => {
    try {
      const {
        search = '',
        status = '',         // 'completed' หรือ 'voided'
        payment_method = '', // 'cash', 'transfer', 'qr_promptpay', 'credit_card'
        start_date = '',     // YYYY-MM-DD
        end_date = '',       // YYYY-MM-DD
      } = req.query;

      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));

      const conditions = ['1=1'];
      const params = [];

      if (search.trim()) {
        conditions.push(
          `(s.invoice_no LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR c.customer_code LIKE ?
            OR EXISTS (SELECT 1 FROM sale_items si WHERE si.sale_id = s.sale_id AND si.serial_number LIKE ?))`
        );
        const kw = `%${search.trim()}%`;
        params.push(kw, kw, kw, kw, kw);
      }

      if (status.trim()) {
        conditions.push('s.sale_status = ?');
        params.push(status.trim());
      }

      if (payment_method.trim()) {
        conditions.push('s.payment_method = ?');
        params.push(payment_method.trim());
      }

      if (start_date.trim()) {
        conditions.push('DATE(s.sale_date) >= ?');
        params.push(start_date.trim());
      }

      if (end_date.trim()) {
        conditions.push('DATE(s.sale_date) <= ?');
        params.push(end_date.trim());
      }

      const whereSql = conditions.join(' AND ');

      const [[summary]] = await pool.query(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN s.sale_status = 'completed' THEN s.grand_total ELSE 0 END), 0) AS net_sales_amount,
           COALESCE(SUM(CASE WHEN s.sale_status = 'voided' THEN s.grand_total ELSE 0 END), 0) AS voided_amount,
           COALESCE(SUM(CASE WHEN s.sale_status = 'voided' THEN 1 ELSE 0 END), 0) AS voided_count
         FROM sales s
         LEFT JOIN customers c ON c.customer_id = s.customer_id
         WHERE ${whereSql}`,
        params
      );

      const total = Number(summary.total) || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const safeOffset = (safePage - 1) * limit;

      const [receipts] = await pool.query(
        `SELECT
           s.*,
           c.customer_code,
           c.full_name AS customer_name,
           c.phone AS customer_phone,
           st.full_name AS staff_name,
           (SELECT COALESCE(SUM(si.qty), 0) FROM sale_items si WHERE si.sale_id = s.sale_id) AS total_qty,
           (SELECT COUNT(*) FROM sale_items si WHERE si.sale_id = s.sale_id) AS line_count
         FROM sales s
         LEFT JOIN customers c ON c.customer_id = s.customer_id
         LEFT JOIN staff st ON st.staff_id = s.staff_id
         WHERE ${whereSql}
         ORDER BY s.sale_id DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, safeOffset]
      );

      res.json({
        success: true,
        receipts,
        summary: {
          total,
          net_sales_amount: Number(summary.net_sales_amount) || 0,
          voided_amount: Number(summary.voided_amount) || 0,
          voided_count: Number(summary.voided_count) || 0,
        },
        pagination: {
          total,
          page: safePage,
          limit,
          totalPages,
        },
      });
    } catch (err) {
      console.error('Receipts GET error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถดึงข้อมูลใบเสร็จได้' });
    }
  });

  // 2. ดูรายละเอียดใบเสร็จ (หัวบิล + ลูกค้า + พนักงาน + รายการสินค้า & ประกัน/SN)
  router.get('/api/receipts/:id', requireAuth, async (req, res) => {
    try {
      const saleId = parseInt(req.params.id, 10);
      if (!saleId || saleId <= 0) {
        return res.status(400).json({ success: false, message: 'รหัสใบเสร็จไม่ถูกต้อง' });
      }

      const [[receipt]] = await pool.query(
        `SELECT
           s.*,
           c.customer_code,
           c.full_name AS customer_name,
           c.phone AS customer_phone,
           c.line_id AS customer_line_id,
           c.address AS customer_address,
           st.full_name AS staff_name
         FROM sales s
         LEFT JOIN customers c ON c.customer_id = s.customer_id
         LEFT JOIN staff st ON st.staff_id = s.staff_id
         WHERE s.sale_id = ?`,
        [saleId]
      );

      if (!receipt) {
        return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลใบเสร็จนี้' });
      }

      const [items] = await pool.query(
        `SELECT
           si.*,
           pp.*,
           CASE
             WHEN si.warranty_expire_at IS NULL THEN 'no_warranty'
             WHEN si.warranty_expire_at >= NOW() THEN 'active'
             ELSE 'expired'
           END AS warranty_status
         FROM sale_items si
         LEFT JOIN products_parts pp ON pp.item_id = si.item_id
         WHERE si.sale_id = ?
         ORDER BY si.sale_item_id ASC`,
        [saleId]
      );

      res.json({
        success: true,
        receipt,
        items,
      });
    } catch (err) {
      console.error('Receipt detail GET error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถดึงรายละเอียดใบเสร็จได้' });
    }
  });

  // 3. ยกเลิกใบเสร็จ (เปลี่ยน sale_status เป็น 'voided' และเลือก 'restock' = คืนสต็อก หรือ 'write_off' = ตัดจ่าย)
  router.post('/api/receipts/:id/cancel', requireAuth, async (req, res) => {
    const saleId = parseInt(req.params.id, 10);
    const { action, reason = '' } = req.body || {};

    if (!saleId || saleId <= 0) {
      return res.status(400).json({ success: false, message: 'รหัสใบเสร็จไม่ถูกต้อง' });
    }

    if (!['restock', 'write_off'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "กรุณาเลือกรูปแบบการยกเลิก ('restock' = คืนสต็อก หรือ 'write_off' = ตัดจ่าย)",
      });
    }

    if (!String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'กรุณาระบุเหตุผลการยกเลิกใบเสร็จ',
      });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [[sale]] = await conn.query(
        `SELECT * FROM sales WHERE sale_id = ? FOR UPDATE`,
        [saleId]
      );

      if (!sale) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'ไม่พบใบเสร็จที่ต้องการยกเลิก' });
      }

      if (sale.sale_status === 'voided') {
        await conn.rollback();
        return res.status(409).json({ success: false, message: 'ใบเสร็จนี้ถูกยกเลิกไปแล้ว' });
      }

      const [items] = await conn.query(
        `SELECT sale_item_id, item_id, qty, unit_cost, unit_price, serial_number
         FROM sale_items
         WHERE sale_id = ?`,
        [saleId]
      );

      const staffId = req.user?.staff_id || req.session?.user?.staff_id || sale.staff_id || null;
      const cleanReason = String(reason).trim();

      for (const item of items) {
        const qty = Number(item.qty) || 0;
        if (!item.item_id || qty <= 0) continue;

        if (action === 'restock') {
          // คืนจำนวนกลับเข้า products_parts
          // *หมายเหตุ: เปลี่ยนชื่อคอลัมน์ stock_qty ให้ตรงกับตาราง products_parts ของคุณ (เช่น stock_qty หรือ qty_in_stock)
          await conn.query(
            `UPDATE products_parts
             SET stock_qty = stock_qty + ?
             WHERE item_id = ?`,
            [qty, item.item_id]
          );

          await conn.query(
            `INSERT INTO stock_movements (item_id, movement_type, qty_change, reference_no, staff_id, note)
             VALUES (?, 'in_return', ?, ?, ?, ?)`,
            [
              item.item_id,
              qty,
              sale.invoice_no,
              staffId,
              `ยกเลิกบิล ${sale.invoice_no} (คืนสต็อก)${item.serial_number ? ` [S/N: ${item.serial_number}]` : ''}: ${cleanReason}`,
            ]
          );
        } else if (action === 'write_off') {
          // ตัดจ่าย: ไม่บวกจำนวนกลับเข้าสต็อก แต่บันทึกเหตุผลตัดจ่ายใน stock_movements
          await conn.query(
            `INSERT INTO stock_movements (item_id, movement_type, qty_change, reference_no, staff_id, note)
             VALUES (?, 'write_off', 0, ?, ?, ?)`,
            [
              item.item_id,
              sale.invoice_no,
              staffId,
              `ยกเลิกบิล ${sale.invoice_no} (ตัดจ่าย ${qty} ชิ้น)${item.serial_number ? ` [S/N: ${item.serial_number}]` : ''}: ${cleanReason}`,
            ]
          );
        }
      }

      const actionLabel = action === 'restock' ? 'คืนสต็อก' : 'ตัดจ่าย';
      const voidNote = `[VOID/${actionLabel}] ${cleanReason}`;
      const nextNote = sale.note ? `${sale.note} | ${voidNote}` : voidNote;

      await conn.query(
        `UPDATE sales
         SET sale_status = 'voided',
             note = ?
         WHERE sale_id = ?`,
        [nextNote.slice(0, 255), saleId]
      );

      await conn.commit();

      res.json({
        success: true,
        message:
          action === 'restock'
            ? `ยกเลิกใบเสร็จ ${sale.invoice_no} และคืนสต็อกเรียบร้อยแล้ว`
            : `ยกเลิกใบเสร็จ ${sale.invoice_no} และบันทึกตัดจ่ายเรียบร้อยแล้ว`,
        data: {
          sale_id: saleId,
          invoice_no: sale.invoice_no,
          sale_status: 'voided',
          action,
          reason: cleanReason,
        },
      });
    } catch (err) {
      await conn.rollback();
      console.error('Receipt cancel error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถยกเลิกใบเสร็จได้' });
    } finally {
      conn.release();
    }
  });

  return router;
};