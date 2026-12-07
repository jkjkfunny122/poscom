'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const createSalesRouter = require('../routes/sales');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch (error) {
  if (error.code !== 'ERR_UNKNOWN_BUILTIN_MODULE') throw error;
}

async function withServer(run) {
  const db = new DatabaseSync(':memory:');
  db.function('DATE_FORMAT', (date, format) => date);
  db.function('CONCAT', (...values) => values.join(''));
  db.function('GREATEST', (a, b) => Math.max(Number(a), Number(b)));
  db.exec(`
    CREATE TABLE categories (category_id INTEGER PRIMARY KEY, category_name TEXT);
    CREATE TABLE products_parts (
      item_id INTEGER PRIMARY KEY, sku TEXT UNIQUE, item_name TEXT, item_type TEXT,
      category_id INTEGER, brand TEXT, model_spec TEXT, cost_price REAL, selling_price REAL,
      stock_qty INTEGER, default_warranty_days INTEGER, is_active INTEGER
    );
    CREATE TABLE product_lots (
      lot_id INTEGER PRIMARY KEY, barcode TEXT, cost_price REAL,
      received_date TEXT, quantity INTEGER, expiration_date TEXT, status TEXT DEFAULT 'active'
    );
    CREATE TABLE sales (
      sale_id INTEGER PRIMARY KEY, invoice_no TEXT, customer_id INTEGER, staff_id INTEGER,
      subtotal_amount REAL, discount_amount REAL, vat_amount REAL, grand_total REAL,
      payment_method TEXT, sale_status TEXT, note TEXT
    );
    CREATE TABLE sale_items (
      sale_item_id INTEGER PRIMARY KEY, sale_id INTEGER, item_id INTEGER, qty INTEGER,
      unit_cost REAL, unit_price REAL, serial_number TEXT, warranty_days INTEGER, warranty_expire_at TEXT
    );
    INSERT INTO categories VALUES (1, 'อุปกรณ์เสริม');
    INSERT INTO products_parts VALUES
      (1, 'SKU-A', 'เมาส์ไร้สาย', 'product', 1, 'Logi', 'M100', 150, 290, 5, 0, 1),
      (2, 'SKU-B', 'คีย์บอร์ด', 'product', 1, 'Key', 'K200', 300, 590, 0, 0, 1),
      (3, 'SKU-OLD', 'สินค้าปิดขาย', 'product', 1, '', '', 100, 200, 5, 0, 0);
    INSERT INTO product_lots (lot_id, barcode, cost_price, received_date, quantity, expiration_date, status) VALUES
      (1, 'SKU-A', 140, '2026-01-01', 3, '2026-12-31', 'active'),
      (2, 'SKU-A', 160, '2026-02-01', 4, '2026-10-01', 'active'),
      (3, 'SKU-A', 120, '2026-01-15', 5, '2026-09-01', 'cancelled'),
      (4, 'SKU-B', 300, '2026-02-10', 0, NULL, 'active'),
      (5, 'SKU-OLD', 100, '2026-01-01', 5, NULL, 'active');
  `);

  const query = async (sql, params = []) => {
    const statement = db.prepare(sql.replace(/ FOR UPDATE/g, ''));
    if (/^\s*SELECT/i.test(sql)) return [statement.all(...params)];
    const result = statement.run(...params);
    return [{ insertId: Number(result.lastInsertRowid), affectedRows: Number(result.changes) }];
  };
  const conn = {
    query,
    async beginTransaction() { db.exec('BEGIN'); },
    async commit() { db.exec('COMMIT'); },
    async rollback() { db.exec('ROLLBACK'); },
    release() {},
  };

  const app = express();
  app.use(express.json());
  app.use((req, res, next) => { req.session = { user: { staff_id: 7 } }; next(); });
  app.use(createSalesRouter({
    pool: { query, async getConnection() { return conn; } },
    requireAuth: (req, res, next) => next(),
    requireAdmin: (req, res, next) => next(),
  }));

  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  try {
    await run(`http://127.0.0.1:${server.address().port}`, db);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
    db.close();
  }
}

async function call(base, path, method = 'GET', body) {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test('POS items list active lots in FEFO order and filter by LOT code or keyword', { skip: !DatabaseSync }, async () => {
  await withServer(async (base) => {
    const res = await call(base, '/api/pos/items');
    assert.equal(res.status, 200);
    // Active products + active lots only: lots 2 (exp 2026-10-01), 1 (exp 2026-12-31), 4 (qty 0)
    assert.deepEqual(res.data.items.map((item) => item.lot_id), [2, 1, 4]);

    const lotSearch = await call(base, '/api/pos/items?search=lot-1');
    assert.equal(lotSearch.status, 200);
    assert.deepEqual(lotSearch.data.items.map((item) => item.lot_id), [1]);

    const nameSearch = await call(base, '/api/pos/items?search=' + encodeURIComponent('เมาส์'));
    assert.equal(nameSearch.status, 200);
    assert.deepEqual(nameSearch.data.items.map((item) => item.lot_id), [2, 1]);
  });
});

test('POS barcode scan resolves LOT-ID and product SKU with FEFO ordering', { skip: !DatabaseSync }, async () => {
  await withServer(async (base) => {
    assert.equal((await call(base, '/api/pos/scan')).status, 400);
    assert.equal((await call(base, '/api/pos/scan?code=LOT-3')).status, 404); // cancelled lot
    assert.equal((await call(base, '/api/pos/scan?code=LOT-4')).status, 409); // out of stock

    const byLot = await call(base, '/api/pos/scan?code=lot-1');
    assert.equal(byLot.status, 200);
    assert.equal(byLot.data.mode, 'lot');
    assert.deepEqual(byLot.data.lots.map((l) => l.lot_id), [1]);

    const bySku = await call(base, '/api/pos/scan?code=SKU-A');
    assert.equal(bySku.status, 200);
    assert.equal(bySku.data.mode, 'barcode');
    assert.deepEqual(bySku.data.lots.map((l) => l.lot_id), [2, 1]);

    assert.equal((await call(base, '/api/pos/scan?code=SKU-B')).status, 409);
    assert.equal((await call(base, '/api/pos/scan?code=NOPE')).status, 404);
  });
});

test('checkout deducts selected lot quantity and records lot unit cost', { skip: !DatabaseSync }, async () => {
  await withServer(async (base, db) => {
    const overSell = await call(base, '/api/sales', 'POST', {
      items: [{ lot_id: 2, item_id: 1, qty: 5, unit_price: 290 }],
    });
    assert.equal(overSell.status, 400);

    const sale = await call(base, '/api/sales', 'POST', {
      items: [{ lot_id: 2, item_id: 1, qty: 2, unit_price: 290 }],
      discount_amount: 40,
      payment_method: 'cash',
    });
    assert.equal(sale.status, 201);
    assert.equal(sale.data.grand_total, 540);
    assert.equal(db.prepare('SELECT quantity FROM product_lots WHERE lot_id = 2').get().quantity, 2);
    assert.equal(db.prepare('SELECT unit_cost FROM sale_items WHERE sale_id = ?').get(sale.data.sale_id).unit_cost, 160);
  });
});
