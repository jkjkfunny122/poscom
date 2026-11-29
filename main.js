const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const session = require('express-session');
const mysql = require('mysql2/promise');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(session({
  secret: process.env.SESSION_SECRET || '123456789',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    maxAge: 1000 * 60 * 60 * 24,
  },
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'electronics_repair_pos',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
});

function toMD5(plainText) {
  return crypto.createHash('md5').update(String(plainText)).digest('hex');
}

function clearSession(req) {
  return new Promise((resolve) => {
    if (!req.session) return resolve();
    req.session.destroy(() => resolve());
  });
}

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

// ==================== AUTH ====================
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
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

    req.session.user = {
      staff_id: user.staff_id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      is_active: Number(user.is_active),
    };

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

app.get('/logout', async (req, res) => {
  await clearSession(req);
  res.clearCookie('connect.sid');
  res.redirect('/login.html');
});

app.get('/api/user/check', async (req, res) => {
  try {
    const sessionUser = req.session && req.session.user;
    if (!sessionUser || (!sessionUser.username && !sessionUser.staff_id)) {
      return res.status(401).json({ success: false, loggedIn: false, message: 'ยังไม่ได้เข้าสู่ระบบ' });
    }

    const whereClause = sessionUser.staff_id ? 'staff_id = ? LIMIT 1' : 'username = ? LIMIT 1';
    const queryValue = sessionUser.staff_id || sessionUser.username;

    const [rows] = await pool.query(
      `SELECT staff_id, username, full_name, phone, role, is_active FROM staff WHERE ${whereClause}`,
      [queryValue]
    );

    if (rows.length === 0 || Number(rows[0].is_active) === 0) {
      await clearSession(req);
      res.clearCookie('connect.sid');
      return res.status(401).json({
        success: false,
        loggedIn: false,
        message: rows.length === 0 ? 'ไม่พบบัญชีผู้ใช้งานในระบบ' : 'บัญชีถูกระงับการใช้งาน',
      });
    }

    const dbUser = rows[0];
    req.session.user = {
      staff_id: dbUser.staff_id,
      username: dbUser.username,
      role: dbUser.role,
      full_name: dbUser.full_name,
      is_active: Number(dbUser.is_active),
    };

    return res.json({
      success: true,
      loggedIn: true,
      user: {
        ...req.session.user,
        phone: dbUser.phone || '',
      },
    });
  } catch (err) {
    console.error('Check user error:', err);
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการตรวจสอบข้อมูลผู้ใช้' });
  }
});

