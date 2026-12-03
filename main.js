const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const session = require('express-session');
const mysql = require('mysql2');
const MySQLStore = require('express-mysql-session')(session);
const createApiRouter = require('./routes');
const VERSION = 'BETA 1.3.1 UPDATE FIX';
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error('Set SESSION_SECRET in .env to a random value of at least 32 characters.');
}

const app = express();
const PORT = process.env.PORT || 3000;

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'electronics_repair_pos',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
};
const connectionPool = mysql.createPool(dbConfig);
const pool = connectionPool.promise();
const sessionStore = new MySQLStore({
  clearExpired: true,
  checkExpirationInterval: 1000 * 60 * 60,
}, connectionPool);

app.use(session({
  secret: sessionSecret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    secure: false,
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24,
  },
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ success: false, message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
  }
  next();
}

function requireAdmin(req, res, next) {
  const role = req.session?.user?.role;
  if (role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'เฉพาะผู้ดูแลระบบ (admin) เท่านั้นที่สามารถดำเนินการส่วนนี้ได้',
    });
  }
  return next();
}

app.use(createApiRouter({ pool, requireAuth, requireAdmin }));

// ==================== STATIC & PAGE ROUTING ====================
app.get('/public/index.html', requireAuth, (req, res, next) => {
  if(req.session.user["role"] != 'admin'){
    return res.redirect('/public/repair.html');
  }
  next();
});

app.get('/public/settings.html', requireAuth, (req, res, next) => {
  if(req.session.user["role"] != 'admin'){
    return res.redirect('/public/repair.html');
  }
  next();
});

app.get('/public/finance.html', requireAuth, (req, res, next) => {
  if (req.session.user.role !== 'admin') {
    return res.redirect('/public/repair.html');
  }
  next();
});

app.get('/favicon.ico', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'favicon.ico'));
});

app.get('/bg2.png', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'bg2.png'));
});

// app.get('/public/repair.html', requireAuth, (req, res, next) => {
//   if(req.session.user["role"] == 'cashier'){
//     return res.redirect('/public/products.html');
//   }
//   next();
// });

app.use('/public', (req, res, next) => {
  if (!req.session || !req.session.user) {
    return res.redirect('/login.html');
  }
  next();
}, express.static('public'));

app.use('/asset', express.static('asset'));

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

sessionStore.onReady()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`poscom v${VERSION}`)
      console.log(`SERVER IS RUNNING ON PORT: ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize MySQL session store:', error);
    process.exitCode = 1;
  });
