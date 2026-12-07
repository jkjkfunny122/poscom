'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== DASHBOARD API ====================
  router.get('/api/dashboard', requireAuth, requireAdmin, async (req, res) => {
    try {
      const period = ['day', 'month', 'year'].includes(req.query.period) ? req.query.period : 'day';

      // 1. ยอดขายวันนี้ (เฉพาะ 1 วัน จาก sale_items รวมกับ selling_price ที่ products_parts)
      const [[todaySalesRow]] = await pool.query(
        `SELECT COALESCE(SUM(COALESCE(pp.selling_price, si.unit_price, 0) * si.qty), 0) AS total
         FROM sale_items si
         INNER JOIN sales s ON s.sale_id = si.sale_id
         INNER JOIN products_parts pp ON pp.item_id = si.item_id
         WHERE s.sale_status = 'completed' AND DATE(s.sale_date) = CURDATE()`
      );
      const todayRevenue = Number(todaySalesRow.total || 0);

      // 2. กำไรสุทธิวันนี้ (ปล่อย null ไว้ก่อน)
      const todayProfit = null;

      // 3. งานซ่อมค้าง (ของเดิม)
      const [[pendingRepairsRow]] = await pool.query(
        `SELECT
           COUNT(*) AS total_pending,
           SUM(CASE WHEN status = 'waiting_parts' THEN 1 ELSE 0 END) AS waiting_parts
         FROM repair_orders
         WHERE status NOT IN ('delivered', 'cancelled')`
      );

      // 4. สินค้า/อะไหล่ใกล้หมด: list รายการสินค้ามาก่อน แล้วไล่หา lot ตาม sku = barcode
      const [products] = await pool.query(
        `SELECT item_id, sku, item_name, selling_price, min_stock_alert
         FROM products_parts
         WHERE is_active = 1
         ORDER BY item_id ASC`
      );

      let lowStockCount = 0;
      const lowStockItems = [];

      if (products.length > 0) {
        const skus = products.map((p) => p.sku).filter(Boolean);

        const [lotRows] = await pool.query(
          `SELECT pl.barcode,
                  COALESCE(SUM(pl.quantity), 0) AS lot_qty,
                  COUNT(pl.lot_id) AS lot_count
           FROM product_lots pl
           WHERE pl.status = 'active'
             AND pl.barcode IN (?)
           GROUP BY pl.barcode`,
          [skus.length ? skus : ['']]
        );

        const lotBySku = new Map(
          lotRows.map((row) => [
            String(row.barcode),
            {
              lotQty: Number(row.lot_qty || 0),
              lotCount: Number(row.lot_count || 0),
            },
          ])
        );

        for (const product of products) {
          const threshold = Number(product.min_stock_alert ?? 0);
          const matchedLot = product.sku ? lotBySku.get(String(product.sku)) : null;
          const lotQty = matchedLot ? matchedLot.lotQty : 0;
          const isOutOfStock = lotQty <= 0;
          const isLowStock = lotQty <= threshold;

          if (isOutOfStock || isLowStock) {
            lowStockCount += 1;
            lowStockItems.push({
              item_id: product.item_id,
              sku: product.sku,
              item_name: product.item_name,
              selling_price: Number(product.selling_price || 0),
              min_stock_alert: threshold,
              lot_qty: lotQty,
              lot_count: matchedLot ? matchedLot.lotCount : 0,
              stock_status: isOutOfStock ? 'out_of_stock' : 'low_stock',
            });
          }
        }
      }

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

      // 6. รายการงานซ่อมค้าง / เร่งด่วน (ของเดิม)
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
          lowStockCount,
        },
        lowStockItems,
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