'use strict';

const path = require('path');
const express = require('express');
const createApiRouter = require('./routes');
const services = require('./services');

module.exports = ({ service, pool, sessionMiddleware }) => {
  if (service !== 'all' && service !== 'web' && !Object.hasOwn(services, service)) {
    throw new Error(`Unknown service: ${service}`);
  }

  const app = express();
  app.use(sessionMiddleware);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  function requireAuth(req, res, next) {
  (async () => {
    try {
      const sessionUser = req.session && req.session.user;
      if (!sessionUser || (!sessionUser.staff_id && !sessionUser.username)) {
        return res.status(401).json({ success: false, message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const whereClause = sessionUser.staff_id ? 'staff_id = ? LIMIT 1' : 'username = ? LIMIT 1';
      const lookupValue = sessionUser.staff_id || sessionUser.username;

      const [rows] = await pool.query(
        'SELECT staff_id, username, full_name, role, is_active FROM staff WHERE ' + whereClause,
        [lookupValue]
      );

      if (rows.length === 0 || Number(rows[0].is_active) === 0) {
        if (req.session) {
          await new Promise((resolve) => req.session.destroy(() => resolve()));
        }
        res.clearCookie('connect.sid');
        return res.status(401).json({
          success: false,
          message: rows.length === 0 ? 'ไม่พบบัญชีผู้ใช้งานในระบบ' : 'บัญชีถูกระงับการใช้งาน',
        });
      }

      req.session.user = {
        ...sessionUser,
        staff_id: rows[0].staff_id,
        username: rows[0].username,
        full_name: rows[0].full_name,
        role: rows[0].role,
        is_active: Number(rows[0].is_active),
      };

      return next();
    } catch (err) {
      console.error('requireAuth check error:', err);
      return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์ผู้ใช้งาน' });
    }
  })();
}

  function requireAdmin(req, res, next) {
    if (req.session?.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'เฉพาะผู้ดูแลระบบ (admin) เท่านั้นที่สามารถดำเนินการส่วนนี้ได้',
      });
    }
    return next();
  }

  if (service !== 'web') {
    app.use(createApiRouter({ pool, requireAuth, requireAdmin }, service));
  }

  if (service !== 'all' && service !== 'web') {
    app.use((req, res) => res.status(404).json({ success: false, message: 'ไม่พบ API ที่ร้องขอ' }));
    return app;
  }

  if (service === 'web') {
    app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'ไม่พบ API ที่ร้องขอ' }));
  }

  function redirectNonAdminFromIndex(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.redirect('/login.html');
  }
  if (req.session.user.role !== 'admin') {
    return res.redirect('/public/products.html');
  }
  return next();
}

// ดักกรณีเข้า /public หรือ /public/ ตรง ๆ (ซึ่ง express.static จะเสิร์ฟ index.html)
app.get(['/public', '/public/'], redirectNonAdminFromIndex);

for (const page of ['index', 'settings', 'finance', 'stock-movements', 'writes-off']) {
  app.get(`/public/${page}.html`, redirectNonAdminFromIndex);
}

  app.get('/favicon.ico', (req, res) => res.sendFile(path.join(__dirname, 'public', 'favicon.ico')));
  app.get('/bg2.png', (req, res) => res.sendFile(path.join(__dirname, 'public', 'bg2.png')));

  app.use('/public', (req, res, next) => {
    if (!req.session || !req.session.user) {
      return res.redirect('/login.html');
    }
    next();
  }, express.static(path.join(__dirname, 'public')));

  app.use('/asset', express.static(path.join(__dirname, 'asset')));
  app.use('/vendor/zxing-wasm', express.static(path.join(__dirname, 'node_modules', 'zxing-wasm', 'dist')));

  app.get('/login.html', (req, res) => {
    if (req.session && req.session.user) {
      return res.redirect('/public/index.html');
    }
    res.sendFile(path.join(__dirname, 'login.html'));
  });

  app.use('/', (req, res) => {
    if (req.session && req.session.user) {
      return res.redirect('/public/index.html');
    }
    res.sendFile(path.join(__dirname, 'login.html'));
  });

  return app;
};
