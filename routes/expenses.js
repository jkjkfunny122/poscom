'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  function parseAmount(value) {
    const amountText = String(value ?? '').trim();
    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(amountText) || Number(amountText) <= 0) {
      return null;
    }
    return amountText;
  }

  function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsedDate = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value;
  }

  function getEntryInput(body) {
    const amount = parseAmount(body?.amount);
    const reason = String(body?.reason || '').trim();

    if (!amount) {
      return { error: 'กรุณาระบุจำนวนเงินมากกว่า 0 และไม่เกินทศนิยม 2 ตำแหน่ง' };
    }
    if (!reason || reason.length > 500) {
      return { error: 'กรุณาระบุเหตุผลไม่เกิน 500 ตัวอักษร' };
    }
    return { amount, reason };
  }

  router.get('/api/expenses', requireAuth, requireAdmin, async (req, res) => {
    try {
      const date = String(req.query.date || '');
      if (!isValidDate(date)) {
        return res.status(400).json({ success: false, message: 'วันที่ไม่ถูกต้อง' });
      }

      const startOfDay = `${date} 00:00:00`;
      const [entries] = await pool.query(
        `SELECT e.expense_id, e.amount, e.reason, e.created_at, e.updated_at,
                creator.full_name AS created_by_name,
                editor.full_name AS updated_by_name
         FROM expense_entries e
         JOIN staff creator ON creator.staff_id = e.created_by
         LEFT JOIN staff editor ON editor.staff_id = e.updated_by
         WHERE e.created_at >= ? AND e.created_at < DATE_ADD(?, INTERVAL 1 DAY)
         ORDER BY e.expense_id DESC`,
        [startOfDay, startOfDay]
      );
      const [[summary]] = await pool.query(
        `SELECT COUNT(*) AS entry_count, COALESCE(SUM(amount), 0) AS total_amount
         FROM expense_entries
         WHERE created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)`,
        [startOfDay, startOfDay]
      );

      return res.json({ success: true, entries, summary });
    } catch (err) {
      console.error('GET /api/expenses error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถโหลดรายการรายจ่ายได้' });
    }
  });

  router.post('/api/expenses', requireAuth, requireAdmin, async (req, res) => {
    const input = getEntryInput(req.body);
    if (input.error) {
      return res.status(400).json({ success: false, message: input.error });
    }

    try {
      const [result] = await pool.query(
        'INSERT INTO expense_entries (amount, reason, created_by) VALUES (?, ?, ?)',
        [input.amount, input.reason, req.session.user.staff_id]
      );
      return res.status(201).json({
        success: true,
        expense_id: result.insertId,
        message: 'บันทึกรายจ่ายเรียบร้อยแล้ว',
      });
    } catch (err) {
      console.error('POST /api/expenses error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถบันทึกรายจ่ายได้' });
    }
  });

  router.put('/api/expenses/:id', requireAuth, requireAdmin, async (req, res) => {
    const expenseIdText = String(req.params.id);
    const expenseId = Number(expenseIdText);
    const input = getEntryInput(req.body);
    if (!/^\d+$/.test(expenseIdText) || !Number.isSafeInteger(expenseId) || expenseId <= 0) {
      return res.status(400).json({ success: false, message: 'รหัสรายการไม่ถูกต้อง' });
    }
    if (input.error) {
      return res.status(400).json({ success: false, message: input.error });
    }

    try {
      const [[existing]] = await pool.query(
        'SELECT expense_id FROM expense_entries WHERE expense_id = ? LIMIT 1',
        [expenseId]
      );
      if (!existing) {
        return res.status(404).json({ success: false, message: 'ไม่พบรายการรายจ่ายที่ต้องการแก้ไข' });
      }

      await pool.query(
        `UPDATE expense_entries
         SET amount = ?, reason = ?, updated_by = ?
         WHERE expense_id = ?`,
        [input.amount, input.reason, req.session.user.staff_id, expenseId]
      );
      return res.json({ success: true, message: 'แก้ไขรายการรายจ่ายเรียบร้อยแล้ว' });
    } catch (err) {
      console.error('PUT /api/expenses/:id error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถแก้ไขรายการรายจ่ายได้' });
    }
  });

  return router;
};
