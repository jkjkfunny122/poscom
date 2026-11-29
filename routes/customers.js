'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== CUSTOMERS API ====================
  // router.get('/api/customers', requireAuth, async (req, res) => {
  //   try {
  //     const { search = '' } = req.query;
  //     const conditions = ['1=1'];
  //     const params = [];

  //     if (search.trim()) {
  //       conditions.push('(c.customer_code LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR c.line_id LIKE ?)');
  //       const kw = `%${search.trim()}%`;
  //       params.push(kw, kw, kw, kw);
  //     }

  //     const [customers] = await pool.query(
  //       `SELECT c.*,
  //               COALESCE((SELECT SUM(s.grand_total) FROM sales s WHERE s.customer_id = c.customer_id AND s.sale_status = 'completed'), 0) +
  //               COALESCE((SELECT SUM(r.net_total) FROM repair_orders r WHERE r.customer_id = c.customer_id AND r.payment_status = 'paid'), 0) AS total_spent
  //        FROM customers c
  //        WHERE ${conditions.join(' AND ')}
  //        ORDER BY c.customer_id DESC`,
  //       params
  //     );

  //     res.json({ success: true, customers });
  //   } catch (err) {
  //     console.error('Customers GET error:', err);
  //     res.status(500).json({ success: false, message: 'ไม่สามารถดึงข้อมูลลูกค้าได้' });
  //   }
  // });

  router.get('/api/customers', requireAuth, async (req, res) => {
    try {
      const { search = '' } = req.query;
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
      const offset = (page - 1) * limit;

      const conditions = ['1=1'];
      const params = [];

      if (search.trim()) {
        conditions.push('(c.customer_code LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR c.line_id LIKE ?)');
        const kw = `%${search.trim()}%`;
        params.push(kw, kw, kw, kw);
      }

      const whereSql = conditions.join(' AND ');

      const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM customers c
         WHERE ${whereSql}`,
        params
      );

      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const safeOffset = (safePage - 1) * limit;

      const [customers] = await pool.query(
        `SELECT c.*,
                COALESCE((SELECT SUM(s.grand_total) FROM sales s WHERE s.customer_id = c.customer_id AND s.sale_status = 'completed'), 0) +
                COALESCE((SELECT SUM(r.net_total) FROM repair_orders r WHERE r.customer_id = c.customer_id AND r.payment_status = 'paid'), 0) AS total_spent
         FROM customers c
         WHERE ${whereSql}
         ORDER BY c.customer_id DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, safeOffset]
      );

      res.json({
        success: true,
        customers,
        pagination: {
          total,
          page: safePage,
          limit,
          totalPages,
        },
      });
    } catch (err) {
      console.error('Customers GET error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถดึงข้อมูลลูกค้าได้' });
    }
  });

  router.post('/api/customers', requireAuth, async (req, res) => {
    try {
      const { customer_code, full_name, phone, line_id = '', email = '', address = '', tax_id = '', note = '' } = req.body;
      if (!customer_code || !full_name || !phone) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกรหัสลูกค้า ชื่อ-นามสกุล และเบอร์โทรศัพท์' });
      }

      const [result] = await pool.query(
        `INSERT INTO customers (customer_code, full_name, phone, line_id, email, address, tax_id, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          customer_code.trim(),
          full_name.trim(),
          phone.trim(),
          line_id.trim() || null,
          email.trim() || null,
          address.trim() || null,
          tax_id.trim() || null,
          note.trim() || null,
        ]
      );

      res.status(201).json({ success: true, message: 'เพิ่มลูกค้าใหม่เรียบร้อยแล้ว', customer_id: result.insertId });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ success: false, message: 'รหัสลูกค้านี้มีอยู่ในระบบแล้ว' });
      }
      console.error('Customers POST error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถเพิ่มลูกค้าได้' });
    }
  });

  router.put('/api/customers/:id', requireAuth, async (req, res) => {
    try {
      const customerId = Number(req.params.id);
      const { customer_code, full_name, phone, line_id = '', email = '', address = '', tax_id = '', note = '' } = req.body;

      await pool.query(
        `UPDATE customers
         SET customer_code = ?, full_name = ?, phone = ?, line_id = ?, email = ?, address = ?, tax_id = ?, note = ?
         WHERE customer_id = ?`,
        [
          customer_code.trim(),
          full_name.trim(),
          phone.trim(),
          line_id.trim() || null,
          email.trim() || null,
          address.trim() || null,
          tax_id.trim() || null,
          note.trim() || null,
          customerId,
        ]
      );

      res.json({ success: true, message: 'อัปเดตข้อมูลสมาชิกเรียบร้อยแล้ว' });
    } catch (err) {
      console.error('Customers PUT error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถแก้ไขข้อมูลสมาชิกได้' });
    }
  });

  router.get('/api/customers/:id/history', requireAuth, async (req, res) => {
    try {
      const customerId = Number(req.params.id);

      const [sales] = await pool.query(
        `SELECT sale_id AS id, invoice_no AS ref_no, DATE_FORMAT(sale_date, '%Y-%m-%d') AS date,
                'purchase' AS type, CONCAT('ใบเสร็จซื้อสินค้า #', invoice_no) AS detail,
                grand_total AS amount, 'สำเร็จ' AS status
         FROM sales
         WHERE customer_id = ? AND sale_status = 'completed'`,
        [customerId]
      );

      const [repairs] = await pool.query(
        `SELECT repair_id AS id, repair_no AS ref_no, DATE_FORMAT(received_at, '%Y-%m-%d') AS date,
                CASE WHEN is_warranty_claim = 1 THEN 'warranty' ELSE 'repair' END AS type,
                CONCAT('[', repair_no, '] ', device_type, ' ', COALESCE(device_model, ''), ' - ', symptom_reported) AS detail,
                net_total AS amount,
                CASE status
                  WHEN 'delivered' THEN 'ส่งมอบแล้ว'
                  WHEN 'completed' THEN 'ซ่อมเสร็จแล้ว'
                  WHEN 'cancelled' THEN 'ยกเลิก'
                  ELSE 'กำลังดำเนินการ'
                END AS status
         FROM repair_orders
         WHERE customer_id = ?`,
        [customerId]
      );

      const history = [...sales, ...repairs].sort((a, b) => (a.date < b.date ? 1 : -1));
      res.json({ success: true, history });
    } catch (err) {
      console.error('Customer history error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถดึงประวัติสมาชิกได้' });
    }
  });

  // ==================== DELETE CUSTOMER ====================
  router.delete('/api/customers/:id', requireAuth, async (req, res) => {
    const customerId = Number(req.params.id);
    try {
      const [result] = await pool.query('DELETE FROM customers WHERE customer_id = ?', [customerId]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลสมาชิก' });
      }
      return res.json({ success: true, message: 'ลบข้อมูลสมาชิกเรียบร้อยแล้ว' });
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(400).json({
          success: false,
          message: 'ไม่สามารถลบถาวรได้ เนื่องจากสมาชิกนี้มีประวัติการซื้อสินค้าหรือใบงานซ่อมในระบบ',
        });
      }
      console.error('Delete customer error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถลบข้อมูลสมาชิกได้' });
    }
  });





  return router;
};