// ==================== PROFILE API ====================
app.put('/api/profile', requireAuth, async (req, res) => {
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

app.put('/api/profile/password', requireAuth, async (req, res) => {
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

// ==================== DASHBOARD API ====================
app.get('/api/dashboard', requireAuth, requireAdmin, async (req, res) => {
  try {
    const period = ['day', 'month', 'year'].includes(req.query.period) ? req.query.period : 'day';

    // 1. ยอดขายวันนี้ (บิลขาย + งานซ่อมที่ชำระเงินวันนี้)
    const [[todaySalesRow]] = await pool.query(
      `SELECT COALESCE(SUM(grand_total), 0) AS total
       FROM sales
       WHERE sale_status = 'completed' AND DATE(sale_date) = CURDATE()`
    );
    const [[todayRepairPaidRow]] = await pool.query(
      `SELECT COALESCE(SUM(net_total), 0) AS total
       FROM repair_orders
       WHERE payment_status = 'paid' AND DATE(updated_at) = CURDATE()`
    );
    const todayRevenue = Number(todaySalesRow.total) + Number(todayRepairPaidRow.total);

    // 2. กำไรสุทธิวันนี้
    const [[todaySaleProfitRow]] = await pool.query(
      `SELECT COALESCE(SUM((si.unit_price - si.unit_cost) * si.qty), 0) - COALESCE(SUM(DISTINCT s.discount_amount), 0) AS profit
       FROM sales s
       JOIN sale_items si ON s.sale_id = si.sale_id
       WHERE s.sale_status = 'completed' AND DATE(s.sale_date) = CURDATE()`
    );
    const [[todayRepairProfitRow]] = await pool.query(
      `SELECT COALESCE(SUM(r.labor_cost - r.discount_amount), 0) +
              COALESCE((SELECT SUM((rp.unit_price - rp.unit_cost) * rp.qty)
                        FROM repair_parts rp
                        JOIN repair_orders r2 ON rp.repair_id = r2.repair_id
                        WHERE r2.payment_status = 'paid' AND DATE(r2.updated_at) = CURDATE()), 0) AS profit
       FROM repair_orders r
       WHERE r.payment_status = 'paid' AND DATE(r.updated_at) = CURDATE()`
    );
    const todayProfit = Number(todaySaleProfitRow.profit) + Number(todayRepairProfitRow.profit);

    // 3. งานซ่อมค้าง
    const [[pendingRepairsRow]] = await pool.query(
      `SELECT
         COUNT(*) AS total_pending,
         SUM(CASE WHEN status = 'waiting_parts' THEN 1 ELSE 0 END) AS waiting_parts
       FROM repair_orders
       WHERE status NOT IN ('delivered', 'cancelled')`
    );

    // 4. สินค้า/อะไหล่ใกล้หมด
    const [[lowStockRow]] = await pool.query(
      `SELECT COUNT(*) AS low_count
       FROM products_parts
       WHERE is_active = 1 AND stock_qty <= min_stock_alert`
    );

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

    // 6. รายการงานซ่อมค้าง / เร่งด่วน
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
        lowStockCount: Number(lowStockRow.low_count || 0),
      },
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

// ==================== CATEGORIES & INVENTORY API ====================
app.get('/api/categories', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY category_id ASC LIMIT 10');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ปรับ GET /api/inventory ให้รองรับ inactive=1 (ดึงเฉพาะ is_active = 0)
app.get('/api/inventory', requireAuth, async (req, res) => {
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

app.post('/api/inventory', requireAuth, async (req, res) => {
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

app.put('/api/inventory/:id', requireAuth, async (req, res) => {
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
app.delete('/api/inventory/:id', requireAuth, async (req, res) => {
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
app.post('/api/categories', requireAuth, async (req, res) => {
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
app.delete('/api/categories/:id', requireAuth, async (req, res) => {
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
app.patch('/api/inventory/:id/restore', requireAuth, async (req, res) => {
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

// ==================== POS & SALES API ====================
app.get('/api/pos/items', requireAuth, async (req, res) => {
  try {
    const { search = '', category_id = '', page = '1', limit = '10' } = req.query;
    const conditions = ['p.is_active = 1'];
    const params = [];

    if (search.trim()) {
      conditions.push('(p.sku LIKE ? OR p.item_name LIKE ? OR p.model_spec LIKE ?)');
      const kw = `%${search.trim()}%`;
      params.push(kw, kw, kw);
    }
    if (category_id) {
      conditions.push('p.category_id = ?');
      params.push(category_id);
    }

    const whereClause = conditions.join(' AND ');
    const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const offset = (parsedPage - 1) * parsedLimit;

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM products_parts p
       WHERE ${whereClause}`,
      params
    );
    const totalItems = Number(countRow.total || 0);
    const totalPages = Math.max(1, Math.ceil(totalItems / parsedLimit));
    const safePage = Math.min(parsedPage, totalPages);
    const safeOffset = (safePage - 1) * parsedLimit;

    const [items] = await pool.query(
      `SELECT p.item_id, p.sku, p.item_name, p.item_type, p.category_id, c.category_name,
              p.brand, p.model_spec, p.cost_price, p.selling_price, p.stock_qty, p.default_warranty_days
       FROM products_parts p
       LEFT JOIN categories c ON p.category_id = c.category_id
       WHERE ${whereClause}
       ORDER BY p.item_type ASC, p.item_name ASC
       LIMIT ? OFFSET ?`,
      [...params, parsedLimit, safeOffset]
    );

    const [categories] = await pool.query('SELECT category_id, category_name FROM categories ORDER BY category_id ASC');
    res.json({
      success: true,
      items,
      categories,
      pagination: {
        page: safePage,
        limit: parsedLimit,
        totalItems,
        totalPages,
      },
    });
  } catch (err) {
    console.error('POS items error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถดึงรายการสินค้าได้' });
  }
});

// ดึงบิลซ่อมมาคิดเงินที่หน้า POS
app.get('/api/pos/repair-bill/:repairNo', requireAuth, async (req, res) => {
  try {
    const repairNo = req.params.repairNo.trim();
    const [rows] = await pool.query(
      `SELECT r.*, c.full_name AS customer_name, c.phone AS customer_phone
       FROM repair_orders r
       JOIN customers c ON r.customer_id = c.customer_id
       WHERE r.repair_no = ? LIMIT 1`,
      [repairNo]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `ไม่พบใบงานซ่อมเลขที่ ${repairNo}` });
    }

    const repair = rows[0];
    if (repair.payment_status === 'paid') {
      return res.status(400).json({ success: false, message: `ใบงาน ${repairNo} ชำระเงินเรียบร้อยแล้ว` });
    }

    const [parts] = await pool.query(
      `SELECT rp.*, p.item_name, p.sku
       FROM repair_parts rp
       JOIN products_parts p ON rp.item_id = p.item_id
       WHERE rp.repair_id = ?`,
      [repair.repair_id]
    );

    res.json({ success: true, repair, parts });
  } catch (err) {
    console.error('POS repair bill error:', err);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงบิลซ่อม' });
  }
});

// ชำระเงินหน้า POS (รองรับทั้งขายสินค้าและปิดยอดบิลซ่อม)
app.post('/api/sales', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      customer_id = null,
      items = [],
      repair_ids = [],
      discount_amount = 0,
      payment_method = 'cash',
      note = '',
    } = req.body;

    if ((!items || items.length === 0) && (!repair_ids || repair_ids.length === 0)) {
      return res.status(400).json({ success: false, message: 'ไม่มีรายการสินค้าหรือบิลซ่อมในตะกร้า' });
    }

    await conn.beginTransaction();

    // สร้างเลขที่ใบเสร็จ INV-YYYYMM-XXXX
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [[lastInv]] = await conn.query(
      `SELECT invoice_no FROM sales WHERE invoice_no LIKE ? ORDER BY sale_id DESC LIMIT 1`,
      [`INV-${ym}-%`]
    );
    let nextSeq = 1;
    if (lastInv && lastInv.invoice_no) {
      const m = lastInv.invoice_no.match(/(\d+)$/);
      if (m) nextSeq = parseInt(m[1], 10) + 1;
    }
    const invoiceNo = `INV-${ym}-${String(nextSeq).padStart(4, '0')}`;

    let subtotalAmount = 0;

    // ตรวจสอบสต็อกและคำนวณยอดสินค้า
    const validatedItems = [];
    for (const item of items) {
      const [[dbItem]] = await conn.query(
        'SELECT item_id, item_name, cost_price, selling_price, stock_qty, default_warranty_days FROM products_parts WHERE item_id = ? FOR UPDATE',
        [item.item_id]
      );
      if (!dbItem) {
        throw new Error(`ไม่พบสินค้า ID: ${item.item_id}`);
      }
      const qty = Math.max(1, Number(item.qty) || 1);
      if (dbItem.stock_qty < qty) {
        throw new Error(`สินค้า "${dbItem.item_name}" มีในคลังไม่เพียงพอ (คงเหลือ ${dbItem.stock_qty})`);
      }
      const unitPrice = Number(item.unit_price ?? dbItem.selling_price);
      subtotalAmount += unitPrice * qty;
      validatedItems.push({
        item_id: dbItem.item_id,
        qty,
        unit_cost: Number(dbItem.cost_price),
        unit_price: unitPrice,
        serial_number: item.serial_number || null,
        warranty_days: Number(dbItem.default_warranty_days) || 0,
      });
    }

    // ตรวจสอบยอดบิลซ่อมที่แนบมาคิดเงินด้วย
    for (const rId of repair_ids) {
      const [[rep]] = await conn.query(
        'SELECT repair_id, repair_no, labor_cost, parts_total_cost, discount_amount, net_total, payment_status FROM repair_orders WHERE repair_id = ? FOR UPDATE',
        [rId]
      );
      if (!rep) throw new Error(`ไม่พบใบงานซ่อม ID: ${rId}`);
      if (rep.payment_status === 'paid') throw new Error(`ใบงาน ${rep.repair_no} ชำระเงินไปแล้ว`);

      const repairPayable = Number(rep.net_total) > 0
        ? Number(rep.net_total)
        : Number(rep.labor_cost) + Number(rep.parts_total_cost) - Number(rep.discount_amount);

      subtotalAmount += repairPayable;

      await conn.query(
        `UPDATE repair_orders
         SET payment_status = 'paid',
             net_total = ?,
             status = CASE WHEN status IN ('received', 'diagnosing', 'waiting_quote', 'waiting_parts', 'repairing') THEN 'completed' ELSE status END,
             repaired_at = COALESCE(repaired_at, NOW())
         WHERE repair_id = ?`,
        [repairPayable, rId]
      );
    }

    const discount = Math.max(0, Number(discount_amount) || 0);
    const grandTotal = Math.max(0, subtotalAmount - discount);

    // บันทึกหัวบิลขาย (เฉพาะกรณีมีสินค้า หรือบันทึกบิลรวม)
    let saleId = null;
    if (validatedItems.length > 0 || repair_ids.length > 0) {
      const [saleRes] = await conn.query(
        `INSERT INTO sales (invoice_no, customer_id, staff_id, subtotal_amount, discount_amount, vat_amount, grand_total, payment_method, sale_status, note)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'completed', ?)`,
        [
          invoiceNo,
          customer_id || null,
          req.session.user.staff_id,
          subtotalAmount,
          discount,
          grandTotal,
          payment_method,
          repair_ids.length > 0 ? `รวมชำระบิลซ่อม (${repair_ids.join(',')}) ${note}`.trim() : note || null,
        ]
      );
      saleId = saleRes.insertId;

      for (const vItem of validatedItems) {
        const expireExpr = vItem.warranty_days > 0 ? `DATE_ADD(NOW(), INTERVAL ${vItem.warranty_days} DAY)` : 'NULL';
        await conn.query(
          `INSERT INTO sale_items (sale_id, item_id, qty, unit_cost, unit_price, serial_number, warranty_days, warranty_expire_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ${expireExpr})`,
          [saleId, vItem.item_id, vItem.qty, vItem.unit_cost, vItem.unit_price, vItem.serial_number, vItem.warranty_days]
        );
      }
    }

    await conn.commit();
    res.status(201).json({
      success: true,
      message: `ชำระเงินสำเร็จ เลขที่ใบเสร็จ ${invoiceNo}`,
      invoice_no: invoiceNo,
      sale_id: saleId,
      grand_total: grandTotal,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Create sale error:', err);
    res.status(400).json({ success: false, message: err.message || 'ไม่สามารถบันทึกการขายได้' });
  } finally {
    conn.release();
  }
});

// ==================== REPAIR ORDERS API ====================
app.get('/api/repairs', requireAuth, async (req, res) => {
  try {
    const { status = '', search = '' } = req.query;
    const conditions = ['1=1'];
    const params = [];

    if (status && status !== 'all') {
      conditions.push('r.status = ?');
      params.push(status);
    }
    if (search.trim()) {
      conditions.push('(r.repair_no LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR r.device_model LIKE ? OR r.serial_number LIKE ?)');
      const kw = `%${search.trim()}%`;
      params.push(kw, kw, kw, kw, kw);
    }

    const [repairs] = await pool.query(
      `SELECT r.*, c.full_name AS customer_name, c.phone AS customer_phone, c.customer_code,
              s.full_name AS technician_name
       FROM repair_orders r
       JOIN customers c ON r.customer_id = c.customer_id
       LEFT JOIN staff s ON r.technician_id = s.staff_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.repair_id DESC`,
      params
    );

    res.json({ success: true, repairs });
  } catch (err) {
    console.error('Repairs GET error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถโหลดข้อมูลงานซ่อมได้' });
  }
});

app.get('/api/repairs/:id', requireAuth, async (req, res) => {
  try {
    const repairId = Number(req.params.id);
    const [[repair]] = await pool.query(
      `SELECT r.*,
              c.full_name AS customer_name,
              c.phone AS customer_phone,
              c.customer_code,
              s.full_name AS technician_name
       FROM repair_orders r
       JOIN customers c ON r.customer_id = c.customer_id
       LEFT JOIN staff s ON r.technician_id = s.staff_id
       WHERE r.repair_id = ?`,
      [repairId]
    );
    if (!repair) return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อม' });

    const [parts] = await pool.query(
      `SELECT rp.*, p.sku, p.item_name
       FROM repair_parts rp
       JOIN products_parts p ON rp.item_id = p.item_id
       WHERE rp.repair_id = ?
       ORDER BY rp.repair_part_id ASC`,
      [repairId]
    );

    res.json({ success: true, repair, parts });
  } catch (err) {
    console.error('Repair detail error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถโหลดรายละเอียดใบงานได้' });
  }
});

function buildYearMonthPrefix(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}${month}`;
}

async function generateUniqueRepairNo(conn, date = new Date()) {
  const ym = buildYearMonthPrefix(date);
  const prefix = `REP-${ym}-`;

  const [[lastRow]] = await conn.query(
    `SELECT repair_no
     FROM repair_orders
     WHERE repair_no LIKE ?
     ORDER BY repair_no DESC
     LIMIT 1
     FOR UPDATE`,
    [`${prefix}%`]
  );

  let nextSeq = 1;
  if (lastRow && typeof lastRow.repair_no === 'string') {
    const match = lastRow.repair_no.match(/^REP-\d{6}-(\d+)$/);
    if (match) {
      nextSeq = Number(match[1]) + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

async function generateNextCustomerCode(conn) {
  const [[lastRow]] = await conn.query(
    `SELECT customer_code
     FROM customers
     WHERE customer_code REGEXP '^CUST-[0-9]+$'
     ORDER BY CAST(SUBSTRING(customer_code, 6) AS UNSIGNED) DESC
     LIMIT 1`
  );

  const lastNumber = lastRow ? Number(String(lastRow.customer_code).replace(/^CUST-/, '')) : 0;
  const nextNumber = lastNumber + 1;
  return `CUST-${String(nextNumber).padStart(4, '0')}`;
}

app.post('/api/repairs', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const {
      customer_id,
      customer_name,
      customer_phone,
      device_type,
      device_brand,
      device_model,
      serial_number,
      accessories_received,
      symptom_reported,
      estimated_cost = 0,
      warranty_days = 30,
    } = req.body;

    let resolvedCustomerId = customer_id ? Number(customer_id) : null;
    if (resolvedCustomerId) {
      const [[cus]] = await conn.query(
        'SELECT customer_id FROM customers WHERE customer_id = ? LIMIT 1',
        [resolvedCustomerId]
      );
      if (!cus) resolvedCustomerId = null;
    }

    const cleanPhone = String(customer_phone || '').trim();
    const cleanName = String(customer_name || '').trim();

    if (!resolvedCustomerId && cleanPhone) {
      const [[byPhone]] = await conn.query(
        'SELECT customer_id FROM customers WHERE phone = ? LIMIT 1',
        [cleanPhone]
      );
      if (byPhone) resolvedCustomerId = byPhone.customer_id;
    }

    if (!resolvedCustomerId) {
      if (!cleanName || !cleanPhone) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: 'กรุณาระบุชื่อลูกค้าและเบอร์โทรศัพท์สำหรับสร้างข้อมูลลูกค้าใหม่',
        });
      }

      const maxCusAttempts = 5;
      for (let attempt = 1; attempt <= maxCusAttempts; attempt++) {
        const customerCode = await generateNextCustomerCode(conn);
        try {
          const [insertCus] = await conn.query(
            `INSERT INTO customers (customer_code, full_name, phone)
             VALUES (?, ?, ?)`,
            [customerCode, cleanName, cleanPhone]
          );
          resolvedCustomerId = insertCus.insertId;
          break;
        } catch (cusErr) {
          if (cusErr.code === 'ER_DUP_ENTRY' && attempt < maxCusAttempts) {
            continue;
          }
          throw cusErr;
        }
      }
    }

    const estCost = Math.max(0, Number(estimated_cost) || 0);
    const warDays = Math.max(0, Number(warranty_days) || 0);
    const technicianId = req.session?.user?.staff_id ?? null;

    let result = null;
    let repairNo = null;
    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      repairNo = await generateUniqueRepairNo(conn);
      try {
        const [insertRes] = await conn.query(
          `INSERT INTO repair_orders (
            customer_id, technician_id, device_type, device_brand, device_model, serial_number,
            accessories_received, symptom_reported, estimated_cost, warranty_days, status, repair_no
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?)`,
          [
            resolvedCustomerId,
            technicianId,
            String(device_type || '').trim(),
            String(device_brand || '').trim() || null,
            String(device_model || '').trim() || null,
            String(serial_number || '').trim() || null,
            String(accessories_received || '').trim() || null,
            String(symptom_reported || '').trim(),
            estCost,
            warDays,
            repairNo,
          ]
        );
        result = insertRes;
        break;
      } catch (insertErr) {
        if (insertErr.code === 'ER_DUP_ENTRY' && attempt < maxAttempts) {
          continue;
        }
        throw insertErr;
      }
    }

    await conn.commit();
    return res.json({
      success: true,
      repair_id: result.insertId,
      repair_no: repairNo,
      customer_id: resolvedCustomerId,
      message: `เปิดใบงานซ่อมเรียบร้อยแล้ว (#${repairNo})`,
    });
  } catch (err) {
    await conn.rollback();
    console.error('POST /api/repairs error:', err);
    return res.status(500).json({ success: false, message: 'ไม่สามารถเปิดใบงานซ่อมได้' });
  } finally {
    conn.release();
  }
});

app.get('/api/repairs', requireAuth, async (req, res) => {
  try {
    const { status = 'all', search = '', page, limit } = req.query;
    const conditions = [];
    const params = [];

    if (status && status !== 'all') {
      conditions.push('status = ?');
      params.push(status);
    }

    if (search && String(search).trim() !== '') {
      const kw = `%${String(search).trim()}%`;
      conditions.push(
        '(repair_no LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR device_type LIKE ? OR device_brand LIKE ? OR device_model LIKE ?)'
      );
      params.push(kw, kw, kw, kw, kw, kw);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM repair_orders ${whereClause}`,
      params
    );

    let sql = `SELECT * FROM repair_orders ${whereClause} ORDER BY repair_id DESC`;
    const queryParams = [...params];

    const pageNum = Number(page);
    const limitNum = Number(limit);
    if (pageNum > 0 && limitNum > 0) {
      const offset = (pageNum - 1) * limitNum;
      sql += ' LIMIT ? OFFSET ?';
      queryParams.push(limitNum, offset);
    }

    const [repairs] = await pool.query(sql, queryParams);

    return res.json({
      success: true,
      repairs,
      pagination: {
        totalItems: Number(total),
        page: pageNum > 0 ? pageNum : 1,
        limit: limitNum > 0 ? limitNum : Number(total) || 10,
        totalPages: limitNum > 0 ? Math.max(1, Math.ceil(Number(total) / limitNum)) : 1,
      },
    });
  } catch (err) {
    console.error('Get repairs error:', err);
    return res.status(500).json({ success: false, message: 'ไม่สามารถโหลดรายการใบงานซ่อมได้' });
  }
});

app.put('/api/repairs/:id', requireAuth, async (req, res) => {
  try {
    const repairId = Number(req.params.id);
    const {
      status,
      diagnosis_detail,
      labor_cost,
      discount_amount,
      warranty_days,
      technician_id,
    } = req.body;

    const [[existing]] = await pool.query('SELECT * FROM repair_orders WHERE repair_id = ?', [repairId]);
    if (!existing) return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อม' });

    const newStatus = status || existing.status;
    const newLabor = labor_cost !== undefined ? Number(labor_cost) : Number(existing.labor_cost);
    const newDiscount = discount_amount !== undefined ? Number(discount_amount) : Number(existing.discount_amount);
    const partsTotal = Number(existing.parts_total_cost);
    const newNetTotal = Math.max(0, newLabor + partsTotal - newDiscount);
    const newWarrantyDays = warranty_days !== undefined ? Number(warranty_days) : Number(existing.warranty_days);
    const newTechnicianId =
      technician_id !== undefined
        ? technician_id === '' || technician_id === null
          ? null
          : Number(technician_id)
        : existing.technician_id;

    const setRepairedAt = newStatus === 'completed' && !existing.repaired_at ? ', repaired_at = NOW()' : '';
    const setDeliveredAt = newStatus === 'delivered' && !existing.delivered_at ? ', delivered_at = NOW()' : '';

    await pool.query(
      `UPDATE repair_orders
       SET status = ?,
           diagnosis_detail = ?,
           labor_cost = ?,
           discount_amount = ?,
           net_total = ?,
           warranty_days = ?,
           technician_id = ?
           ${setRepairedAt}
           ${setDeliveredAt}
       WHERE repair_id = ?`,
      [
        newStatus,
        diagnosis_detail !== undefined ? diagnosis_detail : existing.diagnosis_detail,
        newLabor,
        newDiscount,
        newNetTotal,
        newWarrantyDays,
        newTechnicianId,
        repairId,
      ]
    );

    res.json({ success: true, message: 'บันทึกอัปเดตใบงานซ่อมเรียบร้อยแล้ว' });
  } catch (err) {
    console.error('Update repair error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถอัปเดตใบงานซ่อมได้' });
  }
});

// เบิกอะไหล่เข้าใบงานซ่อม (Trigger trg_after_repair_part_insert จะตัดสต็อกและอัปเดตยอดรวมให้อัตโนมัติ)
app.post('/api/repairs/:id/parts', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const repairId = Number(req.params.id);
    const { items = [], remark = '' } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'กรุณาเลือกรายการอะไหล่อย่างน้อย 1 รายการ' });
    }

    await conn.beginTransaction();

    const [[repair]] = await conn.query('SELECT repair_id, diagnosis_detail FROM repair_orders WHERE repair_id = ?', [repairId]);
    if (!repair) throw new Error('ไม่พบใบงานซ่อมที่ระบุ');

    for (const item of items) {
      const [[part]] = await conn.query(
        'SELECT item_id, item_name, cost_price, selling_price, stock_qty FROM products_parts WHERE item_id = ? FOR UPDATE',
        [item.item_id]
      );
      if (!part) throw new Error(`ไม่พบอะไหล่ ID: ${item.item_id}`);
      const qty = Math.max(1, Number(item.qty) || 1);
      if (part.stock_qty < qty) {
        throw new Error(`อะไหล่ "${part.item_name}" คงเหลือไม่เพียงพอ (เหลือ ${part.stock_qty})`);
      }

      await conn.query(
        `INSERT INTO repair_parts (repair_id, item_id, qty, unit_cost, unit_price)
         VALUES (?, ?, ?, ?, ?)`,
        [repairId, part.item_id, qty, part.cost_price, part.selling_price]
      );
    }

    if (remark && remark.trim()) {
      const updatedNote = [repair.diagnosis_detail, `[เบิกอะไหล่]: ${remark.trim()}`].filter(Boolean).join('\n');
      await conn.query('UPDATE repair_orders SET diagnosis_detail = ? WHERE repair_id = ?', [updatedNote, repairId]);
    }

    await conn.commit();
    res.status(201).json({ success: true, message: 'เบิกอะไหล่และตัดสต็อกเรียบร้อยแล้ว' });
  } catch (err) {
    await conn.rollback();
    console.error('Add repair parts error:', err);
    res.status(400).json({ success: false, message: err.message || 'ไม่สามารถเบิกอะไหล่ได้' });
  } finally {
    conn.release();
  }
});

app.delete('/api/repairs/:repairId/parts/:partId', requireAuth, async (req, res) => {
  try {
    const repairId = Number(req.params.repairId);
    const partId = Number(req.params.partId);
    // Trigger trg_after_repair_part_delete จะคืนสต็อกและคำนวณยอดใหม่ให้อัตโนมัติ
    await pool.query('DELETE FROM repair_parts WHERE repair_part_id = ? AND repair_id = ?', [partId, repairId]);
    res.json({ success: true, message: 'ลบรายการอะไหล่และคืนสต็อกแล้ว' });
  } catch (err) {
    console.error('Delete repair part error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถลบรายการอะไหล่ได้' });
  }
});

// ==================== CANCEL REPAIR ORDER ====================
app.post('/api/repairs/:id/cancel', requireAuth, async (req, res) => {
  const repairId = Number(req.params.id);
  const { reason = 'ยกเลิกรายการโดยเจ้าหน้าที่' } = req.body;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [[repair]] = await conn.query(
      'SELECT repair_id, repair_no, status, diagnosis_detail FROM repair_orders WHERE repair_id = ? FOR UPDATE',
      [repairId]
    );

    if (!repair) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อมที่ต้องการยกเลิก' });
    }

    if (repair.status === 'cancelled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `ใบงาน ${repair.repair_no} ถูกยกเลิกไปแล้ว` });
    }

    if (repair.status === 'delivered') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'ใบงานที่ส่งมอบเครื่องแล้วไม่สามารถยกเลิกได้' });
    }

    // คืนอะไหล่ที่เบิกใช้ในใบงานนี้กลับเข้าสต็อก
    const [usedParts] = await conn.query(
      'SELECT item_id, qty FROM repair_parts WHERE repair_id = ?',
      [repairId]
    );

    for (const part of usedParts) {
      await conn.query(
        'UPDATE products_parts SET stock_qty = stock_qty + ? WHERE item_id = ?',
        [Number(part.qty), Number(part.item_id)]
      );
      await conn.query(
        `INSERT INTO stock_movements (item_id, movement_type, qty_change, reference_no, staff_id, note)
         VALUES (?, 'in_return', ?, ?, ?, ?)`,
        [Number(part.item_id), Number(part.qty), repair.repair_no, req.session.user.staff_id, `คืนอะไหล่จากการยกเลิกใบงาน ${repair.repair_no}`]
      );
    }

    const updatedDiag = [
      repair.diagnosis_detail,
      `[ยกเลิกใบงาน]: ${String(reason).trim() || 'ยกเลิกรายการ'}`,
    ]
      .filter(Boolean)
      .join('\n');

    await conn.query(
      `UPDATE repair_orders
       SET status = 'cancelled',
           diagnosis_detail = ?
       WHERE repair_id = ?`,
      [updatedDiag, repairId]
    );

    await conn.commit();
    return res.json({
      success: true,
      message: `ยกเลิกใบงาน ${repair.repair_no} และคืนอะไหล่เข้าคลังเรียบร้อยแล้ว`,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Cancel repair error:', err);
    return res.status(500).json({ success: false, message: 'ไม่สามารถยกเลิกใบงานได้' });
  } finally {
    conn.release();
  }
});

// ==================== WARRANTY API ====================
app.get('/api/warranties', requireAuth, async (req, res) => {
  try {
    const {
      page = '1',
      limit = '10',
      status = 'all',
      search = '',
    } = req.query;

    const [rows] = await pool.query(
      `SELECT v.*, r.symptom_reported, r.diagnosis_detail, r.net_total, r.payment_status, r.is_warranty_claim
       FROM vw_repair_warranty_check v
       JOIN repair_orders r ON v.repair_id = r.repair_id
       WHERE r.status IN ('completed', 'delivered')
       ORDER BY v.repair_id DESC`
    );

    const classifyWarranty = (w) => {
      if (!w.delivered_at) return 'pending';
      if (w.warranty_status === 'อยู่ในประกัน') return 'active';
      return 'expired';
    };

    const counts = {
      all: rows.length,
      pending: 0,
      active: 0,
      expired: 0,
    };

    for (const row of rows) {
      const cls = classifyWarranty(row);
      counts[cls] += 1;
    }

    const normalizedStatus = ['all', 'pending', 'active', 'expired'].includes(status)
      ? status
      : 'all';
    const kw = String(search || '').trim().toLowerCase();

    const filtered = rows.filter((w) => {
      const cls = classifyWarranty(w);
      if (normalizedStatus !== 'all' && cls !== normalizedStatus) return false;
      if (kw) {
        const hay = [
          w.repair_no,
          w.customer_name,
          w.customer_phone,
          w.device_type,
          w.device_brand,
          w.device_model,
          w.serial_number,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / parsedLimit));
    const safePage = Math.min(Math.max(1, parseInt(page, 10) || 1), totalPages);
    const startIdx = (safePage - 1) * parsedLimit;
    const pagedWarranties = filtered.slice(startIdx, startIdx + parsedLimit);

    res.json({
      success: true,
      warranties: pagedWarranties,
      counts,
      pagination: {
        page: safePage,
        limit: parsedLimit,
        totalItems,
        totalPages,
      },
    });
  } catch (err) {
    console.error('Warranties GET error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถดึงข้อมูลการรับประกันได้' });
  }
});

// ส่งมอบเครื่องให้ลูกค้า (ตั้งค่า delivered_at = NOW() เพื่อเริ่มนับวันรับประกันอัตโนมัติ)
app.post('/api/warranties/:id/deliver', requireAuth, async (req, res) => {
  try {
    const repairId = Number(req.params.id);
    const [[repair]] = await pool.query('SELECT repair_id, repair_no, delivered_at FROM repair_orders WHERE repair_id = ?', [repairId]);
    if (!repair) return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อม' });

    await pool.query(
      `UPDATE repair_orders
       SET status = 'delivered',
           delivered_at = COALESCE(delivered_at, NOW()),
           repaired_at = COALESCE(repaired_at, NOW())
       WHERE repair_id = ?`,
      [repairId]
    );
    res.json({ success: true, message: `ส่งมอบเครื่องใบงาน ${repair.repair_no} และเริ่มนับวันรับประกันแล้ว` });
  } catch (err) {
    console.error('Deliver repair error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถส่งมอบเครื่องได้' });
  }
});

// เปิดใบงานเคลมประกันจากใบงานเดิม
app.post('/api/warranties/:id/claim', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const parentId = Number(req.params.id);
    const { symptom_reported = 'เคลมประกันอาการเดิม' } = req.body;

    await conn.beginTransaction();
    const [[parent]] = await conn.query('SELECT * FROM repair_orders WHERE repair_id = ?', [parentId]);
    if (!parent) throw new Error('ไม่พบใบงานต้นทาง');

    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [[lastRep]] = await conn.query(
      'SELECT repair_no FROM repair_orders WHERE repair_no LIKE ? ORDER BY repair_id DESC LIMIT 1',
      [`REP-${ym}-%`]
    );
    let repSeq = 1;
    if (lastRep && lastRep.repair_no) {
      const m = lastRep.repair_no.match(/(\d+)$/);
      if (m) repSeq = parseInt(m[1], 10) + 1;
    }
    const claimNo = `REP-${ym}-${String(repSeq).padStart(4, '0')}`;

    await conn.query(
      `INSERT INTO repair_orders
       (repair_no, customer_id, technician_id, device_type, device_brand, device_model, serial_number, symptom_reported, status, warranty_days, is_warranty_claim, parent_repair_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'received', ?, 1, ?)`,
      [
        claimNo,
        parent.customer_id,
        req.session.user.staff_id,
        parent.device_type,
        parent.device_brand,
        parent.device_model,
        parent.serial_number,
        `[เคลมจาก ${parent.repair_no}] ${symptom_reported}`,
        parent.warranty_days,
        parent.repair_id,
      ]
    );

    await conn.commit();
    res.status(201).json({ success: true, message: `เปิดใบงานเคลมเลขที่ ${claimNo} เรียบร้อยแล้ว`, repair_no: claimNo });
  } catch (err) {
    await conn.rollback();
    console.error('Claim warranty error:', err);
    res.status(400).json({ success: false, message: err.message || 'ไม่สามารถเปิดใบงานเคลมได้' });
  } finally {
    conn.release();
  }
});

// ==================== CUSTOMERS API ====================
// app.get('/api/customers', requireAuth, async (req, res) => {
//   try {
//     const { search = '' } = req.query;
//     const conditions = ['1=1'];
//     const params = [];

//     if (search.trim()) {
//       conditions.push('(c.customer_code LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR c.line_id LIKE ?)');
//       const kw = `%${search.trim()}%`;
//       params.push(kw, kw, kw, kw);
//     }

//     const [customers] = await pool.query(
//       `SELECT c.*,
//               COALESCE((SELECT SUM(s.grand_total) FROM sales s WHERE s.customer_id = c.customer_id AND s.sale_status = 'completed'), 0) +
//               COALESCE((SELECT SUM(r.net_total) FROM repair_orders r WHERE r.customer_id = c.customer_id AND r.payment_status = 'paid'), 0) AS total_spent
//        FROM customers c
//        WHERE ${conditions.join(' AND ')}
//        ORDER BY c.customer_id DESC`,
//       params
//     );

//     res.json({ success: true, customers });
//   } catch (err) {
//     console.error('Customers GET error:', err);
//     res.status(500).json({ success: false, message: 'ไม่สามารถดึงข้อมูลลูกค้าได้' });
//   }
// });

app.get('/api/customers', requireAuth, async (req, res) => {
  try {
    const { search = '' } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const conditions = ['1=1'];
    const params = [];

    if (search.trim()) {
      conditions.push('(c.customer_code LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR c.line_id LIKE ?)');
      const kw = `%${search.trim()}%`;
      params.push(kw, kw, kw, kw);
    }

    const whereSql = conditions.join(' AND ');

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM customers c
       WHERE ${whereSql}`,
      params
    );

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const safeOffset = (safePage - 1) * limit;

    const [customers] = await pool.query(
      `SELECT c.*,
              COALESCE((SELECT SUM(s.grand_total) FROM sales s WHERE s.customer_id = c.customer_id AND s.sale_status = 'completed'), 0) +
              COALESCE((SELECT SUM(r.net_total) FROM repair_orders r WHERE r.customer_id = c.customer_id AND r.payment_status = 'paid'), 0) AS total_spent
       FROM customers c
       WHERE ${whereSql}
       ORDER BY c.customer_id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, safeOffset]
    );

    res.json({
      success: true,
      customers,
      pagination: {
        total,
        page: safePage,
        limit,
        totalPages,
      },
    });
  } catch (err) {
    console.error('Customers GET error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถดึงข้อมูลลูกค้าได้' });
  }
});

app.post('/api/customers', requireAuth, async (req, res) => {
  try {
    const { customer_code, full_name, phone, line_id = '', email = '', address = '', tax_id = '', note = '' } = req.body;
    if (!customer_code || !full_name || !phone) {
      return res.status(400).json({ success: false, message: 'กรุณากรอกรหัสลูกค้า ชื่อ-นามสกุล และเบอร์โทรศัพท์' });
    }

    const [result] = await pool.query(
      `INSERT INTO customers (customer_code, full_name, phone, line_id, email, address, tax_id, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customer_code.trim(),
        full_name.trim(),
        phone.trim(),
        line_id.trim() || null,
        email.trim() || null,
        address.trim() || null,
        tax_id.trim() || null,
        note.trim() || null,
      ]
    );

    res.status(201).json({ success: true, message: 'เพิ่มลูกค้าใหม่เรียบร้อยแล้ว', customer_id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'รหัสลูกค้านี้มีอยู่ในระบบแล้ว' });
    }
    console.error('Customers POST error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถเพิ่มลูกค้าได้' });
  }
});

app.put('/api/customers/:id', requireAuth, async (req, res) => {
  try {
    const customerId = Number(req.params.id);
    const { customer_code, full_name, phone, line_id = '', email = '', address = '', tax_id = '', note = '' } = req.body;

    await pool.query(
      `UPDATE customers
       SET customer_code = ?, full_name = ?, phone = ?, line_id = ?, email = ?, address = ?, tax_id = ?, note = ?
       WHERE customer_id = ?`,
      [
        customer_code.trim(),
        full_name.trim(),
        phone.trim(),
        line_id.trim() || null,
        email.trim() || null,
        address.trim() || null,
        tax_id.trim() || null,
        note.trim() || null,
        customerId,
      ]
    );

    res.json({ success: true, message: 'อัปเดตข้อมูลสมาชิกเรียบร้อยแล้ว' });
  } catch (err) {
    console.error('Customers PUT error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถแก้ไขข้อมูลสมาชิกได้' });
  }
});

app.get('/api/customers/:id/history', requireAuth, async (req, res) => {
  try {
    const customerId = Number(req.params.id);

    const [sales] = await pool.query(
      `SELECT sale_id AS id, invoice_no AS ref_no, DATE_FORMAT(sale_date, '%Y-%m-%d') AS date,
              'purchase' AS type, CONCAT('ใบเสร็จซื้อสินค้า #', invoice_no) AS detail,
              grand_total AS amount, 'สำเร็จ' AS status
       FROM sales
       WHERE customer_id = ? AND sale_status = 'completed'`,
      [customerId]
    );

    const [repairs] = await pool.query(
      `SELECT repair_id AS id, repair_no AS ref_no, DATE_FORMAT(received_at, '%Y-%m-%d') AS date,
              CASE WHEN is_warranty_claim = 1 THEN 'warranty' ELSE 'repair' END AS type,
              CONCAT('[', repair_no, '] ', device_type, ' ', COALESCE(device_model, ''), ' - ', symptom_reported) AS detail,
              net_total AS amount,
              CASE status
                WHEN 'delivered' THEN 'ส่งมอบแล้ว'
                WHEN 'completed' THEN 'ซ่อมเสร็จแล้ว'
                WHEN 'cancelled' THEN 'ยกเลิก'
                ELSE 'กำลังดำเนินการ'
              END AS status
       FROM repair_orders
       WHERE customer_id = ?`,
      [customerId]
    );

    const history = [...sales, ...repairs].sort((a, b) => (a.date < b.date ? 1 : -1));
    res.json({ success: true, history });
  } catch (err) {
    console.error('Customer history error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถดึงประวัติสมาชิกได้' });
  }
});

// ==================== DELETE CUSTOMER ====================
app.delete('/api/customers/:id', requireAuth, async (req, res) => {
  const customerId = Number(req.params.id);
  try {
    const [result] = await pool.query('DELETE FROM customers WHERE customer_id = ?', [customerId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลสมาชิก' });
    }
    return res.json({ success: true, message: 'ลบข้อมูลสมาชิกเรียบร้อยแล้ว' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({
        success: false,
        message: 'ไม่สามารถลบถาวรได้ เนื่องจากสมาชิกนี้มีประวัติการซื้อสินค้าหรือใบงานซ่อมในระบบ',
      });
    }
    console.error('Delete customer error:', err);
    return res.status(500).json({ success: false, message: 'ไม่สามารถลบข้อมูลสมาชิกได้' });
  }
});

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

// 1. ดึงรายชื่อพนักงาน
// app.get('/api/staff', requireAuth, async (req, res) => {
//   const conn = await pool.getConnection();
//   try {
//     const role = String(req.query.role || '').trim();
//     const search = String(req.query.search || '').trim();
//     const activeParam = req.query.is_active ?? req.query.status;

//     const where = [
//       'full_name IS NOT NULL',
//       "TRIM(full_name) <> ''",
//     ];
//     const params = [];

//     if (role && role !== 'all') {
//       where.push('role = ?');
//       params.push(role);
//     }

//     if (activeParam !== undefined && activeParam !== '' && activeParam !== 'all') {
//       where.push('is_active = ?');
//       params.push(normalizeIsActive(activeParam));
//     }

//     if (search) {
//       where.push('(full_name LIKE ? OR username LIKE ? OR phone LIKE ?)');
//       params.push(`%${search}%`, `%${search}%`, `%${search}%`);
//     }

//     const [rows] = await conn.query(
//       `SELECT staff_id, username, full_name, phone, role, is_active, created_at, updated_at
//        FROM staff
//        WHERE ${where.join(' AND ')}
//        ORDER BY full_name ASC, staff_id ASC`,
//       params
//     );

//     return res.json({
//       success: true,
//       staff: rows,
//     });
//   } catch (err) {
//     console.error('GET /api/staff error:', err);
//     return res.status(500).json({
//       success: false,
//       message: 'ไม่สามารถโหลดข้อมูลพนักงานได้',
//     });
//   } finally {
//     conn.release();
//   }
// });
app.get('/api/staff', requireAuth, async (req, res) => {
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
      where.push('(full_name LIKE ? OR username LIKE ? OR phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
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
app.post('/api/staff', requireAuth, requireAdmin, async (req, res) => {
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
app.put('/api/staff/:id', requireAuth, requireAdmin, async (req, res) => {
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
app.delete('/api/staff/:id', requireAuth, requireAdmin, async (req, res) => {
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

app.listen(PORT, () => {
  console.log(`SERVER IS RUNNING ON PORT: ${PORT}`);
});
