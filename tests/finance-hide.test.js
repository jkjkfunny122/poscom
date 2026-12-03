'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const createExpensesRouter = require('../routes/expenses');

async function withServer(query, run) {
  const app = express();
  app.use((req, res, next) => {
    const role = req.get('x-test-role');
    if (role) req.session = { user: { role, staff_id: 7 } };
    next();
  });
  const requireAuth = (req, res, next) => req.session ? next() : res.sendStatus(401);
  const requireAdmin = (req, res, next) => req.session.user.role === 'admin' ? next() : res.sendStatus(403);
  app.use(createExpensesRouter({ pool: { query }, requireAuth, requireAdmin }));
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  }
}

test('only admins can hide valid existing income and expense entries', async () => {
  const queries = [];
  await withServer(async (sql, params) => {
    queries.push({ sql, params });
    return [{ affectedRows: 1 }];
  }, async (base) => {
    const remove = (path, role) => fetch(`${base}${path}`, {
      method: 'DELETE', headers: role ? { 'x-test-role': role } : {},
    });
    assert.equal((await remove('/api/finance/movements/income/1')).status, 401);
    assert.equal((await remove('/api/finance/movements/income/1', 'cashier')).status, 403);
    for (const path of ['/api/finance/movements/other/1', '/api/finance/movements/expense/0',
      '/api/finance/movements/expense/9007199254740992']) {
      assert.equal((await remove(path, 'admin')).status, 400);
    }
    assert.equal(queries.length, 0);

    assert.equal((await remove('/api/finance/movements/income/1', 'admin')).status, 200);
    assert.equal((await remove('/api/finance/movements/expense/2', 'admin')).status, 200);
    assert.match(queries[0].sql, /FROM sales WHERE sale_id = \? AND sale_status = 'completed'/);
    assert.match(queries[1].sql, /FROM expense_entries WHERE expense_id = \?/);
    assert.deepEqual(queries[0].params, ['income', 7, 1]);
    assert.deepEqual(queries[1].params, ['expense', 7, 2]);
  });
});

test('missing or already hidden movements are not reported as successful', async () => {
  await withServer(async () => [{ affectedRows: 0 }], async (base) => {
    const response = await fetch(`${base}/api/finance/movements/expense/42`, {
      method: 'DELETE', headers: { 'x-test-role': 'admin' },
    });
    assert.equal(response.status, 404);
    assert.equal((await response.json()).success, false);
  });
  await withServer(async () => {
    const error = new Error('duplicate');
    error.code = 'ER_DUP_ENTRY';
    throw error;
  }, async (base) => {
    const response = await fetch(`${base}/api/finance/movements/expense/42`, {
      method: 'DELETE', headers: { 'x-test-role': 'admin' },
    });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).success, false);
  });
});

test('finance list, export and summary exclude hidden income and expenses', async () => {
  const queries = [];
  await withServer(async (sql) => {
    queries.push(sql);
    if (sql.includes('AS total_items')) return [[{ total_items: 0 }]];
    if (sql.includes('AS revenue_amount')) {
      return [[{ revenue_amount: 0, revenue_count: 0, expense_amount: 0, expense_count: 0 }]];
    }
    return [[]];
  }, async (base) => {
    for (const extra of ['', '&export=1']) {
      const response = await fetch(`${base}/api/finance/movements?date=2026-12-03${extra}`, {
        headers: { 'x-test-role': 'admin' },
      });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).success, true);
    }
    assert.equal(queries.length, 6);
    for (const sql of queries) {
      assert.match(sql, /h\.movement_type = 'income' AND h\.movement_id = s\.sale_id/);
      assert.match(sql, /h\.movement_type = 'expense' AND h\.movement_id = e\.expense_id/);
    }
    assert.match(queries[1], /LIMIT \? OFFSET \?/);
    assert.doesNotMatch(queries[4], /LIMIT \? OFFSET \?/);
  });
});
