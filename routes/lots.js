'use strict';

const express = require('express');

const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0 && Number(value) <= 4294967295;

function validDate(value) {
  if (value === null || value === '') return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1000-01-01') return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateLot(body) {
  const cost = String(body.cost_price ?? '');
  const quantity = String(body.quantity ?? '');
  const received = body.received_date ?? null;
  const expiration = body.expiration_date ?? null;
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(cost)) return 'กรุณาระบุต้นทุนต่อหน่วยที่ถูกต้อง';
  if (!/^\d+$/.test(quantity) || Number(quantity) > 2147483647) return 'กรุณาระบุจำนวนเต็มตั้งแต่ 0 ถึง 2147483647';
  if (!validDate(received) || !validDate(expiration)) return 'วันที่ไม่ถูกต้อง';
  if (received && expiration && expiration < received) return 'วันหมดอายุต้องไม่อยู่ก่อนวันรับเข้า';
  return null;
}

module.exports = ({ pool, requireAuth }) => {
  const router = express.Router();

  router.get('/api/inventory/lots/products', requireAuth, async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    try {
      const keyword = `%${search}%`;
      const [items] = await pool.query(
        `SELECT sku, item_name FROM products_parts
         WHERE is_active = 1 AND (sku LIKE ? OR item_name LIKE ?)
         ORDER BY item_name, item_id LIMIT 4`,
        [keyword, keyword]
      );
      return res.json({ success: true, items });
    } catch (err) {
      console.error('Lot product search error:', err);
      return res.status(500).json({ success: false, message: 'ค้นหาสินค้าไม่สำเร็จ' });
    }
  });

  router.get('/api/inventory/lots', requireAuth, async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    if (status && !['active', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'สถานะล็อตไม่ถูกต้อง' });
    }
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push("(p.item_name LIKE ? OR l.barcode LIKE ? OR UPPER(CONCAT('LOT-', l.lot_id)) LIKE ?)");
      const keyword = `%${search}%`;
      params.push(keyword, keyword, `%${search.toUpperCase()}%`);
    }
    if (status) {
      conditions.push('l.status = ?');
      params.push(status);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageSize = 10;
    const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    try {
      const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM product_lots l JOIN products_parts p ON p.sku = l.barcode ${where}`,
        params
      );
      const totalItems = Number(total);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const page = Math.min(requestedPage, totalPages);
      const [lots] = await pool.query(
        `SELECT l.lot_id, l.barcode, (SELECT selling_price FROM products_parts WHERE sku = l.barcode) as selling_price, p.item_name, p.is_active, l.cost_price, l.quantity, l.status,
                DATE_FORMAT(l.received_date, '%Y-%m-%d') AS received_date,
                DATE_FORMAT(l.expiration_date, '%Y-%m-%d') AS expiration_date
         FROM product_lots l JOIN products_parts p ON p.sku = l.barcode
         ${where} ORDER BY l.lot_id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, (page - 1) * pageSize]
      );
      return res.json({ success: true, lots, pagination: { page, page_size: pageSize, total_items: totalItems, total_pages: totalPages } });
    } catch (err) {
      console.error('Lot list error:', err);
      return res.status(500).json({ success: false, message: 'โหลดรายการล็อตไม่สำเร็จ' });
    }
  });

  router.post('/api/inventory/lots', requireAuth, async (req, res) => {
    const body = req.body || {};
    const { barcode, cost_price, quantity, received_date, expiration_date } = body;
    const error = validateLot(body);
    if (typeof barcode !== 'string' || !barcode.trim() || barcode.trim().length > 50 || error) {
      return res.status(400).json({ success: false, message: error || 'กรุณาเลือกสินค้า' });
    }
    let conn;
    try {
      conn = await pool.getConnection();
      await conn.beginTransaction();
      const [[product]] = await conn.query(
        'SELECT item_id, sku FROM products_parts WHERE sku = ? AND is_active = 1 FOR UPDATE', [barcode.trim()]
      );
      if (!product) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'ไม่พบสินค้าที่เปิดใช้งานสำหรับบาร์โค้ดนี้' });
      }
      const [result] = await conn.query(
        `INSERT INTO product_lots (barcode, cost_price, received_date, quantity, expiration_date)
         VALUES (?, ?, ?, ?, ?)`,
        [product.sku, cost_price, received_date || null, Number(quantity), expiration_date || null]
      );
      if (Number(quantity) > 0) {
        await conn.query(
          `INSERT INTO stock_movements (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
           VALUES (?, ?, 'in_purchase', ?, ?, ?, 'รับสินค้าเข้าล็อต')`,
          [product.item_id, result.insertId, Number(quantity), `LOT-${result.insertId}`, req.session.user.staff_id]
        );
      }
      await conn.commit();
      return res.status(201).json({ success: true, lot_id: result.insertId, message: 'เพิ่มล็อตเรียบร้อยแล้ว' });
    } catch (err) {
      if (conn) await conn.rollback();
      console.error('Lot create error:', err);
      return res.status(500).json({ success: false, message: 'เพิ่มล็อตไม่สำเร็จ' });
    } finally {
      if (conn) conn.release();
    }
  });

  async function changeLot(req, res, mode) {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'รหัสล็อตไม่ถูกต้อง' });
    const error = mode === 'edit' ? validateLot(req.body || {}) : null;
    if (error) return res.status(400).json({ success: false, message: error });
    let conn;
    try {
      conn = await pool.getConnection();
      await conn.beginTransaction();
      const [[lot]] = await conn.query(
        `SELECT l.lot_id, l.quantity, l.status, p.item_id
         FROM product_lots l JOIN products_parts p ON p.sku = l.barcode
         WHERE l.lot_id = ? FOR UPDATE`, [req.params.id]
      );
      const expectedStatus = mode === 'restore' ? 'cancelled' : 'active';
      if (!lot || lot.status !== expectedStatus) {
        await conn.rollback();
        return res.status(lot ? 409 : 404).json({
          success: false,
          message: !lot ? 'ไม่พบล็อตสินค้า' : mode === 'restore' ? 'ล็อตนี้ใช้งานอยู่แล้ว' : 'ล็อตนี้ถูกยกเลิกแล้ว',
        });
      }
      if (mode === 'cancel' || mode === 'restore') {
        await conn.query('UPDATE product_lots SET status = ? WHERE lot_id = ?', [mode === 'restore' ? 'active' : 'cancelled', lot.lot_id]);
      } else {
        const { cost_price, quantity, received_date, expiration_date } = req.body;
        const diff = Number(quantity) - Number(lot.quantity);
        await conn.query(
          'UPDATE product_lots SET cost_price = ?, received_date = ?, quantity = ?, expiration_date = ? WHERE lot_id = ?',
          [cost_price, received_date || null, Number(quantity), expiration_date || null, lot.lot_id]
        );
        if (diff !== 0) {
          await conn.query(
            `INSERT INTO stock_movements (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
             VALUES (?, ?, 'adjust', ?, ?, ?, 'ปรับจำนวนล็อตสินค้า')`,
            [lot.item_id, lot.lot_id, diff, `LOT-${lot.lot_id}`, req.session.user.staff_id]
          );
        }
      }
      await conn.commit();
      return res.json({
        success: true,
        message: mode === 'cancel' ? 'ยกเลิกล็อตเรียบร้อยแล้ว' : mode === 'restore' ? 'กู้คืนล็อตเรียบร้อยแล้ว' : 'บันทึกล็อตเรียบร้อยแล้ว',
      });
    } catch (err) {
      if (conn) await conn.rollback();
      console.error('Lot update error:', err);
      return res.status(500).json({ success: false, message: mode === 'restore' ? 'กู้คืนล็อตไม่สำเร็จ' : 'บันทึกล็อตไม่สำเร็จ' });
    } finally {
      if (conn) conn.release();
    }
  }

  router.put('/api/inventory/lots/:id', requireAuth, (req, res) => changeLot(req, res, 'edit'));
  router.patch('/api/inventory/lots/:id/cancel', requireAuth, (req, res) => changeLot(req, res, 'cancel'));
  router.patch('/api/inventory/lots/:id/restore', requireAuth, (req, res) => changeLot(req, res, 'restore'));

  router.post('/api/inventory/lots/:id/issue', requireAuth, async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'รหัสล็อตไม่ถูกต้อง' });
    const quantity = String(req.body?.quantity ?? '');
    if (!/^\d+$/.test(quantity) || Number(quantity) < 1 || Number(quantity) > 2147483647) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุจำนวนเต็มตั้งแต่ 1 ถึง 2147483647' });
    }

    let conn;
    try {
      conn = await pool.getConnection();
      await conn.beginTransaction();
      const [[lot]] = await conn.query(
        `SELECT l.lot_id, l.quantity, l.status, p.item_id
         FROM product_lots l JOIN products_parts p ON p.sku = l.barcode
         WHERE l.lot_id = ? FOR UPDATE`, [req.params.id]
      );
      if (!lot || lot.status !== 'active') {
        await conn.rollback();
        return res.status(lot ? 409 : 404).json({
          success: false, message: lot ? 'ล็อตนี้ถูกยกเลิกแล้ว' : 'ไม่พบล็อตสินค้า',
        });
      }
      const amount = Number(quantity);
      if (amount > Number(lot.quantity)) {
        await conn.rollback();
        return res.status(409).json({ success: false, message: `จำนวนคงเหลือในล็อตไม่เพียงพอ (เหลือ ${lot.quantity} ชิ้น)` });
      }
      await conn.query('UPDATE product_lots SET quantity = quantity - ? WHERE lot_id = ?', [amount, lot.lot_id]);
      await conn.query(
        `INSERT INTO stock_movements (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
         VALUES (?, ?, 'adjust', ?, ?, ?, 'ตัดจ่ายสินค้าออกจากล็อต')`,
        [lot.item_id, lot.lot_id, -amount, `LOT-${lot.lot_id}`, req.session.user.staff_id]
      );
      await conn.commit();
      return res.json({ success: true, message: 'ตัดจ่ายสินค้าเรียบร้อยแล้ว' });
    } catch (err) {
      if (conn) await conn.rollback();
      console.error('Lot issue error:', err);
      return res.status(500).json({ success: false, message: 'ตัดจ่ายสินค้าไม่สำเร็จ' });
    } finally {
      if (conn) conn.release();
    }
  });

  return router;
};
