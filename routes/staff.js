'use strict';

const express = require('express');
const crypto = require('crypto');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  // staff zone 
  function hashPassword(password) {
    return crypto.createHash('md5').update(String(password)).digest('hex');
  }

  function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, keyHex] = storedHash.split(':');
    const keyBuffer = Buffer.from(keyHex, 'hex');
    const derivedBuffer = crypto.scryptSync(String(password), salt, 64);
    if (keyBuffer.length !== derivedBuffer.length) return false;
    return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
  }

  const VALID_ROLES = new Set(['admin', 'technician', 'cashier']);

  function normalizeIsActive(val, defaultVal = 1) {
    if (val === undefined || val === null || val === '') return defaultVal;
    if (typeof val === 'boolean') return val ? 1 : 0;
    if (val === 'active' || val === '1' || val === 1) return 1;
    if (val === 'inactive' || val === '0' || val === 0) return 0;
    return Number(val) ? 1 : 0;
  }

  // List staff members
  router.get('/api/staff', requireAuth, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const role = String(req.query.role || '').trim();
      const search = String(req.query.search || '').trim();
      const activeParam = req.query.is_active ?? req.query.status;

      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));

      const where = [
        'full_name IS NOT NULL',
        "TRIM(full_name) <> ''",
      ];
      const params = [];

      if (role && role !== 'all') {
        where.push('role = ?');
        params.push(role);
      }

      if (activeParam !== undefined && activeParam !== '' && activeParam !== 'all') {
        where.push('is_active = ?');
        params.push(normalizeIsActive(activeParam));
      }

      if (search) {
        where.push('(full_name LIKE ? OR username LIKE ? OR phone LIKE ? OR role LIKE ?)');
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      }

      const whereSql = where.join(' AND ');

      const [[{ total }]] = await conn.query(
        `SELECT COUNT(*) AS total
         FROM staff
         WHERE ${whereSql}`,
        params
      );

      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const offset = (safePage - 1) * limit;

      const [rows] = await conn.query(
        `SELECT staff_id, username, full_name, phone, role, is_active, created_at, updated_at
         FROM staff
         WHERE ${whereSql}
         ORDER BY full_name ASC, staff_id ASC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      );

      return res.json({
        success: true,
        staff: rows,
        pagination: {
          total,
          page: safePage,
          limit,
          totalPages,
        },
      });
    } catch (err) {
      console.error('GET /api/staff error:', err);
      return res.status(500).json({
        success: false,
        message: 'ไม่สามารถโหลดข้อมูลพนักงานได้',
      });
    } finally {
      conn.release();
    }
  });

  // 2. เพิ่มพนักงานใหม่
  router.post('/api/staff', requireAuth, requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const fullName = String(req.body.full_name || '').trim();
      const username = String(req.body.username || '').trim();
      const password = String(req.body.password || '');
      const phone = String(req.body.phone || '').trim() || null;
      const role = String(req.body.role || 'technician').trim();
      const isActive = normalizeIsActive(req.body.is_active ?? req.body.status, 1);

      if (!fullName || !username || !password) {
        return res.status(400).json({
          success: false,
          message: 'กรุณาระบุชื่อ-นามสกุล ชื่อผู้ใช้ และรหัสผ่านให้ครบถ้วน',
        });
      }

      if (!VALID_ROLES.has(role)) {
        return res.status(400).json({
          success: false,
          message: 'ตำแหน่ง/สิทธิ์ไม่ถูกต้อง (ต้องเป็น admin, technician หรือ cashier)',
        });
      }

      const [[dupUser]] = await conn.query(
        'SELECT staff_id FROM staff WHERE username = ? LIMIT 1',
        [username]
      );
      if (dupUser) {
        return res.status(409).json({
          success: false,
          message: 'ชื่อผู้ใช้งาน (username) นี้มีอยู่ในระบบแล้ว',
        });
      }

      const passwordHash = hashPassword(password);

      const [result] = await conn.query(
        `INSERT INTO staff (username, password_hash, full_name, phone, role, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [username, passwordHash, fullName, phone, role, isActive]
      );

      return res.status(201).json({
        success: true,
        staff_id: result.insertId,
        message: 'เพิ่มข้อมูลพนักงานเรียบร้อยแล้ว',
      });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
          success: false,
          message: 'ชื่อผู้ใช้งานซ้ำในระบบ',
        });
      }
      console.error('POST /api/staff error:', err);
      return res.status(500).json({
        success: false,
        message: 'ไม่สามารถเพิ่มข้อมูลพนักงานได้',
      });
    } finally {
      conn.release();
    }
  });

  // 3. แก้ไขข้อมูลพนักงาน
  router.put('/api/staff/:id', requireAuth, requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const staffId = Number(req.params.id);
      if (!staffId) {
        return res.status(400).json({ success: false, message: 'รหัสพนักงานไม่ถูกต้อง' });
      }

      const [[existing]] = await conn.query(
        'SELECT * FROM staff WHERE staff_id = ? LIMIT 1',
        [staffId]
      );
      if (!existing) {
        return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลพนักงาน' });
      }

      const fullName = req.body.full_name !== undefined
        ? String(req.body.full_name).trim()
        : existing.full_name;
      const username = req.body.username !== undefined
        ? String(req.body.username).trim()
        : existing.username;
      const phone = req.body.phone !== undefined
        ? (String(req.body.phone).trim() || null)
        : existing.phone;
      const role = req.body.role !== undefined
        ? String(req.body.role).trim()
        : existing.role;
      const isActive = (req.body.is_active !== undefined || req.body.status !== undefined)
        ? normalizeIsActive(req.body.is_active ?? req.body.status, existing.is_active)
        : existing.is_active;

      if (!fullName || !username) {
        return res.status(400).json({
          success: false,
          message: 'ชื่อ-นามสกุล และชื่อผู้ใช้ห้ามว่าง',
        });
      }

      if (!VALID_ROLES.has(role)) {
        return res.status(400).json({
          success: false,
          message: 'ตำแหน่ง/สิทธิ์ไม่ถูกต้อง (ต้องเป็น admin, technician หรือ cashier)',
        });
      }

      const [[dupUser]] = await conn.query(
        'SELECT staff_id FROM staff WHERE username = ? AND staff_id <> ? LIMIT 1',
        [username, staffId]
      );
      if (dupUser) {
        return res.status(409).json({
          success: false,
          message: 'ชื่อผู้ใช้งาน (username) นี้ถูกใช้งานโดยพนักงานอื่นแล้ว',
        });
      }

      let passwordSql = '';
      const params = [username, fullName, phone, role, isActive];

      if (req.body.password && String(req.body.password).trim() !== '') {
        const passwordHash = hashPassword(String(req.body.password).trim());
        passwordSql = ', password_hash = ?';
        params.push(passwordHash);
      }

      params.push(staffId);

      await conn.query(
        `UPDATE staff
         SET username = ?,
             full_name = ?,
             phone = ?,
             role = ?,
             is_active = ?
             ${passwordSql}
         WHERE staff_id = ?`,
        params
      );

      return res.json({
        success: true,
        message: 'อัปเดตข้อมูลพนักงานเรียบร้อยแล้ว',
      });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
          success: false,
          message: 'ชื่อผู้ใช้งานซ้ำในระบบ',
        });
      }
      console.error('PUT /api/staff/:id error:', err);
      return res.status(500).json({
        success: false,
        message: 'ไม่สามารถอัปเดตข้อมูลพนักงานได้',
      });
    } finally {
      conn.release();
    }
  });

  // 4. ลบพนักงาน
  router.delete('/api/staff/:id', requireAuth, requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const staffId = Number(req.params.id);
      if (!staffId) {
        return res.status(400).json({ success: false, message: 'รหัสพนักงานไม่ถูกต้อง' });
      }

      const [[existing]] = await conn.query(
        'SELECT staff_id, full_name FROM staff WHERE staff_id = ? LIMIT 1',
        [staffId]
      );
      if (!existing) {
        return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลพนักงาน' });
      }

      await conn.query('DELETE FROM staff WHERE staff_id = ?', [staffId]);

      return res.json({
        success: true,
        message: 'ลบข้อมูลพนักงานเรียบร้อยแล้ว',
      });
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(409).json({
          success: false,
          message: 'ไม่สามารถลบได้เนื่องจากมีใบงานหรือข้อมูลอื่นอ้างอิงอยู่ แนะนำให้เปลี่ยนสถานะเป็นระงับใช้งานแทน',
        });
      }
      console.error('DELETE /api/staff/:id error:', err);
      return res.status(500).json({
        success: false,
        message: 'ไม่สามารถลบข้อมูลพนักงานได้',
      });
    } finally {
      conn.release();
    }
  });



  return router;
};
