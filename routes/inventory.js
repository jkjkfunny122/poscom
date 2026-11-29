'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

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
        conditions.push('p.stock_qty <= p.min_stock_alert');
      }

      const whereClause = conditions.join(' AND ');

      // นับจำนวนรายการทั้งหมดที่ตรงกับเงื่อนไขการกรองเพื่อคำนวณจำนวนหน้า
      const [[{ total_filtered }]] = await pool.query(
        `SELECT COUNT(*) AS total_filtered
         FROM products_parts p
         WHERE ${whereClause}`,
        params
      );

      const totalFiltered = Number(total_filtered || 0);
      const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

      // ดึงรายการเฉพาะหน้านั้นๆ (ไม่เกิน 10 รายการ)
      const [items] = await pool.query(
        `SELECT p.*, c.category_name
         FROM products_parts p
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
           SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS total_items,
           SUM(CASE WHEN is_active = 1 AND stock_qty <= min_stock_alert THEN 1 ELSE 0 END) AS low_stock_items,
           SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive_items
         FROM products_parts`
      );

      res.json({
        success: true,
        items,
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

  router.post('/api/inventory', requireAuth, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const {
        sku,
        item_name,
        item_type = 'spare_part',
        category_id = null,
        brand = '',
        model_spec = '',
        cost_price = 0,
        selling_price = 0,
        stock_qty = 0,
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
         (sku, item_name, item_type, category_id, brand, model_spec, cost_price, selling_price, stock_qty, min_stock_alert, default_warranty_days, location_bin)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sku.trim(),
          item_name.trim(),
          item_type,
          category_id || null,
          brand.trim() || null,
          model_spec.trim() || null,
          Number(cost_price) || 0,
          Number(selling_price) || 0,
          Number(stock_qty) || 0,
          Number(min_stock_alert) || 3,
          Number(default_warranty_days) || 0,
          location_bin.trim() || null,
        ]
      );

      if (Number(stock_qty) > 0) {
        await conn.query(
          `INSERT INTO stock_movements (item_id, movement_type, qty_change, staff_id, note)
           VALUES (?, 'in_purchase', ?, ?, 'เพิ่มรายการสินค้า/อะไหล่ใหม่เข้าคลัง')`,
          [result.insertId, Number(stock_qty), req.session.user.staff_id]
        );
      }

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
    const conn = await pool.getConnection();
    try {
      const itemId = Number(req.params.id);
      const {
        item_name,
        item_type,
        category_id,
        brand,
        model_spec,
        cost_price,
        selling_price,
        stock_qty,
        min_stock_alert,
        default_warranty_days,
        location_bin,
      } = req.body;

      await conn.beginTransaction();
      const [[oldItem]] = await conn.query('SELECT stock_qty, sku FROM products_parts WHERE item_id = ?', [itemId]);
      if (!oldItem) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'ไม่พบรายการสินค้า' });
      }

      const newStock = Number(stock_qty);
      const diff = newStock - Number(oldItem.stock_qty);

      await conn.query(
        `UPDATE products_parts
         SET item_name = ?,
             item_type = COALESCE(?, item_type),
             category_id = ?,
             brand = ?,
             model_spec = ?,
             cost_price = ?,
             selling_price = ?,
             stock_qty = ?,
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
          Number(cost_price) || 0,
          Number(selling_price) || 0,
          newStock,
          Number(min_stock_alert) || 3,
          Number(default_warranty_days) || 0,
          (location_bin || '').trim() || null,
          itemId,
        ]
      );

      if (diff !== 0) {
        await conn.query(
          `INSERT INTO stock_movements (item_id, movement_type, qty_change, reference_no, staff_id, note)
           VALUES (?, 'adjust', ?, ?, ?, 'ปรับปรุงยอดสต็อกสินค้าในหน้าคลัง')`,
          [itemId, diff, oldItem.sku, req.session.user.staff_id]
        );
      }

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





  return router;
};
