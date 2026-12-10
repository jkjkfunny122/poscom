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
    if (!req.session || !req.session.user) {
      return res.status(401).json({ success: false, message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    next();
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
