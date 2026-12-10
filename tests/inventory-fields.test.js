'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const express = require('express');
const createInventoryRouter = require('../routes/inventory');

async function withServer(run, query) {
  const queries = [];
  const conn = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql, params) {
      queries.push({ sql, params });
      if (sql.startsWith('SELECT item_id')) return [[{ item_id: 1 }]];
      return [{ insertId: 1, affectedRows: 1 }];
    },
  };
  const app = express();
  app.use(express.json());
  app.use(createInventoryRouter({
    pool: { async getConnection() { return conn; }, query },
    requireAuth: (req, res, next) => next(),
    requireAdmin: (req, res, next) => next(),
  }));
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  try {
    await run(`http://127.0.0.1:${server.address().port}`, queries);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  }
}

test('create and edit inventory without writing cost or stock', async () => {
  await withServer(async (base, queries) => {
    const body = { sku: 'A', item_name: 'Item', selling_price: 50, min_stock_alert: 3 };
    for (const [method, path, status] of [['POST', '/api/inventory', 201], ['PUT', '/api/inventory/1', 200]]) {
      const response = await fetch(base + path, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      assert.equal(response.status, status);
      assert.equal((await response.json()).success, true);
    }
    assert.equal(queries.length, 3);
    for (const query of queries) {
      assert.doesNotMatch(query.sql, /cost_price|stock_qty|stock_movements/);
    }
    assert.equal(queries[0].params.length, 10);
    assert.equal(queries[2].params.length, 10);
  });
});

test('obsolete cost or stock fields are rejected without changing data', async () => {
  await withServer(async (base, queries) => {
    for (const [method, path] of [['POST', '/api/inventory'], ['PUT', '/api/inventory/1']]) {
      for (const field of ['cost_price', 'stock_qty']) {
        const response = await fetch(base + path, {
          method, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sku: 'A', item_name: 'Item', [field]: 0 }),
        });
        assert.equal(response.status, 400);
        assert.equal((await response.json()).success, false);
      }
    }
    assert.equal(queries.length, 0);
  });
});

test('inventory forms omit cost and stock fields from their payloads', () => {
  const html = fs.readFileSync('public/inventory.html', 'utf8');
  for (const id of ['inv-cost', 'inv-stock', 'create-inv-cost', 'create-inv-stock']) {
    assert.doesNotMatch(html, new RegExp(`id="${id}"`));
  }
  const script = html.match(/function getInventoryPayload\(prefix\) \{[\s\S]*?\n    \}/)[0];
  const context = {
    document: { getElementById: (id) => ({ value: id }) },
  };
  vm.runInNewContext(script, context);
  for (const prefix of ['inv', 'create-inv']) {
    const payload = context.getInventoryPayload(prefix);
    assert.equal(Object.hasOwn(payload, 'cost_price'), false);
    assert.equal(Object.hasOwn(payload, 'stock_qty'), false);
    assert.equal(payload.selling_price, `${prefix}-price`);
  }
});

test('inventory list and low-stock counts use lot quantities', async () => {
  const queries = [];
  const query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('AS total_filtered')) return [[{ total_filtered: 2 }]];
    if (sql.includes('c.category_name\n')) {
      return [[{ sku: 'A', stock_qty: '5' }, { sku: 'B', stock_qty: 0 }]];
    }
    if (sql.includes('AS item_count')) return [[]];
    if (sql.includes('AS low_stock_items')) return [[{ total_items: 3, low_stock_items: 2, inactive_items: 1 }]];
    throw new Error('Unexpected query');
  };
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/inventory?low_stock=1`);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(data.items.map((item) => item.stock_qty), [5, 0]);
    assert.equal(data.pagination.total_items, 2);
    assert.equal(data.summary.low_stock_items, 2);
    assert.equal(queries.length, 4);
    for (const index of [0, 1, 3]) {
      assert.match(queries[index].sql, /SELECT barcode, SUM\(quantity\) AS stock_qty\s+FROM product_lots\s+WHERE status = 'active'\s+GROUP BY barcode/);
      assert.match(queries[index].sql, /lots\.barcode = p\.sku/);
      assert.match(queries[index].sql, /COALESCE\(lots\.stock_qty, 0\)/);
    }
    assert.match(queries[0].sql, /COALESCE\(lots\.stock_qty, 0\) <= p\.min_stock_alert/);
    assert.match(queries[3].sql, /COALESCE\(lots\.stock_qty, 0\) <= p\.min_stock_alert/);
  }, query);
});
