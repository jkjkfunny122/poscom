'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const createInventoryRouter = require('../routes/inventory');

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
  db.exec(`
    CREATE TABLE products_parts (item_id INTEGER PRIMARY KEY, sku TEXT UNIQUE, item_name TEXT,
      item_type TEXT, category_id INTEGER, brand TEXT, model_spec TEXT, selling_price REAL,
      min_stock_alert INTEGER, default_warranty_days INTEGER, location_bin TEXT, is_active INTEGER,
      created_at TEXT, updated_at TEXT);
    CREATE TABLE categories (category_id INTEGER, category_name TEXT, category_type TEXT);
    CREATE TABLE product_lots (lot_id INTEGER PRIMARY KEY, barcode TEXT, cost_price REAL,
      received_date TEXT, quantity INTEGER, expiration_date TEXT, status TEXT DEFAULT 'active');
    CREATE TABLE staff (staff_id INTEGER, full_name TEXT);
    CREATE TABLE stock_movements (movement_id INTEGER PRIMARY KEY, item_id INTEGER, lot_id INTEGER,
      movement_type TEXT, qty_change INTEGER, reference_no TEXT, staff_id INTEGER, note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    INSERT INTO products_parts VALUES
      (1,'A','Alpha','product',NULL,'','',100,3,0,'',1,'',''),
      (2,'B','Beta','product',NULL,'','',100,1,0,'',1,'',''),
      (3,'C','Hidden','product',NULL,'','',100,1,0,'',0,'','');
    INSERT INTO staff VALUES (7, 'Staff');
  `);
  let failMovement = false;
  const query = async (sql, params = []) => {
    if (failMovement && sql.includes('INSERT INTO stock_movements')) throw new Error('test movement failure');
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
  app.use(createInventoryRouter({
    pool: { query, async getConnection() { return conn; } },
    requireAuth: (req, res, next) => next(),
    requireAdmin: (req, res, next) => next(),
  }));
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  try {
    await run(`http://127.0.0.1:${server.address().port}`, db, () => { failMovement = true; });
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
    db.close();
  }
}

