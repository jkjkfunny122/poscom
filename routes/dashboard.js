'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== DASHBOARD API ====================
  router.get('/api/dashboard', requireAuth, requireAdmin, async (req, res) => {
    try {
      const period = ['day', 'month', 'year'].includes(req.query.period) ? req.query.period : 'day';

      // 1. ยอดขายวันนี้ (บิลขาย + งานซ่อมที่ชำระเงินวันนี้)
      const [[todaySalesRow]] = await pool.query(
        `SELECT COALESCE(SUM(grand_total), 0) AS total
         FROM sales
         WHERE sale_status = 'completed' AND DATE(sale_date) = CURDATE()`
      );
      const [[todayRepairPaidRow]] = await pool.query(
        `SELECT COALESCE(SUM(net_total), 0) AS total
         FROM repair_orders
         WHERE payment_status = 'paid' AND DATE(updated_at) = CURDATE()`
      );
      const todayRevenue = Number(todaySalesRow.total) + Number(todayRepairPaidRow.total);

      // 2. กำไรสุทธิวันนี้
      const [[todaySaleProfitRow]] = await pool.query(
        `SELECT COALESCE(SUM((si.unit_price - si.unit_cost) * si.qty), 0) - COALESCE(SUM(DISTINCT s.discount_amount), 0) AS profit
         FROM sales s
         JOIN sale_items si ON s.sale_id = si.sale_id
         WHERE s.sale_status = 'completed' AND DATE(s.sale_date) = CURDATE()`
      );
      const [[todayRepairProfitRow]] = await pool.query(
        `SELECT COALESCE(SUM(r.labor_cost - r.discount_amount), 0) +
                COALESCE((SELECT SUM((rp.unit_price - rp.unit_cost) * rp.qty)
                          FROM repair_parts rp
                          JOIN repair_orders r2 ON rp.repair_id = r2.repair_id
                          WHERE r2.payment_status = 'paid' AND DATE(r2.updated_at) = CURDATE()), 0) AS profit
         FROM repair_orders r
         WHERE r.payment_status = 'paid' AND DATE(r.updated_at) = CURDATE()`
      );
      const todayProfit = Number(todaySaleProfitRow.profit) + Number(todayRepairProfitRow.profit);

      // 3. งานซ่อมค้าง
      const [[pendingRepairsRow]] = await pool.query(
        `SELECT
           COUNT(*) AS total_pending,
           SUM(CASE WHEN status = 'waiting_parts' THEN 1 ELSE 0 END) AS waiting_parts
         FROM repair_orders
         WHERE status NOT IN ('delivered', 'cancelled')`
      );

      // 4. สินค้า/อะไหล่ใกล้หมด
      const [[lowStockRow]] = await pool.query(
        `SELECT COUNT(*) AS low_count
         FROM products_parts
         WHERE is_active = 1 AND stock_qty <= min_stock_alert`
      );

      // 5. กราฟแนวโน้มยอดขาย
      let chartLabels = [];
      let chartValues = [];
      if (period === 'day') {
        const [rows] = await pool.query(
          `SELECT DATE_FORMAT(d.dt, '%d/%m') AS label,
                  COALESCE(SUM(s.grand_total), 0) AS total
           FROM (
             SELECT CURDATE() - INTERVAL 6 DAY AS dt UNION ALL
             SELECT CURDATE() - INTERVAL 5 DAY UNION ALL
             SELECT CURDATE() - INTERVAL 4 DAY UNION ALL
             SELECT CURDATE() - INTERVAL 3 DAY UNION ALL
             SELECT CURDATE() - INTERVAL 2 DAY UNION ALL
             SELECT CURDATE() - INTERVAL 1 DAY UNION ALL
             SELECT CURDATE()
           ) d
           LEFT JOIN sales s ON DATE(s.sale_date) = d.dt AND s.sale_status = 'completed'
           GROUP BY d.dt
           ORDER BY d.dt ASC`
        );
        chartLabels = rows.map((r) => r.label);
        chartValues = rows.map((r) => Number(r.total));
      } else if (period === 'month') {
        const [rows] = await pool.query(
          `SELECT DATE_FORMAT(sale_date, '%Y-%m') AS ym,
                  DATE_FORMAT(sale_date, '%m/%Y') AS label,
                  COALESCE(SUM(grand_total), 0) AS total
           FROM sales
           WHERE sale_status = 'completed' AND sale_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
           GROUP BY ym, label
           ORDER BY ym ASC`
        );
        chartLabels = rows.length ? rows.map((r) => r.label) : ['ไม่มีข้อมูล'];
        chartValues = rows.length ? rows.map((r) => Number(r.total)) : [0];
      } else {
        const [rows] = await pool.query(
          `SELECT YEAR(sale_date) AS label,
                  COALESCE(SUM(grand_total), 0) AS total
           FROM sales
           WHERE sale_status = 'completed'
           GROUP BY YEAR(sale_date)
           ORDER BY label ASC
           LIMIT 5`
        );
        chartLabels = rows.length ? rows.map((r) => String(r.label)) : [String(new Date().getFullYear())];
        chartValues = rows.length ? rows.map((r) => Number(r.total)) : [0];
      }

      // 6. รายการงานซ่อมค้าง / เร่งด่วน
      const [urgentJobs] = await pool.query(
        `SELECT repair_id, repair_no, device_type, device_brand, device_model, symptom_reported, status, received_at
         FROM repair_orders
         WHERE status NOT IN ('delivered', 'cancelled')
         ORDER BY FIELD(status, 'waiting_parts', 'repairing', 'diagnosing', 'waiting_quote', 'received', 'completed'), received_at ASC
         LIMIT 6`
      );

      res.json({
        success: true,
        kpi: {
          todayRevenue,
          todayProfit,
          pendingRepairs: Number(pendingRepairsRow.total_pending || 0),
          waitingParts: Number(pendingRepairsRow.waiting_parts || 0),
          lowStockCount: Number(lowStockRow.low_count || 0),
        },
        chart: {
          labels: chartLabels,
          values: chartValues,
        },
        urgentJobs,
      });
    } catch (err) {
      console.error('Dashboard API error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถโหลดข้อมูลแดชบอร์ดได้' });
    }
  });





  return router;
};
