'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== WARRANTY API ====================
  router.get('/api/warranties', requireAuth, async (req, res) => {
    try {
      const {
        page = '1',
        limit = '10',
        status = 'all',
        search = '',
      } = req.query;

      const [rows] = await pool.query(
        `SELECT v.*, r.symptom_reported, r.diagnosis_detail, r.net_total, r.payment_status, r.is_warranty_claim
         FROM vw_repair_warranty_check v
         JOIN repair_orders r ON v.repair_id = r.repair_id
         WHERE r.status IN ('completed', 'delivered')
         ORDER BY v.repair_id DESC`
      );

      const classifyWarranty = (w) => {
        if (!w.delivered_at) return 'pending';
        if (w.warranty_status === 'อยู่ในประกัน') return 'active';
        return 'expired';
      };

      const counts = {
        all: rows.length,
        pending: 0,
        active: 0,
        expired: 0,
      };

      for (const row of rows) {
        const cls = classifyWarranty(row);
        counts[cls] += 1;
      }

      const normalizedStatus = ['all', 'pending', 'active', 'expired'].includes(status)
        ? status
        : 'all';
      const kw = String(search || '').trim().toLowerCase();

      const filtered = rows.filter((w) => {
        const cls = classifyWarranty(w);
        if (normalizedStatus !== 'all' && cls !== normalizedStatus) return false;
        if (kw) {
          const hay = [
            w.repair_no,
            w.customer_name,
            w.customer_phone,
            w.device_type,
            w.device_brand,
            w.device_model,
            w.serial_number,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      });

      const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
      const totalItems = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / parsedLimit));
      const safePage = Math.min(Math.max(1, parseInt(page, 10) || 1), totalPages);
      const startIdx = (safePage - 1) * parsedLimit;
      const pagedWarranties = filtered.slice(startIdx, startIdx + parsedLimit);

      res.json({
        success: true,
        warranties: pagedWarranties,
        counts,
        pagination: {
          page: safePage,
          limit: parsedLimit,
          totalItems,
          totalPages,
        },
      });
    } catch (err) {
      console.error('Warranties GET error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถดึงข้อมูลการรับประกันได้' });
    }
  });

  // ส่งมอบเครื่องให้ลูกค้า (ตั้งค่า delivered_at = NOW() เพื่อเริ่มนับวันรับประกันอัตโนมัติ)
  router.post('/api/warranties/:id/deliver', requireAuth, async (req, res) => {
    try {
      const repairId = Number(req.params.id);
      const [[repair]] = await pool.query('SELECT repair_id, repair_no, delivered_at FROM repair_orders WHERE repair_id = ?', [repairId]);
      if (!repair) return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อม' });

      await pool.query(
        `UPDATE repair_orders
         SET status = 'delivered',
             delivered_at = COALESCE(delivered_at, NOW()),
             repaired_at = COALESCE(repaired_at, NOW())
         WHERE repair_id = ?`,
        [repairId]
      );
      res.json({ success: true, message: `ส่งมอบเครื่องใบงาน ${repair.repair_no} และเริ่มนับวันรับประกันแล้ว` });
    } catch (err) {
      console.error('Deliver repair error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถส่งมอบเครื่องได้' });
    }
  });

  // เปิดใบงานเคลมประกันจากใบงานเดิม
  router.post('/api/warranties/:id/claim', requireAuth, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const parentId = Number(req.params.id);
      const { symptom_reported = 'เคลมประกันอาการเดิม' } = req.body;

      await conn.beginTransaction();
      const [[parent]] = await conn.query('SELECT * FROM repair_orders WHERE repair_id = ?', [parentId]);
      if (!parent) throw new Error('ไม่พบใบงานต้นทาง');

      const now = new Date();
      const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      const [[lastRep]] = await conn.query(
        'SELECT repair_no FROM repair_orders WHERE repair_no LIKE ? ORDER BY repair_id DESC LIMIT 1',
        [`REP-${ym}-%`]
      );
      let repSeq = 1;
      if (lastRep && lastRep.repair_no) {
        const m = lastRep.repair_no.match(/(\d+)$/);
        if (m) repSeq = parseInt(m[1], 10) + 1;
      }
      const claimNo = `REP-${ym}-${String(repSeq).padStart(4, '0')}`;

      await conn.query(
        `INSERT INTO repair_orders
         (repair_no, customer_id, technician_id, device_type, device_brand, device_model, serial_number, symptom_reported, status, warranty_days, is_warranty_claim, parent_repair_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'received', ?, 1, ?)`,
        [
          claimNo,
          parent.customer_id,
          req.session.user.staff_id,
          parent.device_type,
          parent.device_brand,
          parent.device_model,
          parent.serial_number,
          `[เคลมจาก ${parent.repair_no}] ${symptom_reported}`,
          parent.warranty_days,
          parent.repair_id,
        ]
      );

      await conn.commit();
      res.status(201).json({ success: true, message: `เปิดใบงานเคลมเลขที่ ${claimNo} เรียบร้อยแล้ว`, repair_no: claimNo });
    } catch (err) {
      await conn.rollback();
      console.error('Claim warranty error:', err);
      res.status(400).json({ success: false, message: err.message || 'ไม่สามารถเปิดใบงานเคลมได้' });
    } finally {
      conn.release();
    }
  });



  return router;
};
