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

  function addOneMonth(value) {
    const [year, month, day] = value.split('-').map(Number);
    const nextMonth = new Date(Date.UTC(year, month, 1));
    const lastDay = new Date(Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 0)).getUTCDate();
    const maxDay = Math.min(day, lastDay);
    return `${nextMonth.getUTCFullYear()}-${String(nextMonth.getUTCMonth() + 1).padStart(2, '0')}-${String(maxDay).padStart(2, '0')}`;
  }

  router.get('/api/finance/movements', requireAuth, requireAdmin, async (req, res) => {
    try {
      const legacyDate = String(req.query.date || '');
      const dateFrom = String(req.query.date_from || legacyDate);
      const dateTo = String(req.query.date_to || legacyDate);
      if (!isValidDate(dateFrom) || !isValidDate(dateTo)) {
        return res.status(400).json({ success: false, message: 'วันที่ไม่ถูกต้อง' });
      }
      if (dateFrom > dateTo) {
        return res.status(400).json({ success: false, message: 'วันที่เริ่มต้นต้องไม่อยู่หลังวันที่สิ้นสุด' });
      }
      if (dateTo > addOneMonth(dateFrom)) {
        return res.status(400).json({ success: false, message: 'เลือกช่วงวันที่ได้ไม่เกิน 1 เดือน' });
      }

      const movementTypes = ['income', 'expense'];
      const type = typeof req.query.type === 'string' ? req.query.type : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const exportAll = req.query.export === '1';
      if (type && !movementTypes.includes(type)) {
        return res.status(400).json({ success: false, message: 'ประเภทการเคลื่อนไหวไม่ถูกต้อง' });
      }
      if (search.length > 100) {
        return res.status(400).json({ success: false, message: 'คำค้นหาต้องมีความยาวไม่เกิน 100 ตัวอักษร' });
      }

      const dateFromStart = `${dateFrom} 00:00:00`;
      const movementUnion = `(
        SELECT _utf8mb4'income' COLLATE utf8mb4_unicode_ci AS type,
               s.sale_date AS created_at,
               s.invoice_no COLLATE utf8mb4_unicode_ci AS reference_no,
               COALESCE(s.note, _utf8mb4'ยอดขายจากหน้าร้าน' COLLATE utf8mb4_unicode_ci)
                 COLLATE utf8mb4_unicode_ci AS description,
               s.grand_total AS amount,
               CAST(s.payment_method AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS payment_method,
               st.full_name COLLATE utf8mb4_unicode_ci AS staff_name,
               s.sale_id AS movement_id,
               CAST(NULL AS UNSIGNED) AS expense_id,
               CAST(NULL AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS updated_by_name,
               CAST(NULL AS DATETIME) AS updated_at
        FROM sales s
        LEFT JOIN staff st ON st.staff_id = s.staff_id
        WHERE s.sale_status = 'completed'
          AND s.sale_date >= ? AND s.sale_date < DATE_ADD(?, INTERVAL 1 DAY)
          AND NOT EXISTS (
            SELECT 1 FROM finance_hidden_movements h
            WHERE h.movement_type = 'income' AND h.movement_id = s.sale_id
          )
        UNION ALL
        SELECT _utf8mb4'expense' COLLATE utf8mb4_unicode_ci AS type,
               e.created_at,
               CONCAT(_utf8mb4'EXP-' COLLATE utf8mb4_unicode_ci, e.expense_id)
                 COLLATE utf8mb4_unicode_ci AS reference_no,
               e.reason COLLATE utf8mb4_unicode_ci AS description,
               e.amount,
               CAST(NULL AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS payment_method,
               creator.full_name COLLATE utf8mb4_unicode_ci AS staff_name,
               e.expense_id AS movement_id,
               e.expense_id,
               editor.full_name COLLATE utf8mb4_unicode_ci AS updated_by_name,
               e.updated_at
        FROM expense_entries e
        JOIN staff creator ON creator.staff_id = e.created_by
        LEFT JOIN staff editor ON editor.staff_id = e.updated_by
        WHERE e.created_at >= ? AND e.created_at < DATE_ADD(?, INTERVAL 1 DAY)
          AND NOT EXISTS (
            SELECT 1 FROM finance_hidden_movements h
            WHERE h.movement_type = 'expense' AND h.movement_id = e.expense_id
          )
      )`;
      const filters = [];
      const filterParams = [];
      if (type) {
        filters.push('type = ?');
        filterParams.push(type);
      }
      if (search) {
        filters.push(`(
          reference_no LIKE ? OR description LIKE ? OR staff_name LIKE ? OR payment_method LIKE ?
          OR CASE WHEN type = _utf8mb4'income' COLLATE utf8mb4_unicode_ci
                  THEN _utf8mb4'รายรับ / ขาย' COLLATE utf8mb4_unicode_ci
                  ELSE _utf8mb4'รายจ่าย' COLLATE utf8mb4_unicode_ci END LIKE ?
        )`);
        const keyword = `%${search}%`;
        filterParams.push(keyword, keyword, keyword, keyword, keyword);
      }
      const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
      const dateParams = [dateFromStart, dateTo, dateFromStart, dateTo];
      const [[filteredCount]] = await pool.query(
        `SELECT COUNT(*) AS total_items
         FROM ${movementUnion} finance_movement
         ${whereClause}`,
        [...dateParams, ...filterParams]
      );

      const pageSize = 20;
      const totalItems = Number(filteredCount.total_items || 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const page = Math.min(requestedPage, totalPages);
      const offset = (page - 1) * pageSize;
      const paginationSql = exportAll ? '' : 'LIMIT ? OFFSET ?';
      const movementsParams = exportAll
        ? [...dateParams, ...filterParams]
        : [...dateParams, ...filterParams, pageSize, offset];
      const [movements] = await pool.query(
        `SELECT type, created_at, reference_no, description, amount, payment_method,
                staff_name, movement_id, expense_id, updated_by_name, updated_at
         FROM ${movementUnion} finance_movement
         ${whereClause}
         ORDER BY created_at DESC, reference_no DESC
         ${paginationSql}`,
        movementsParams
      );
      const [[summary]] = await pool.query(
        `SELECT
           (SELECT COALESCE(SUM(s.grand_total), 0)
            FROM sales s
            WHERE s.sale_status = 'completed'
              AND NOT EXISTS (SELECT 1 FROM finance_hidden_movements h
                              WHERE h.movement_type = 'income' AND h.movement_id = s.sale_id)
              AND s.sale_date >= ? AND s.sale_date < DATE_ADD(?, INTERVAL 1 DAY)) AS revenue_amount,
           (SELECT COUNT(*)
            FROM sales s
            WHERE s.sale_status = 'completed'
              AND NOT EXISTS (SELECT 1 FROM finance_hidden_movements h
                              WHERE h.movement_type = 'income' AND h.movement_id = s.sale_id)
              AND s.sale_date >= ? AND s.sale_date < DATE_ADD(?, INTERVAL 1 DAY)) AS revenue_count,
           (SELECT COALESCE(SUM(e.amount), 0)
            FROM expense_entries e
            WHERE NOT EXISTS (SELECT 1 FROM finance_hidden_movements h
                              WHERE h.movement_type = 'expense' AND h.movement_id = e.expense_id)
              AND e.created_at >= ? AND e.created_at < DATE_ADD(?, INTERVAL 1 DAY)) AS expense_amount,
           (SELECT COUNT(*)
            FROM expense_entries e
            WHERE NOT EXISTS (SELECT 1 FROM finance_hidden_movements h
                              WHERE h.movement_type = 'expense' AND h.movement_id = e.expense_id)
              AND e.created_at >= ? AND e.created_at < DATE_ADD(?, INTERVAL 1 DAY)) AS expense_count`,
        [
          dateFromStart, dateTo,
          dateFromStart, dateTo,
          dateFromStart, dateTo,
          dateFromStart, dateTo,
        ]
      );

      const revenueAmount = Number(summary.revenue_amount || 0);
      const expenseAmount = Number(summary.expense_amount || 0);
      return res.json({
        success: true,
        movements,
        summary: {
          revenue_amount: revenueAmount,
          revenue_count: Number(summary.revenue_count || 0),
          expense_amount: expenseAmount,
          expense_count: Number(summary.expense_count || 0),
          net_amount: revenueAmount - expenseAmount,
          movement_count: Number(summary.revenue_count || 0) + Number(summary.expense_count || 0),
        },
        pagination: {
          page: exportAll ? 1 : page,
          page_size: exportAll ? movements.length : pageSize,
          total_items: totalItems,
          total_pages: exportAll ? 1 : totalPages,
        },
      });
    } catch (err) {
      console.error('GET /api/finance/movements error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถโหลดรายการเคลื่อนไหวทางการเงินได้' });
    }
  });

  router.delete('/api/finance/movements/:type/:id', requireAuth, requireAdmin, async (req, res) => {
    const { type, id } = req.params;
    const movementId = Number(id);
    if (!['income', 'expense'].includes(type) || !/^\d+$/.test(id)
        || !Number.isSafeInteger(movementId) || movementId <= 0) {
      return res.status(400).json({ success: false, message: 'ประเภทหรือรหัสรายการไม่ถูกต้อง' });
    }

    const source = type === 'income'
      ? "SELECT sale_id AS movement_id FROM sales WHERE sale_id = ? AND sale_status = 'completed'"
      : 'SELECT expense_id AS movement_id FROM expense_entries WHERE expense_id = ?';
    try {
      const [result] = await pool.query(
        `INSERT INTO finance_hidden_movements (movement_type, movement_id, hidden_by)
         SELECT ?, source.movement_id, ? FROM (${source}) AS source`,
        [type, req.session.user.staff_id, movementId]
      );
      if (!result.affectedRows) {
        return res.status(404).json({ success: false, message: 'ไม่พบรายการที่ต้องการซ่อน' });
      }
      return res.json({ success: true, message: 'ซ่อนรายการจากหน้าการเงินเรียบร้อยแล้ว' });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ success: false, message: 'รายการถูกซ่อนไปแล้ว' });
      }
      console.error('DELETE /api/finance/movements error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถซ่อนรายการได้' });
    }
  });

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