async function call(base, path, method = 'GET', body) {
  const response = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test('lot product suggestions search names and barcodes and return at most four active products', { skip: !DatabaseSync }, async () => {
  await withServer(async (base, db) => {
    db.exec(`
      INSERT INTO products_parts (item_id, sku, item_name, is_active)
      VALUES (4, 'SKU-01', 'Cable one', 1), (5, 'SKU-02', 'Cable two', 1),
             (6, 'SKU-03', 'Cable three', 1), (7, 'SKU-04', 'Cable four', 1),
             (8, 'SKU-05', 'Cable five', 1), (9, 'SKU-06', 'Cable hidden', 0);
    `);
    const empty = await call(base, '/api/inventory/lots/products');
    assert.equal(empty.data.items.length, 4);
    const byName = await call(base, '/api/inventory/lots/products?search=Cable');
    assert.equal(byName.data.items.length, 4);
    assert.ok(byName.data.items.every((item) => item.item_name.startsWith('Cable') && item.sku !== 'SKU-06'));
    const byBarcode = await call(base, '/api/inventory/lots/products?search=SKU-05');
    assert.deepEqual(byBarcode.data.items, [{ sku: 'SKU-05', item_name: 'Cable five' }]);
    assert.equal((await call(base, '/api/inventory/lots/products?search=SKU-06')).data.items.length, 0);
  });
});

test('lot search matches displayed lot codes, including partial and lowercase codes', { skip: !DatabaseSync }, async () => {
  await withServer(async (base, db) => {
    db.exec(`
      INSERT INTO product_lots (lot_id, barcode, cost_price, quantity, status)
      VALUES (1, 'A', 10, 1, 'active'), (12, 'B', 20, 1, 'cancelled');
    `);
    for (const search of ['LOT-1', 'lot-1', 'OT-1', '1']) {
      const result = await call(base, `/api/inventory/lots?search=${encodeURIComponent(search)}&status=active`);
      assert.equal(result.status, 200);
      assert.deepEqual(result.data.lots.map((lot) => lot.lot_id), [1]);
      assert.equal(result.data.pagination.total_items, 1);
    }
    const allCodes = await call(base, '/api/inventory/lots?search=lot');
    assert.deepEqual(allCodes.data.lots.map((lot) => lot.lot_id), [12, 1]);
    assert.equal((await call(base, '/api/inventory/lots?search=LOT-99')).data.lots.length, 0);
    assert.equal((await call(base, '/api/inventory/lots?search=Beta')).data.lots[0].lot_id, 12);
    assert.equal((await call(base, '/api/inventory/lots?search=B')).data.lots[0].lot_id, 12);
  });
});

test('lot lifecycle updates stock, history and cancellation summaries', { skip: !DatabaseSync }, async () => {
  await withServer(async (base, db) => {
    const first = { barcode: 'A', cost_price: '12.50', quantity: '5', received_date: '2026-01-02', expiration_date: '2026-12-01' };
    const second = { ...first, cost_price: '20', quantity: '2', expiration_date: null };
    assert.equal((await call(base, '/api/inventory/lots', 'POST', first)).status, 201);
    assert.equal((await call(base, '/api/inventory/lots', 'POST', second)).status, 201);
    let inventory = (await call(base, '/api/inventory')).data;
    assert.equal(inventory.items.find((item) => item.sku === 'A').stock_qty, 7);
    assert.equal(inventory.items.find((item) => item.sku === 'B').stock_qty, 0);
    assert.equal(inventory.summary.low_stock_items, 1);
    assert.equal((await call(base, '/api/inventory/lots/1', 'PUT', { ...first, quantity: '1' })).status, 200);
    let history = (await call(base, '/api/inventory/movements')).data;
    assert.equal(history.summary.total_in, 7);
    assert.equal(history.summary.total_out, 4);
    assert.equal(history.summary.active_items, 3);
    assert.equal((await call(base, '/api/inventory/lots/1/cancel', 'PATCH')).status, 200);
    assert.equal((await call(base, '/api/inventory/lots/1/cancel', 'PATCH')).status, 409);
    assert.equal((await call(base, '/api/inventory/lots/1', 'PUT', first)).status, 409);
    inventory = (await call(base, '/api/inventory?low_stock=1')).data;
    assert.equal(inventory.items.find((item) => item.sku === 'A').stock_qty, 2);
    assert.equal(inventory.pagination.total_items, 2);
    history = (await call(base, '/api/inventory/movements')).data;
    assert.equal(history.summary.total_in, 2);
    assert.equal(history.summary.total_out, 0);
    assert.equal(history.summary.active_items, 1);
    assert.equal(history.movements.filter((row) => row.lot_status === 'cancelled').length, 2);
    assert.equal(db.prepare('SELECT quantity FROM product_lots WHERE lot_id = 1').get().quantity, 1);
    const cancelled = (await call(base, '/api/inventory/lots?status=cancelled&search=LOT-1')).data;
    assert.equal(cancelled.lots.length, 1);
    assert.equal(cancelled.lots[0].status, 'cancelled');
    assert.equal(cancelled.pagination.page_size, 10);
    assert.equal((await call(base, '/api/inventory/lots/99/restore', 'PATCH')).status, 404);
    assert.equal((await call(base, '/api/inventory/lots/2/restore', 'PATCH')).status, 409);
    assert.equal((await call(base, '/api/inventory/lots/1/restore', 'PATCH')).status, 200);
    assert.equal((await call(base, '/api/inventory/lots/1/restore', 'PATCH')).status, 409);
    inventory = (await call(base, '/api/inventory')).data;
    assert.equal(inventory.items.find((item) => item.sku === 'A').stock_qty, 3);
    history = (await call(base, '/api/inventory/movements')).data;
    assert.equal(history.summary.total_in, 7);
    assert.equal(history.summary.total_out, 4);
    assert.equal(history.summary.active_items, 3);
    assert.equal((await call(base, '/api/inventory/lots/products?search=Hidden')).data.items.length, 0);
  });
});

test('invalid lots are rejected and history failures roll back lot writes', { skip: !DatabaseSync }, async () => {
  await withServer(async (base, db, failMovement) => {
    const valid = { barcode: 'A', cost_price: '12.50', quantity: '2', received_date: null, expiration_date: null };
    for (const invalid of [
      { quantity: '-1' }, { quantity: '1.5' }, { quantity: '2147483648' },
      { cost_price: '-1' }, { cost_price: '1.001' }, { received_date: '2026-02-30' },
      { received_date: '2026-02-01', expiration_date: '2026-01-01' },
    ]) {
      assert.equal((await call(base, '/api/inventory/lots', 'POST', { ...valid, ...invalid })).status, 400);
    }
    assert.equal((await call(base, '/api/inventory/lots', 'POST', { ...valid, barcode: 'C' })).status, 404);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM product_lots').get().n, 0);
    assert.equal((await call(base, '/api/inventory/lots', 'POST', valid)).status, 201);
    failMovement();
    assert.equal((await call(base, '/api/inventory/lots', 'POST', valid)).status, 500);
    assert.equal((await call(base, '/api/inventory/lots/1', 'PUT', { ...valid, quantity: '4' })).status, 500);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM product_lots').get().n, 1);
    assert.equal(db.prepare('SELECT quantity FROM product_lots WHERE lot_id = 1').get().quantity, 2);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM stock_movements').get().n, 1);
  });
});

test('issuing a lot checks available stock and records the outgoing adjustment', { skip: !DatabaseSync }, async () => {
  await withServer(async (base, db) => {
    const lot = { barcode: 'A', cost_price: '12', quantity: '5' };
    assert.equal((await call(base, '/api/inventory/lots', 'POST', lot)).status, 201);
    for (const quantity of [0, -1, 1.5, 'abc', '2147483648']) {
      assert.equal((await call(base, '/api/inventory/lots/1/issue', 'POST', { quantity })).status, 400);
    }
    assert.equal((await call(base, '/api/inventory/lots/99/issue', 'POST', { quantity: 1 })).status, 404);
    assert.equal((await call(base, '/api/inventory/lots/1/issue', 'POST', { quantity: 6 })).status, 409);
    assert.equal((await call(base, '/api/inventory/lots/1/issue', 'POST', { quantity: 2 })).status, 200);
    assert.equal(db.prepare('SELECT quantity FROM product_lots WHERE lot_id = 1').get().quantity, 3);
    const movement = db.prepare('SELECT item_id, lot_id, qty_change, movement_type, staff_id FROM stock_movements WHERE qty_change < 0').get();
    assert.deepEqual({ ...movement }, { item_id: 1, lot_id: 1, qty_change: -2, movement_type: 'adjust', staff_id: 7 });
    const inventory = (await call(base, '/api/inventory')).data;
    assert.equal(inventory.items.find((item) => item.sku === 'A').stock_qty, 3);
    assert.equal((await call(base, '/api/inventory/lots/1/issue', 'POST', { quantity: 3 })).status, 200);
    assert.equal((await call(base, '/api/inventory/lots/1/issue', 'POST', { quantity: 1 })).status, 409);
    assert.equal((await call(base, '/api/inventory/lots/1/cancel', 'PATCH')).status, 200);
    assert.equal((await call(base, '/api/inventory/lots/1/issue', 'POST', { quantity: 1 })).status, 409);
    const history = (await call(base, '/api/inventory/movements')).data;
    assert.equal(history.summary.total_out, 0);
    assert.equal(history.movements.length, 3);
  });
});

test('issuing rolls back stock if the movement cannot be recorded', { skip: !DatabaseSync }, async () => {
  await withServer(async (base, db, failMovement) => {
    assert.equal((await call(base, '/api/inventory/lots', 'POST', { barcode: 'A', cost_price: '12', quantity: '5' })).status, 201);
    failMovement();
    assert.equal((await call(base, '/api/inventory/lots/1/issue', 'POST', { quantity: 2 })).status, 500);
    assert.equal(db.prepare('SELECT quantity FROM product_lots WHERE lot_id = 1').get().quantity, 5);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM stock_movements').get().n, 1);
  });
});

test('lot label barcode encoding and A4 layout calculations work accurately', () => {
  const LotLabel = require('../asset/js/lot-label');
  assert.equal(LotLabel.CODE128_PATTERNS.length, 107);
  for (let i = 0; i < 106; i += 1) {
    const sum = [...LotLabel.CODE128_PATTERNS[i]].reduce((acc, d) => acc + Number(d), 0);
    assert.equal(sum, 11, `pattern ${i} should sum to 11`);
  }
  const stopSum = [...LotLabel.CODE128_PATTERNS[106]].reduce((acc, d) => acc + Number(d), 0);
  assert.equal(stopSum, 13);

  const svg = LotLabel.renderBarcodeSvg('LOT-12');
  assert.match(svg, /^<svg /);
  assert.match(svg, /<rect /);
  assert.throws(() => LotLabel.encodeCode128B(''), /กรุณาระบุข้อมูล/);

  // 50x30 mm on A4 (usable 190x277 mm, 2mm gap): cols = floor(192/52)=3, rows = floor(279/32)=8 => 24/page
  const fit = LotLabel.calculateA4LabelLayout({ widthMm: 50, heightMm: 30, count: 20 });
  assert.deepEqual(
    { cols: fit.cols, rows: fit.rows, perPage: fit.perPage, fitsOneA4: fit.fitsOneA4, pagesNeeded: fit.pagesNeeded, remainingSlots: fit.remainingSlots },
    { cols: 3, rows: 8, perPage: 24, fitsOneA4: true, pagesNeeded: 1, remainingSlots: 4 }
  );

  const overflow = LotLabel.calculateA4LabelLayout({ widthMm: 50, heightMm: 30, count: 25 });
  assert.deepEqual(
    { fitsOneA4: overflow.fitsOneA4, pagesNeeded: overflow.pagesNeeded, overflowCount: overflow.overflowCount },
    { fitsOneA4: false, pagesNeeded: 2, overflowCount: 1 }
  );

  const tooBig = LotLabel.calculateA4LabelLayout({ widthMm: 200, heightMm: 30, count: 1 });
  assert.equal(tooBig.valid, false);
  assert.equal(tooBig.perPage, 0);
});
