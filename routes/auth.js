'use strict';

const express = require('express');
const crypto = require('crypto');

const REMEMBER_ME_MAX_AGE = 100 * 365 * 24 * 60 * 60 * 1000;

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  function toMD5(plainText) {
    return crypto.createHash('md5').update(String(plainText)).digest('hex');
  }

  function clearSession(req) {
    return new Promise((resolve, reject) => {
      if (!req.session) return resolve();
      req.session.destroy((error) => {
        if (error) return reject(error);
        resolve();
      });
    });
  }

  // ==================== AUTH ====================
  router.post('/login', async (req, res) => {
    try {
      const { username, password, rememberMe } = req.body;
      if (!username || !password) {
        return res.status(400).json({ success: false, message: 'กรุณากรอก username และ password' });
      }

      const [rows] = await pool.query(
        'SELECT staff_id, username, password_hash, full_name, phone, role, is_active FROM staff WHERE username = ? LIMIT 1',
        [username]
      );

      if (rows.length === 0) {
        return res.status(401).json({ success: false, message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      }

      const user = rows[0];
      if (Number(user.is_active) === 0) {
        return res.status(403).json({ success: false, message: 'บัญชีนี้ถูกระงับการใช้งาน' });
      }

      const inputMd5 = toMD5(password);
      const dbHash = String(user.password_hash || '').toLowerCase();
      const bufA = Buffer.from(inputMd5, 'utf8');
      const bufB = Buffer.from(dbHash, 'utf8');
      const isMatch = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);

      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      }

      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
          if (error) return reject(error);
          resolve();
        });
      });

      req.session.user = {
        staff_id: user.staff_id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        is_active: Number(user.is_active),
      };
      if (rememberMe === true) {
        req.session.cookie.maxAge = REMEMBER_ME_MAX_AGE;
      }

      await new Promise((resolve, reject) => {
        req.session.save((error) => {
          if (error) return reject(error);
          resolve();
        });
      });

      return res.status(200).json({
        success: true,
        message: 'เข้าสู่ระบบสำเร็จ',
        user: req.session.user,
      });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' });
    }
  });

  router.get('/logout', async (req, res) => {
    try {
      await clearSession(req);
      res.clearCookie('connect.sid');
      return res.redirect('/login.html');
    } catch (err) {
      console.error('Logout error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถออกจากระบบได้' });
    }
  });

  // router.get('/api/user/check', async (req, res) => {
  //   try {
  //     const sessionUser = req.session && req.session.user;
  //     if (!sessionUser || (!sessionUser.username && !sessionUser.staff_id)) {
  //       return res.status(401).json({ success: false, loggedIn: false, message: 'ยังไม่ได้เข้าสู่ระบบ' });
  //     }

  //     const whereClause = sessionUser.staff_id ? 'staff_id = ? LIMIT 1' : 'username = ? LIMIT 1';
  //     const queryValue = sessionUser.staff_id || sessionUser.username;

  //     const [rows] = await pool.query(
  //       `SELECT staff_id, username, full_name, phone, role, is_active FROM staff WHERE ${whereClause}`,
  //       [queryValue]
  //     );

  //     if (rows.length === 0 || Number(rows[0].is_active) === 0) {
  //       await clearSession(req);
  //       res.clearCookie('connect.sid');
  //       return res.status(401).json({
  //         success: false,
  //         loggedIn: false,
  //         message: rows.length === 0 ? 'ไม่พบบัญชีผู้ใช้งานในระบบ' : 'บัญชีถูกระงับการใช้งาน',
  //       });
  //     }

  //     const dbUser = rows[0];
  //     req.session.user = {
  //       staff_id: dbUser.staff_id,
  //       username: dbUser.username,
  //       role: dbUser.role,
  //       full_name: dbUser.full_name,
  //       is_active: Number(dbUser.is_active),
  //     };

  //     return res.json({
  //       success: true,
  //       loggedIn: true,
  //       user: {
  //         ...req.session.user,
  //         phone: dbUser.phone || '',
  //       },
  //     });
  //   } catch (err) {
  //     console.error('Check user error:', err);
  //     return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการตรวจสอบข้อมูลผู้ใช้' });
  //   }
  // });

  // ==================== PROFILE API ====================
  router.put('/api/profile', requireAuth, async (req, res) => {
    try {
      const { full_name, phone } = req.body;
      if (!full_name || !full_name.trim()) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกชื่อผู้ใช้งาน' });
      }
      await pool.query(
        'UPDATE staff SET full_name = ?, phone = ? WHERE staff_id = ?',
        [full_name.trim(), (phone || '').trim() || null, req.session.user.staff_id]
      );
      req.session.user.full_name = full_name.trim();
      res.json({ success: true, message: 'อัปเดตข้อมูลส่วนตัวเรียบร้อยแล้ว' });
    } catch (err) {
      console.error('Update profile error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถบันทึกข้อมูลได้' });
    }
  });

  router.put('/api/profile/password', requireAuth, async (req, res) => {
    try {
      const { current_password, new_password, confirm_password } = req.body;
      if (!current_password || !new_password || !confirm_password) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลรหัสผ่านให้ครบทุกช่อง' });
      }
      if (new_password !== confirm_password) {
        return res.status(400).json({ success: false, message: 'รหัสผ่านใหม่และการยืนยันไม่ตรงกัน' });
      }
      if (new_password.length < 4) {
        return res.status(400).json({ success: false, message: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร' });
      }

      const [rows] = await pool.query('SELECT password_hash FROM staff WHERE staff_id = ?', [req.session.user.staff_id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'ไม่พบผู้ใช้งาน' });

      if (toMD5(current_password) !== String(rows[0].password_hash).toLowerCase()) {
        return res.status(400).json({ success: false, message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' });
      }

      await pool.query('UPDATE staff SET password_hash = ? WHERE staff_id = ?', [
        toMD5(new_password),
        req.session.user.staff_id,
      ]);
      res.json({ success: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
    } catch (err) {
      console.error('Change password error:', err);
      res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน' });
    }
  });

  async function syncActiveSessionUser(req) {
    const sessionUser = req.session && req.session.user;
    if (!sessionUser || (!sessionUser.username && !sessionUser.staff_id)) {
      return { ok: false, status: 401, loggedIn: false, message: 'ยังไม่ได้เข้าสู่ระบบ' };
    }

    const whereClause = sessionUser.staff_id ? 'staff_id = ? LIMIT 1' : 'username = ? LIMIT 1';
    const queryValue = sessionUser.staff_id || sessionUser.username;

    const [rows] = await pool.query(
      `SELECT staff_id, username, full_name, phone, role, is_active FROM staff WHERE ${whereClause}`,
      [queryValue]
    );

    if (rows.length === 0 || Number(rows[0].is_active) === 0) {
      await clearSession(req);
      return {
        ok: false,
        status: 401,
        loggedIn: false,
        message: rows.length === 0 ? 'ไม่พบบัญชีผู้ใช้งานในระบบ' : 'บัญชีถูกระงับการใช้งาน',
      };
    }

    const dbUser = rows[0];
    req.session.user = {
      staff_id: dbUser.staff_id,
      username: dbUser.username,
      role: dbUser.role,
      full_name: dbUser.full_name,
      is_active: Number(dbUser.is_active),
    };

    return { ok: true, status: 200, loggedIn: true, user: req.session.user, phone: dbUser.phone || '' };
  }

  router.get('/api/user/check', async (req, res) => {
    try {
      const result = await syncActiveSessionUser(req);
      if (!result.ok) {
        res.clearCookie('connect.sid');
        return res.status(result.status).json({
          success: false,
          loggedIn: result.loggedIn,
          message: result.message,
        });
      }

      return res.json({
        success: true,
        loggedIn: true,
        user: {
          ...result.user,
          phone: result.phone,
        },
      });
    } catch (err) {
      console.error('Check user error:', err);
      return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการตรวจสอบข้อมูลผู้ใช้' });
    }
  });



  return router;
};
