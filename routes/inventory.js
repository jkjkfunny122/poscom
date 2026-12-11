'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();
  router.use(require('./lots')({ pool, requireAuth }));

  // ==================== CATEGORIES & INVENTORY API ====================
  router.get('/api/categories', requireAuth, async (req, res) => {
    try {
      const [rows] = await pool.query('SELECT * FROM categories ORDER BY category_id ASC LIMIT 10');
      res.json({ success: true, data: rows });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // ปรับ GET /api/inventory ให้รองรับ inactive=1 (ดึงเฉพาะ is_active = 0)
  router.get('/api/inventory', requireAuth, async (req, res) => {
    try {
      const {
        search = '',
        category_id = '',
        item_type = '',
        low_stock = '',
        inactive = '',
        page = '1',
        limit = '10',
      } = req.query;

      const currentPage = Math.max(1, parseInt(page, 10) || 1);
      const pageSize = Math.min(10, Math.max(1, parseInt(limit, 10) || 10)); // จำกัดไม่เกิน 10 รายการ
      const offset = (currentPage - 1) * pageSize;

      const targetActive = inactive === '1' ? 0 : 1;
      const conditions = ['p.is_active = ?'];
      const params = [targetActive];
      const lotStockJoin = `LEFT JOIN (
           SELECT barcode, SUM(quantity) AS stock_qty
           FROM product_lots
           WHERE status = 'active'
           GROUP BY barcode
         ) lots ON lots.barcode = p.sku`;

      if (search.trim()) {
        conditions.push('(p.sku LIKE ? OR p.item_name LIKE ? OR p.brand LIKE ? OR p.model_spec LIKE ?)');
        const kw = `%${search.trim()}%`;
        params.push(kw, kw, kw, kw);
      }
      if (category_id) {
        conditions.push('p.category_id = ?');
        params.push(category_id);
      }
      if (item_type) {
        conditions.push('p.item_type = ?');
        params.push(item_type);
      }
      if (low_stock === '1' && targetActive === 1) {
        conditions.push('COALESCE(lots.stock_qty, 0) <= p.min_stock_alert');
      }

      const whereClause = conditions.join(' AND ');

      // นับจำนวนรายการทั้งหมดที่ตรงกับเงื่อนไขการกรองเพื่อคำนวณจำนวนหน้า
      const [[{ total_filtered }]] = await pool.query(
        `SELECT COUNT(*) AS total_filtered
         FROM products_parts p
         ${lotStockJoin}
         WHERE ${whereClause}`,
        params
      );

      const totalFiltered = Number(total_filtered || 0);
      const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

      // ดึงรายการเฉพาะหน้านั้นๆ (ไม่เกิน 10 รายการ)
      const [items] = await pool.query(
        `SELECT p.item_id, p.sku, p.item_name, p.item_type, p.category_id, p.brand, p.model_spec,
                p.selling_price, p.min_stock_alert, p.default_warranty_days, p.location_bin,
                p.is_active, p.created_at, p.updated_at, COALESCE(lots.stock_qty, 0) AS stock_qty,
                c.category_name
         FROM products_parts p
         ${lotStockJoin}
         LEFT JOIN categories c ON p.category_id = c.category_id
         WHERE ${whereClause}
         ORDER BY p.item_id DESC
         LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
      );

      const [categories] = await pool.query(
        `SELECT c.category_id, c.category_name, c.category_type, COUNT(p.item_id) AS item_count
         FROM categories c
         LEFT JOIN products_parts p ON c.category_id = p.category_id AND p.is_active = 1
         GROUP BY c.category_id`
      );

      const [[summary]] = await pool.query(
        `SELECT
           SUM(CASE WHEN p.is_active = 1 THEN 1 ELSE 0 END) AS total_items,
           SUM(CASE WHEN p.is_active = 1 AND COALESCE(lots.stock_qty, 0) <= p.min_stock_alert THEN 1 ELSE 0 END) AS low_stock_items,
           SUM(CASE WHEN p.is_active = 0 THEN 1 ELSE 0 END) AS inactive_items
         FROM products_parts p
         ${lotStockJoin}`
      );

      res.json({
        success: true,
        items: items.map((item) => ({ ...item, stock_qty: Number(item.stock_qty) })),
        categories,
        pagination: {
          page: currentPage,
          limit: pageSize,
          total_items: totalFiltered,
          total_pages: totalPages,
        },
        summary: {
          total_items: Number(summary.total_items || 0),
          low_stock_items: Number(summary.low_stock_items || 0),
          inactive_items: Number(summary.inactive_items || 0),
        },
      });
    } catch (err) {
      console.error('Inventory GET error:', err);
      res.status(500).json({ success: false, message: 'โหลดข้อมูลคลังสินค้าไม่สำเร็จ' });
    }
  });

  router.get('/api/inventory/movements', requireAuth, requireAdmin, async (req, res) => {
    try {
      const movementTypes = ['in_purchase', 'out_sale', 'out_repair', 'in_return', 'adjust'];
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const movementType = typeof req.query.type === 'string' ? req.query.type : '';
      const dateFrom = typeof req.query.date_from === 'string' ? req.query.date_from : '';
      const dateTo = typeof req.query.date_to === 'string' ? req.query.date_to : '';

      const isValidDate = (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const parsed = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
      };

      if (movementType && !movementTypes.includes(movementType)) {
        return res.status(400).json({ success: false, message: 'ประเภทการเคลื่อนไหวไม่ถูกต้อง' });
      }
      if ((dateFrom && !isValidDate(dateFrom)) || (dateTo && !isValidDate(dateTo))) {
        return res.status(400).json({ success: false, message: 'รูปแบบวันที่ไม่ถูกต้อง' });
      }
      if (dateFrom && dateTo && dateFrom > dateTo) {
        return res.status(400).json({ success: false, message: 'วันที่เริ่มต้นต้องไม่อยู่หลังวันที่สิ้นสุด' });
      }

      const conditions = [];
      const params = [];
      if (search) {
        conditions.push(`(
          p.item_name LIKE ? OR p.sku LIKE ? OR m.reference_no LIKE ?
          OR m.note LIKE ? OR st.full_name LIKE ?
        )`);
        const keyword = `%${search}%`;
        params.push(keyword, keyword, keyword, keyword, keyword);
      }
      if (movementType) {
        conditions.push('m.movement_type = ?');
        params.push(movementType);
      }
      if (dateFrom) {
        conditions.push('m.created_at >= ?');
        params.push(`${dateFrom} 00:00:00`);
      }
      if (dateTo) {
        conditions.push('m.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
        params.push(dateTo);
      }

      const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const [[summary]] = await pool.query(
        `SELECT COUNT(*) AS total_items,
                COALESCE(SUM(CASE WHEN m.lot_id IS NULL OR l.status = 'active' THEN 1 ELSE 0 END), 0) AS active_items,
                COALESCE(SUM(CASE WHEN (m.lot_id IS NULL OR l.status = 'active') AND m.qty_change > 0 THEN m.qty_change ELSE 0 END), 0) AS total_in,
                COALESCE(SUM(CASE WHEN (m.lot_id IS NULL OR l.status = 'active') AND m.qty_change < 0 THEN ABS(m.qty_change) ELSE 0 END), 0) AS total_out
         FROM stock_movements m
         LEFT JOIN products_parts p ON p.item_id = m.item_id
         LEFT JOIN product_lots l ON l.lot_id = m.lot_id
         LEFT JOIN staff st ON st.staff_id = m.staff_id
         ${whereClause}`,
        params
      );

      const pageSize = 25;
      const totalItems = Number(summary.total_items || 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const page = Math.min(requestedPage, totalPages);
      const offset = (page - 1) * pageSize;
      const [movements] = await pool.query(
        `SELECT m.movement_id, m.movement_type, m.qty_change, m.reference_no, m.note, m.created_at,
                m.lot_id, l.status AS lot_status,
                p.item_name, p.sku, st.full_name AS staff_name
         FROM stock_movements m
         LEFT JOIN products_parts p ON p.item_id = m.item_id
         LEFT JOIN product_lots l ON l.lot_id = m.lot_id
         LEFT JOIN staff st ON st.staff_id = m.staff_id
         ${whereClause}
         ORDER BY m.created_at DESC, m.movement_id DESC
         LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
      );

      res.json({
        success: true,
        movements,
        summary: {
          total_items: totalItems,
          active_items: Number(summary.active_items || 0),
          total_in: Number(summary.total_in || 0),
          total_out: Number(summary.total_out || 0),
        },
        pagination: { page, page_size: pageSize, total_pages: totalPages },
      });
    } catch (err) {
      console.error('Inventory movements GET error:', err);
      res.status(500).json({ success: false, message: 'โหลดประวัติการเคลื่อนไหวสต็อกไม่สำเร็จ' });
    }
  });

  router.post('/api/inventory', requireAuth, async (req, res) => {
    if (Object.hasOwn(req.body, 'cost_price') || Object.hasOwn(req.body, 'stock_qty')) {
      return res.status(400).json({ success: false, message: 'ไม่สามารถระบุต้นทุนหรือจำนวนสต็อกในรายการสินค้าได้' });
    }
    const conn = await pool.getConnection();
    try {
      const {
        sku,
        item_name,
        item_type = 'spare_part',
        category_id = null,
        brand = '',
        model_spec = '',
        selling_price = 0,
        min_stock_alert = 3,
        default_warranty_days = 0,
        location_bin = '',
      } = req.body;

      if (!sku || !item_name) {
        return res.status(400).json({ success: false, message: 'กรุณาระบุรหัส SKU และชื่อรายการ' });
      }

      await conn.beginTransaction();
      const [result] = await conn.query(
        `INSERT INTO products_parts
         (sku, item_name, item_type, category_id, brand, model_spec, selling_price, min_stock_alert, default_warranty_days, location_bin)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sku.trim(),
          item_name.trim(),
          item_type,
          category_id || null,
          brand.trim() || null,
          model_spec.trim() || null,
          Number(selling_price) || 0,
          Number(min_stock_alert) || 3,
          Number(default_warranty_days) || 0,
          location_bin.trim() || null,
        ]
      );

      await conn.commit();
      res.status(201).json({ success: true, message: 'เพิ่มรายการเข้าคลังเรียบร้อยแล้ว', item_id: result.insertId });
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ success: false, message: 'รหัส SKU นี้มีอยู่ในระบบแล้ว' });
      }
      console.error('Inventory POST error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถเพิ่มรายการได้' });
    } finally {
      conn.release();
    }
  });

  router.put('/api/inventory/:id', requireAuth, async (req, res) => {
    if (Object.hasOwn(req.body, 'cost_price') || Object.hasOwn(req.body, 'stock_qty')) {
      return res.status(400).json({ success: false, message: 'ไม่สามารถระบุต้นทุนหรือจำนวนสต็อกในรายการสินค้าได้' });
    }
    const conn = await pool.getConnection();
    try {
      const itemId = Number(req.params.id);
      const {
        item_name,
        item_type,
        category_id,
        brand,
        model_spec,
        selling_price,
        min_stock_alert,
        default_warranty_days,
        location_bin,
      } = req.body;

      await conn.beginTransaction();
      const [[oldItem]] = await conn.query('SELECT item_id FROM products_parts WHERE item_id = ?', [itemId]);
      if (!oldItem) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'ไม่พบรายการสินค้า' });
      }

      await conn.query(
        `UPDATE products_parts
         SET item_name = ?,
             item_type = COALESCE(?, item_type),
             category_id = ?,
             brand = ?,
             model_spec = ?,
             selling_price = ?,
             min_stock_alert = ?,
             default_warranty_days = ?,
             location_bin = ?
         WHERE item_id = ?`,
        [
          item_name.trim(),
          item_type || null,
          category_id || null,
          (brand || '').trim() || null,
          (model_spec || '').trim() || null,
          Number(selling_price) || 0,
          Number(min_stock_alert) || 3,
          Number(default_warranty_days) || 0,
          (location_bin || '').trim() || null,
          itemId,
        ]
      );

      await conn.commit();
      res.json({ success: true, message: 'บันทึกการแก้ไขสินค้าเรียบร้อยแล้ว' });
    } catch (err) {
      await conn.rollback();
      console.error('Inventory PUT error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถแก้ไขข้อมูลสินค้าได้' });
    } finally {
      conn.release();
    }
  });

  // ==================== DELETE INVENTORY ====================
  router.delete('/api/inventory/:id', requireAuth, async (req, res) => {
    const itemId = Number(req.params.id);
    try {
      const [result] = await pool.query('DELETE FROM products_parts WHERE item_id = ?', [itemId]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'ไม่พบรายการสินค้าหรืออะไหล่' });
      }
      return res.json({ success: true, message: 'ลบสินค้า/อะไหล่ออกจากระบบเรียบร้อยแล้ว' });
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        await pool.query('UPDATE products_parts SET is_active = 0 WHERE item_id = ?', [itemId]);
        return res.json({
          success: true,
          message: 'รายการนี้มีประวัติการขายหรือเบิกซ่อมแล้ว จึงซ่อนรายการแทนการลบถาวร',
        });
      }
      console.error('Delete inventory error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถลบรายการได้' });
    }
  });

  const VALID_CATEGORY_TYPES = new Set(['product', 'spare_part', 'both']);

  // เพิ่มหมวดหมู่สินค้า / อะไหล่
  router.post('/api/categories', requireAuth, async (req, res) => {
    try {
      const categoryName = String(req.body.category_name || '').trim();
      const categoryType = String(req.body.category_type || 'both').trim();
      const description = String(req.body.description || '').trim() || null;

      if (!categoryName) {
        return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อหมวดหมู่' });
      }
      if (!VALID_CATEGORY_TYPES.has(categoryType)) {
        return res.status(400).json({
          success: false,
          message: 'ประเภทหมวดหมู่ไม่ถูกต้อง (ต้องเป็น product, spare_part หรือ both)',
        });
      }

      const [[dup]] = await pool.query(
        'SELECT category_id FROM categories WHERE category_name = ? LIMIT 1',
        [categoryName]
      );
      if (dup) {
        return res.status(409).json({ success: false, message: 'มีชื่อหมวดหมู่นี้อยู่แล้ว' });
      }

      const [result] = await pool.query(
        `INSERT INTO categories (category_name, category_type, description)
         VALUES (?, ?, ?)`,
        [categoryName, categoryType, description]
      );

      return res.status(201).json({
        success: true,
        message: 'เพิ่มหมวดหมู่เรียบร้อยแล้ว',
        category_id: result.insertId,
      });
    } catch (err) {
      console.error('Category POST error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถเพิ่มหมวดหมู่ได้' });
    }
  });

  // ลบหมวดหมู่สินค้า / อะไหล่
  router.delete('/api/categories/:id', requireAuth, async (req, res) => {
    try {
      const categoryId = Number(req.params.id);
      if (!categoryId) {
        return res.status(400).json({ success: false, message: 'รหัสหมวดหมู่ไม่ถูกต้อง' });
      }

      const [[existing]] = await pool.query(
        'SELECT category_id, category_name FROM categories WHERE category_id = ? LIMIT 1',
        [categoryId]
      );
      if (!existing) {
        return res.status(404).json({ success: false, message: 'ไม่พบหมวดหมู่ที่ต้องการลบ' });
      }

      const [[refItem]] = await pool.query(
        'SELECT item_id FROM products_parts WHERE category_id = ? LIMIT 1',
        [categoryId]
      );
      if (refItem) {
        return res.status(409).json({
          success: false,
          message: 'ไม่สามารถลบหมวดหมู่นี้ได้ เนื่องจากยังมีสินค้าหรืออะไหล่ใช้งานหมวดหมู่นี้อยู่',
        });
      }

      await pool.query('DELETE FROM categories WHERE category_id = ?', [categoryId]);
      return res.json({ success: true, message: 'ลบหมวดหมู่เรียบร้อยแล้ว' });
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(409).json({
          success: false,
          message: 'ไม่สามารถลบหมวดหมู่นี้ได้ เนื่องจากมีสินค้าหรืออะไหล่อ้างอิงอยู่',
        });
      }
      console.error('Category DELETE error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถลบหมวดหมู่ได้' });
    }
  });

  // กู้คืนสินค้า/อะไหล่ที่ถูกซ่อน (is_active = 0 -> 1)
  router.patch('/api/inventory/:id/restore', requireAuth, async (req, res) => {
    try {
      const itemId = Number(req.params.id);
      const [result] = await pool.query(
        'UPDATE products_parts SET is_active = 1 WHERE item_id = ?',
        [itemId]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'ไม่พบรายการสินค้าหรืออะไหล่' });
      }
      return res.json({ success: true, message: 'กู้คืนรายการสินค้า/อะไหล่กลับมาใช้งานเรียบร้อยแล้ว' });
    } catch (err) {
      console.error('Restore inventory error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถกู้คืนรายการได้' });
    }
  });

 const WRITE_OFF_NOTE = 'ตัดจ่ายสินค้าออกจากล็อต';
  const writeOffNoteCondition = `(
    TRIM(COALESCE(sm.note, '')) = '${WRITE_OFF_NOTE}'
    OR COALESCE(sm.note, '') LIKE '%${WRITE_OFF_NOTE}%'
  )`;

  router.get('/api/inventory/writes-off', requireAuth, requireAdmin, async (req, res) => {
    try {
      const allowedTypes = ['in_purchase', 'out_sale', 'out_repair', 'in_return', 'adjust'];
      const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const dateFrom = typeof req.query.date_from === 'string' ? req.query.date_from.trim() : '';
      const dateTo = typeof req.query.date_to === 'string' ? req.query.date_to.trim() : '';

      if (type && !allowedTypes.includes(type)) {
        return res.status(400).json({ success: false, message: 'ประเภทการเคลื่อนไหวไม่ถูกต้อง' });
      }
      if (dateFrom && !isValidDate(dateFrom)) {
        return res.status(400).json({ success: false, message: 'วันที่เริ่มต้นไม่ถูกต้อง' });
      }
      if (dateTo && !isValidDate(dateTo)) {
        return res.status(400).json({ success: false, message: 'วันที่สิ้นสุดไม่ถูกต้อง' });
      }
      if (dateFrom && dateTo && dateFrom > dateTo) {
        return res.status(400).json({ success: false, message: 'วันที่เริ่มต้นต้องไม่อยู่หลังวันที่สิ้นสุด' });
      }
      if (search.length > 100) {
        return res.status(400).json({ success: false, message: 'คำค้นหาต้องมีความยาวไม่เกิน 100 ตัวอักษร' });
      }

      const baseSql = `
        FROM stock_movements sm
        INNER JOIN products_parts pp ON pp.item_id = sm.item_id
        LEFT JOIN product_lots pl ON pl.lot_id = sm.lot_id
        LEFT JOIN staff st ON st.staff_id = sm.staff_id
        WHERE ${writeOffNoteCondition}
      `;

      const filters = [];
      const params = [];

      if (type) {
        filters.push('sm.movement_type = ?');
        params.push(type);
      }
      if (dateFrom) {
        filters.push('sm.created_at >= ?');
        params.push(`${dateFrom} 00:00:00`);
      }
      if (dateTo) {
        filters.push('sm.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
        params.push(`${dateTo} 00:00:00`);
      }
      if (search) {
        filters.push(`(
          COALESCE(pp.item_name, '') LIKE ?
          OR COALESCE(pp.sku, '') LIKE ?
          OR COALESCE(sm.reference_no, '') LIKE ?
          OR COALESCE(sm.note, '') LIKE ?
          OR COALESCE(st.full_name, '') LIKE ?
        )`);
        const keyword = `%${search}%`;
        params.push(keyword, keyword, keyword, keyword, keyword);
      }

      const whereExtra = filters.length ? ` AND ${filters.join(' AND ')}` : '';

      const [[summaryRow]] = await pool.query(
        `SELECT
           COUNT(*) AS total_items,
           SUM(CASE WHEN COALESCE(pl.status, 'active') <> 'cancelled' THEN 1 ELSE 0 END) AS write_off_count,
           COALESCE(SUM(
             CASE WHEN pl.lot_id IS NOT NULL AND COALESCE(pl.status, 'active') <> 'cancelled'
                  THEN ABS(COALESCE(sm.qty_change, 0)) * COALESCE(pl.cost_price, 0)
                  ELSE 0
             END
           ), 0) AS write_off_total
         ${baseSql}
         ${whereExtra}`,
        params
      );

      const pageSize = 10;
      const totalItems = Number(summaryRow.total_items || 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const page = Math.min(requestedPage, totalPages);
      const offset = (page - 1) * pageSize;

      const [movements] = await pool.query(
        `SELECT
           sm.movement_id,
           sm.created_at,
           pp.item_id,
           pp.item_name,
           pp.sku,
           pl.lot_id,
           pl.barcode AS lot_code,
           pl.status AS lot_status,
           CASE WHEN pl.lot_id IS NOT NULL THEN COALESCE(pl.cost_price, 0) ELSE 0 END AS unit_cost,
           sm.movement_type,
           sm.qty_change,
           CASE WHEN pl.lot_id IS NOT NULL
                THEN ABS(COALESCE(sm.qty_change, 0)) * COALESCE(pl.cost_price, 0)
                ELSE 0
           END AS total_cost,
           sm.reference_no,
           sm.note,
           st.full_name AS staff_name
         ${baseSql}
         ${whereExtra}
         ORDER BY sm.created_at DESC, sm.movement_id DESC
         LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
      );

      const writeOffCount = Number(summaryRow.write_off_count || 0);
      const writeOffTotal = Number(summaryRow.write_off_total || 0);
      const writeOffAvg = writeOffCount > 0 ? writeOffTotal / writeOffCount : 0;

      return res.json({
        success: true,
        movements,
        summary: {
          write_off_count: writeOffCount,
          write_off_total: writeOffTotal,
          write_off_avg: writeOffAvg,
        },
        pagination: {
          page,
          page_size: pageSize,
          total_items: totalItems,
          total_pages: totalPages,
        },
      });
    } catch (err) {
      console.error('GET /api/inventory/writes-off error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถโหลดรายการตัดสต็อกได้' });
    }
  });

  function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsedDate = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value;
  }

 async function processReturnAndDeleteWriteOff(conn, movementId, staffId) {
    const [[movement]] = await conn.query(
      `SELECT sm.movement_id, sm.item_id, sm.lot_id, sm.movement_type,
              sm.qty_change, sm.reference_no, sm.note
       FROM stock_movements sm
       WHERE sm.movement_id = ?
       FOR UPDATE`,
      [movementId]
    );

    if (!movement) {
      return { status: 404, body: { success: false, message: 'ไม่พบรายการตัดสต็อกที่ต้องการคืน' } };
    }
    if (!String(movement.note || '').includes(WRITE_OFF_NOTE)) {
      return { status: 400, body: { success: false, message: 'รายการนี้ไม่ใช่รายการตัดจ่ายสินค้าออกจากล็อต' } };
    }
    if (Number(movement.qty_change) >= 0) {
      return { status: 400, body: { success: false, message: 'รายการนี้ไม่ใช่รายการตัดออกสต็อก' } };
    }

    const restoreQty = Math.abs(Number(movement.qty_change));

    if (movement.lot_id) {
      const [[lot]] = await conn.query(
        'SELECT lot_id, quantity, status FROM product_lots WHERE lot_id = ? FOR UPDATE',
        [movement.lot_id]
      );
      if (!lot) {
        return { status: 404, body: { success: false, message: 'ไม่พบล็อตสินค้าเดิมเพื่อคืนยอด' } };
      }
      await conn.query(
        'UPDATE product_lots SET quantity = quantity + ? WHERE lot_id = ?',
        [restoreQty, movement.lot_id]
      );
    }

    const [returnInsert] = await conn.query(
      `INSERT INTO stock_movements
         (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
       VALUES (?, ?, 'in_return', ?, ?, ?, ?)`,
      [
        movement.item_id,
        movement.lot_id,
        restoreQty,
        movement.reference_no,
        staffId,
        `คืนสต็อกจากการตัดจ่าย #${movement.movement_id}`,
      ]
    );

    await conn.query(
      'DELETE FROM stock_movements WHERE movement_id = ?',
      [movement.movement_id]
    );

    return {
      status: 200,
      body: {
        success: true,
        deleted_movement_id: movement.movement_id,
        return_movement_id: returnInsert.insertId,
        lot_id: movement.lot_id,
        restored_qty: restoreQty,
        message: 'คืนสต็อกและลบรายการตัดสต็อกเรียบร้อยแล้ว',
      },
    };
  }

  router.post('/api/inventory/writes-off/:id/return', requireAuth, requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const idText = String(req.params.id || '').trim();
      const movementId = Number(idText);
      if (!/^\d+$/.test(idText) || !Number.isSafeInteger(movementId) || movementId <= 0) {
        return res.status(400).json({ success: false, message: 'รหัสรายการไม่ถูกต้อง' });
      }

      await conn.beginTransaction();
      const staffId = req.session?.user?.staff_id ?? null;
      const result = await processReturnAndDeleteWriteOff(conn, movementId, staffId);

      if (result.status !== 200) {
        await conn.rollback();
        return res.status(result.status).json(result.body);
      }

      await conn.commit();
      return res.status(200).json(result.body);
    } catch (err) {
      await conn.rollback();
      console.error('POST /api/inventory/writes-off/:id/return error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถคืนสต็อกได้' });
    } finally {
      conn.release();
    }
  });

  router.delete('/api/inventory/writes-off/:id', requireAuth, requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const idText = String(req.params.id || '').trim();
      const movementId = Number(idText);
      if (!/^\d+$/.test(idText) || !Number.isSafeInteger(movementId) || movementId <= 0) {
        return res.status(400).json({ success: false, message: 'รหัสรายการไม่ถูกต้อง' });
      }

      await conn.beginTransaction();
      const staffId = req.session?.user?.staff_id ?? null;
      const result = await processReturnAndDeleteWriteOff(conn, movementId, staffId);

      if (result.status !== 200) {
        await conn.rollback();
        return res.status(result.status).json(result.body);
      }

      await conn.commit();
      return res.status(200).json(result.body);
    } catch (err) {
      await conn.rollback();
      console.error('DELETE /api/inventory/writes-off/:id error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถคืนสต็อกได้' });
    } finally {
      conn.release();
    }
  });

  // ==================== SPARE PARTS & LOTS BY ITEM_ID API ====================
  router.get('/api/inventory/spare-parts', requireAuth, async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

      const conditions = ['p.is_active = 1'];
      const params = [];

      if (search) {
        conditions.push('(p.sku LIKE ? OR p.item_name LIKE ? OR p.brand LIKE ? OR p.model_spec LIKE ?)');
        const kw = `%${search}%`;
        params.push(kw, kw, kw, kw);
      }

      const [items] = await pool.query(
        `SELECT
           p.item_id,
           p.sku,
           p.item_name,
           p.item_type,
           p.category_id,
           p.brand,
           p.model_spec,
           p.selling_price,
           p.default_warranty_days,
           p.location_bin,
           COALESCE(lots.stock_qty, 0) AS stock_qty,
           COALESCE(lots.lot_count, 0) AS lot_count
         FROM products_parts p
         LEFT JOIN (
           SELECT
             barcode,
             SUM(quantity) AS stock_qty,
             COUNT(*) AS lot_count
           FROM product_lots
           WHERE status = 'active' AND quantity > 0
           GROUP BY barcode
         ) lots ON lots.barcode = p.sku
         WHERE ${conditions.join(' AND ')}
         ORDER BY p.item_name ASC, p.item_id DESC
         LIMIT 5`,
        [...params]
      );

      return res.json({
        success: true,
        items: items.map((item) => ({
          ...item,
          selling_price: Number(item.selling_price || 0),
          stock_qty: Number(item.stock_qty || 0),
          lot_count: Number(item.lot_count || 0),
        })),
      });
    } catch (err) {
      console.error('GET /api/inventory/spare-parts error:', err);
      return res.status(500).json({ success: false, message: 'โหลดรายการอะไหล่ไม่สำเร็จ' });
    }
  });

  router.get('/api/inventory/spare-parts/:itemId/lots', requireAuth, async (req, res) => { 
    try {
      const itemId = Number(req.params.itemId);
      if (!Number.isSafeInteger(itemId) || itemId <= 0) {
        return res.status(400).json({ success: false, message: 'รหัส item_id ไม่ถูกต้อง' });
      }

      const [[part]] = await pool.query(
        `SELECT
           item_id,
           sku,
           item_name,
           item_type,
           category_id,
           brand,
           model_spec,
           selling_price,
           default_warranty_days,
           location_bin,
           is_active
         FROM products_parts
         WHERE item_id = ? AND is_active = 1
         LIMIT 1`,
        [itemId]
      );

      if (!part) {
        return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลอะไหล่ใน products_parts' });
      }

      const [lots] = await pool.query(
        `SELECT
           lot_id,
           barcode,
           quantity,
           cost_price,
           expiration_date,
           status
         FROM product_lots
         WHERE barcode = ?
           AND status = 'active'
           AND quantity > 0
         ORDER BY (expiration_date IS NULL) ASC, expiration_date ASC, lot_id ASC`,
        [part.sku]
      );

      const fallbackPrice = Number(part.selling_price || 0);

      return res.json({
        success: true,
        part: {
          ...part,
          selling_price: fallbackPrice,
        },
        lots: lots.map((lot) => ({
          lot_id: Number(lot.lot_id),
          item_id: Number(part.item_id),
          sku: part.sku,
          item_name: part.item_name,
          barcode: lot.barcode,
          stock_qty: Number(lot.quantity || 0),
          cost_price: Number(lot.cost_price || 0),
          selling_price: fallbackPrice,
          expiration_date: lot.expiration_date,
          status: lot.status,
          created_at: lot.created_at,
        })),
      });
    } catch (err) {
      console.error('GET /api/inventory/spare-parts/:itemId/lots error:', err);
      return res.status(500).json({ success: false, message: 'โหลดข้อมูลล็อตอะไหล่ไม่สำเร็จ' });
    }
  });

  return router;
};
