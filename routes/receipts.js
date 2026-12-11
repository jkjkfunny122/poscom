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
        customer_name = '',  // กรองเฉพาะชื่อลูกค้า
        date = '',           // กรองวันเดียว YYYY-MM-DD (ถ้าไม่ได้ส่ง start_date / end_date)
        status = '',         // 'completed' หรือ 'voided'
        payment_method = '', // 'cash', 'transfer', 'qr_promptpay', 'credit_card' (รองรับคั่นด้วย ,)
        payment_type = '',   // alias ของ payment_method
        start_date = '',     // YYYY-MM-DD
        end_date = '',       // YYYY-MM-DD
      } = req.query;

      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));

      const conditions = ['1=1'];
      const params = [];

      if (String(search).trim()) {
        conditions.push(
          `(s.invoice_no LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR c.customer_code LIKE ?
            OR EXISTS (SELECT 1 FROM sale_items si WHERE si.sale_id = s.sale_id AND si.serial_number LIKE ?)
            OR EXISTS (SELECT 1 FROM repair_orders ro WHERE ro.receipt_no = s.invoice_no AND ro.repair_no LIKE ?))`
        );
        const kw = `%${String(search).trim()}%`;
        params.push(kw, kw, kw, kw, kw, kw);
      }

      // กรองเฉพาะชื่อลูกค้า
      if (String(customer_name).trim()) {
        conditions.push('c.full_name LIKE ?');
        params.push(`%${String(customer_name).trim()}%`);
      }

      if (String(status).trim()) {
        conditions.push('s.sale_status = ?');
        params.push(String(status).trim());
      }

      // กรองประเภทการจ่ายเงิน (รองรับค่าเดียว หรือหลายค่าคั่นด้วย comma)
      const ALLOWED_PAYMENT_METHODS = ['cash', 'transfer', 'qr_promptpay', 'credit_card'];
      const rawPayment = String(payment_method || payment_type || '').trim();
      if (rawPayment) {
        const methods = rawPayment
          .split(',')
          .map((m) => m.trim().toLowerCase())
          .filter((m) => ALLOWED_PAYMENT_METHODS.includes(m));

        if (methods.length === 1) {
          conditions.push('s.payment_method = ?');
          params.push(methods[0]);
        } else if (methods.length > 1) {
          conditions.push(`s.payment_method IN (${methods.map(() => '?').join(', ')})`);
          params.push(...methods);
        } else {
          // ส่งค่าที่ไม่ตรงกับ ENUM ใดๆ เลย -> คืนรายการว่าง
          conditions.push('1=0');
        }
      }

      // กรองตามวันที่ (รองรับ start_date, end_date หรือ date วันเดียว)
      const isValidDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v).trim());
      const effectiveStartDate = isValidDate(start_date)
        ? String(start_date).trim()
        : (isValidDate(date) ? String(date).trim() : '');
      const effectiveEndDate = isValidDate(end_date)
        ? String(end_date).trim()
        : (isValidDate(date) ? String(date).trim() : '');

      if (effectiveStartDate) {
        conditions.push('DATE(s.sale_date) >= ?');
        params.push(effectiveStartDate);
      }

      if (effectiveEndDate) {
        conditions.push('DATE(s.sale_date) <= ?');
        params.push(effectiveEndDate);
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

  // 2. ดูรายละเอียดใบเสร็จ (หัวบิล + ลูกค้า + พนักงาน + รายการสินค้า & ใบงานซ่อมรวมใน items)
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

      const [saleItems] = await pool.query(
        `SELECT
           si.*,
           pp.sku,
           pp.item_name,
           pp.item_type AS product_item_type,
           pp.brand,
           pp.model_spec,
           'product' AS item_type,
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

      const receiptKeys = Array.from(
        new Set([String(saleId), receipt.invoice_no].filter(Boolean))
      );

      const [repairRows] = await pool.query(
        `SELECT
           ro.repair_id,
           ro.repair_no,
           ro.receipt_no,
           ro.serial_number,
           ro.net_total,
           ro.warranty_days,
           ro.warranty_expire_at,
           CASE
             WHEN ro.warranty_expire_at IS NULL THEN 'no_warranty'
             WHEN ro.warranty_expire_at >= NOW() THEN 'active'
             ELSE 'expired'
           END AS warranty_status
         FROM repair_orders ro
         WHERE ro.receipt_no = ?
         ORDER BY ro.repair_id ASC`,
        [saleId]
      );

      const repairItems = repairRows.map((ro) => {
        const netTotal = Number(ro.net_total) || 0;
        return {
          item_type: 'repair',
          repair_id: ro.repair_id,
          repair_no: ro.repair_no,
          receipt_no: ro.receipt_no,
          item_name: 'ค่าบริการซ่อมรหัส ' + ro.repair_no,
          qty: 1,
          unit_price: netTotal,
          subtotal: netTotal,
          serial_number: ro.serial_number,
          warranty_days: ro.warranty_days,
          warranty_expire_at: ro.warranty_expire_at,
          warranty_status: ro.warranty_status,
        };
      });

      const items = [...saleItems, ...repairItems];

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

  // 3. ยกเลิกใบเสร็จ (เปลี่ยน sale_status เป็น 'voided', ล้างเลขใบเสร็จใน repair_orders และเลือก 'restock' = คืนสต็อก หรือ 'write_off' = ตัดจ่าย)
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
      `SELECT si.sale_item_id,
              si.item_id,
              si.lot_id,
              si.qty,
              si.unit_cost,
              si.unit_price,
              si.serial_number,
              (
                SELECT sm.lot_id
                FROM stock_movements sm
                WHERE sm.item_id = si.item_id
                  AND sm.reference_no = ?
                  AND sm.movement_type = 'out_sale'
                  AND sm.lot_id IS NOT NULL
                ORDER BY sm.movement_id ASC
                LIMIT 1
              ) AS movement_lot_id
       FROM sale_items si
       WHERE si.sale_id = ?`,
      [sale.invoice_no, saleId]
    );

    const staffId = req.user?.staff_id || req.session?.user?.staff_id || sale.staff_id || null;
    const cleanReason = String(reason).trim();

    for (const item of items) {
      const qty = Number(item.qty) || 0;
      if (!item.item_id || qty <= 0) continue;

      const resolvedLotId = item.lot_id || item.movement_lot_id || null;

      if (action === 'restock') {
        if (resolvedLotId) {
          const [[lot]] = await conn.query(
            `SELECT lot_id FROM product_lots WHERE lot_id = ? FOR UPDATE`,
            [resolvedLotId]
          );
          if (lot) {
            await conn.query(
              `UPDATE product_lots SET quantity = quantity + ? WHERE lot_id = ?`,
              [qty, resolvedLotId]
            );
          }
        }

        await conn.query(
          `INSERT INTO stock_movements (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
           VALUES (?, ?, 'in_return', ?, ?, ?, ?)`,
          [
            item.item_id,
            resolvedLotId,
            qty,
            sale.invoice_no,
            staffId,
            `ยกเลิกบิล ${sale.invoice_no} (คืนสต็อก)${resolvedLotId ? ` [LOT-${resolvedLotId}]` : ''}${item.serial_number ? ` [S/N: ${item.serial_number}]` : ''}: ${cleanReason}`,
          ]
        );
      } else if (action === 'write_off') {
        await conn.query(
          `INSERT INTO stock_movements (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
           VALUES (?, ?, 'adjust', ?, ?, ?, ?)`,
          [
            item.item_id,
            resolvedLotId,
            -qty,
            sale.invoice_no,
            staffId,
            `ตัดจ่ายสินค้าออกจากล็อต - ยกเลิกบิล ${sale.invoice_no} (${qty} ชิ้น)${resolvedLotId ? ` [LOT-${resolvedLotId}]` : ''}${item.serial_number ? ` [S/N: ${item.serial_number}]` : ''}: ${cleanReason}`,
          ]
        );
      }
    }

    // ล้างเลขใบเสร็จที่ผูกกับใบงานซ่อม (รองรับทั้งกรณีเก็บ sale_id หรือ invoice_no)
    const [unlinkedRepairs] = await conn.query(
      `UPDATE repair_orders
       SET receipt_no = NULL,
           payment_status = 'unpaid'
       WHERE receipt_no IN (?, ?)`,
      [String(saleId), sale.invoice_no]
    );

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
        unlinked_repairs: unlinkedRepairs.affectedRows || 0,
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