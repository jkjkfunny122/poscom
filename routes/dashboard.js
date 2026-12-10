'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // ==================== DASHBOARD API ====================
  router.get('/api/dashboard', requireAuth, requireAdmin, async (req, res) => {
    try {
      const period = ['day', 'month', 'year'].includes(req.query.period) ? req.query.period : 'day';

      // 1. ยอดขายวันนี้ (นับรายรับจากตาราง sales คอลัมน์ grand_total)
      const [[todaySalesRow]] = await pool.query(
        `SELECT COALESCE(SUM(grand_total), 0) AS total
         FROM sales
         WHERE sale_status = 'completed' AND DATE(sale_date) = CURDATE()`
      );
      const todayRevenue = Number(todaySalesRow.total || 0);

      // 2. กำไรสุทธิวันนี้: รวม (cost_price * qty) ของแต่ละ lot_id จาก sale_items และ repair_parts แล้วลบออกจาก todayRevenue
      const [saleLotItems] = await pool.query(
        `SELECT sm.lot_id,
                SUM(si.qty) AS qty,
                COALESCE(pl.cost_price, si.unit_cost, 0) AS cost_price
         FROM sale_items si
         INNER JOIN sales s ON s.sale_id = si.sale_id
         LEFT JOIN stock_movements sm
           ON sm.item_id = si.item_id
          AND sm.reference_no = s.invoice_no
          AND sm.movement_type = 'out_sale'
          AND sm.lot_id IS NOT NULL
         LEFT JOIN product_lots pl ON pl.lot_id = sm.lot_id
         WHERE s.sale_status = 'completed' AND DATE(s.sale_date) = CURDATE()
         GROUP BY sm.lot_id, COALESCE(pl.cost_price, si.unit_cost, 0)`
      );

      const [repairLotItems] = await pool.query(
        `SELECT sm.lot_id,
                SUM(rp.qty) AS qty,
                COALESCE(pl.cost_price, rp.unit_cost, 0) AS cost_price
         FROM repair_parts rp
         INNER JOIN repair_orders ro ON ro.repair_id = rp.repair_id
         LEFT JOIN stock_movements sm
           ON sm.item_id = rp.item_id
          AND sm.reference_no = ro.repair_no
          AND sm.movement_type = 'out_repair'
          AND sm.lot_id IS NOT NULL
         LEFT JOIN product_lots pl ON pl.lot_id = sm.lot_id
         WHERE DATE(rp.created_at) = CURDATE()
         GROUP BY sm.lot_id, COALESCE(pl.cost_price, rp.unit_cost, 0)`
      );

      const lotSummaryMap = new Map();
      for (const row of [...saleLotItems, ...repairLotItems]) {
        const key = row.lot_id !== null && row.lot_id !== undefined ? `lot:${row.lot_id}` : `unlinked:${Math.random()}`;
        const qty = Number(row.qty || 0);
        const unitCost = Number(row.cost_price || 0);
        const prev = lotSummaryMap.get(key) || {
          lot_id: row.lot_id ?? null,
          qty: 0,
          cost_price: unitCost,
          total_cost: 0,
        };
        prev.qty += qty;
        prev.total_cost += qty * unitCost;
        lotSummaryMap.set(key, prev);
      }

      const todayCostItems = Array.from(lotSummaryMap.values());
      const todayCost = todayCostItems.reduce((sum, item) => sum + item.total_cost, 0);
      const todayProfit = Number((todayRevenue - todayCost).toFixed(2));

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

      // 4.1 มูลค่าสต็อกเฉพาะที่มีอยู่ (จาก product_lots ที่ status = 'active' และ quantity > 0)
      const [[stockValuationRow]] = await pool.query(
        `SELECT COALESCE(SUM(COALESCE(cost_price, 0) * COALESCE(quantity, 0)), 0) AS total_stock_value
         FROM product_lots
         WHERE status = 'active' AND quantity > 0`
      );
      const totalStockValue = Number(stockValuationRow.total_stock_value || 0);

      // 4.2 มูลค่าการตัดจ่ายรายวัน (อิง logic เดียวกับ /api/inventory/writes-off เฉพาะวันนี้)
      const WRITE_OFF_NOTE = 'ตัดจ่ายสินค้าออกจากล็อต';
      const [[todayWriteOffRow]] = await pool.query(
        `SELECT
           SUM(CASE WHEN COALESCE(pl.status, 'active') <> 'cancelled' THEN 1 ELSE 0 END) AS write_off_count,
           COALESCE(SUM(
             CASE WHEN pl.lot_id IS NOT NULL AND COALESCE(pl.status, 'active') <> 'cancelled'
                  THEN ABS(COALESCE(sm.qty_change, 0)) * COALESCE(pl.cost_price, 0)
                  ELSE 0
             END
           ), 0) AS write_off_total
         FROM stock_movements sm
         INNER JOIN products_parts pp ON pp.item_id = sm.item_id
         LEFT JOIN product_lots pl ON pl.lot_id = sm.lot_id
         WHERE (
           TRIM(COALESCE(sm.note, '')) = ?
           OR COALESCE(sm.note, '') LIKE ?
         )
         AND DATE(sm.created_at) = CURDATE()`,
        [WRITE_OFF_NOTE, `%${WRITE_OFF_NOTE}%`]
      );
      const todayWriteOffTotal = Number(todayWriteOffRow.write_off_total || 0);
      const todayWriteOffCount = Number(todayWriteOffRow.write_off_count || 0);

      // 5. กราฟแนวโน้มยอดขาย
      let chartLabels = [];
      let chartValues = [];
      if (period === 'day') {
        const [rows] = await pool.query(
          `SELECT DATE_FORMAT(d.dt, '%d/%m') AS label,
                  COALESCE(SUM(s.grand_total), 0) AS total
           FROM (
             SELECT CURDATE() - INTERVAL 6 DAY AS dt UNION ALL
             SELECT CURDATE() - INTERVAL 5 DAY AS dt UNION ALL
             SELECT CURDATE() - INTERVAL 4 DAY AS dt UNION ALL
             SELECT CURDATE() - INTERVAL 3 DAY AS dt UNION ALL
             SELECT CURDATE() - INTERVAL 2 DAY AS dt UNION ALL
             SELECT CURDATE() - INTERVAL 1 DAY AS dt UNION ALL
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
          todayCost,
          todayProfit,
          pendingRepairs: Number(pendingRepairsRow.total_pending || 0),
          waitingParts: Number(pendingRepairsRow.waiting_parts || 0),
          lowStockCount,
          totalStockValue,
          todayWriteOffTotal,
          todayWriteOffCount,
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