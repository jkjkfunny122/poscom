'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const session = require('express-session');
const createApp = require('../app');
const services = require('../services');

const passThrough = (req, res, next) => next();

test('Nginx routes every declared endpoint to its own service', () => {
  const config = fs.readFileSync('nginx/poscom.conf', 'utf8');
  const locations = [...config.matchAll(/location (?:= (\/\w+)|~ (\S+)) \{[\s\S]*?proxy_pass http:\/\/127\.0\.0\.1:(\d+);/g)];
  assert.ok(locations.length > 0);

  for (const [name, service] of Object.entries(services)) {
    const router = require(`../routes/${service.route}`)({
      pool: {}, requireAuth: passThrough, requireAdmin: passThrough,
    });
    for (const layer of router.stack.filter((entry) => entry.route)) {
      const path = layer.route.path.replace(/:[^/]+/g, '1');
      const matching = locations.filter(([, exact, pattern]) => exact === path || (pattern && new RegExp(pattern).test(path)));
      assert.equal(matching.length, 1, `${name}: ${path}`);
      assert.equal(Number(matching[0][3]), service.port, `${name}: ${path}`);
    }
  }
});

test('services share login sessions and remain independent when finance restarts', async () => {
  const store = new session.MemoryStore();
  const passwordHash = crypto.createHash('md5').update('password').digest('hex');
  const pool = {
    async query(sql, params) {
      if (sql.includes('FROM staff WHERE username')) {
        return [[{ staff_id: 1, username: params[0], password_hash: passwordHash,
          full_name: 'Test', role: params[0] === 'admin' ? 'admin' : 'cashier', is_active: 1 }]];
      }
      if (sql.includes('FROM categories')) return [[]];
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  const middleware = () => session({
    secret: 'test-secret-with-at-least-32-characters',
    store, resave: false, saveUninitialized: false, rolling: true,
  });
  const servers = new Set();
  async function start(service) {
    const app = createApp({ service, pool, sessionMiddleware: middleware() });
    const server = await new Promise((resolve) => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });
    servers.add(server);
    return { server, url: `http://127.0.0.1:${server.address().port}` };
  }
  async function stop(server) {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    servers.delete(server);
  }

  try {
    const web = await start('web');
    const auth = await start('auth');
    const inventory = await start('inventory');
    let finance = await start('finance');
    const login = async (username) => {
      const response = await fetch(`${auth.url}/login`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password: 'password' }),
      });
      assert.equal(response.status, 200);
      return response.headers.get('set-cookie').split(';')[0];
    };

    assert.equal((await fetch(`${finance.url}/api/finance/movements`)).status, 401);
    const cashierCookie = await login('cashier');
    assert.equal((await fetch(`${finance.url}/api/finance/movements`, { headers: { cookie: cashierCookie } })).status, 403);
    const cookie = await login('admin');
    const headers = { cookie };
    assert.equal((await fetch(`${finance.url}/api/finance/movements?date=invalid`, { headers })).status, 400);
    assert.equal((await fetch(`${finance.url}/api/categories`, { headers })).status, 404);
    assert.equal((await fetch(`${inventory.url}/api/categories`, { headers })).status, 200);
    assert.equal((await fetch(`${web.url}/public/finance.html`, { headers })).status, 200);
    assert.equal((await fetch(`${web.url}/api/expenses`, { headers })).status, 404);

    await stop(finance.server);
    assert.equal((await fetch(`${inventory.url}/api/categories`, { headers })).status, 200);
    finance = await start('finance');
    assert.equal((await fetch(`${finance.url}/api/finance/movements?date=invalid`, { headers })).status, 400);
    assert.equal((await fetch(`${auth.url}/logout`, { headers, redirect: 'manual' })).status, 302);
    assert.equal((await fetch(`${finance.url}/api/finance/movements`, { headers })).status, 401);
  } finally {
    await Promise.all([...servers].map(stop));
  }
});

test('unknown services fail explicitly', () => {
  assert.throws(() => createApp({ service: 'typo', pool: {}, sessionMiddleware: passThrough }), /Unknown service/);
});

test('PM2 configuration passes the correct service argument to every process', () => {
  const { apps } = require('../ecosystem.config.cjs');
  const names = ['web', ...Object.keys(services)];
  assert.equal(apps.length, names.length);
  for (const service of names) {
    const app = apps.find((entry) => entry.name === `pos-${service}`);
    assert.ok(app, service);
    assert.deepEqual(app.args, [service]);
    assert.equal(app.script, require.resolve('../main.js'));
  }
});

test('Tailwind runs as a separate PM2 watcher and stays active without stdin', () => {
  const { apps } = require('../ecosystem.tailwind.config.cjs');
  assert.equal(apps.length, 1);
  assert.equal(apps[0].name, 'pos-tailwind');
  assert.ok(apps[0].args.includes('--watch=always'));
  assert.ok(fs.existsSync(apps[0].script));
  assert.ok(!require('../ecosystem.config.cjs').apps.some((app) => app.name === 'pos-tailwind'));
});

test('a service loads only its own route module', () => {
  const script = `
    const createApp = require('./app');
    createApp({ service: 'finance', pool: {}, sessionMiddleware: (req, res, next) => next() });
    const loaded = Object.keys(require.cache);
    if (!loaded.includes(require.resolve('./routes/expenses'))) process.exit(1);
    if (loaded.includes(require.resolve('./routes/repairs'))) process.exit(2);
  `;
  execFileSync(process.execPath, ['-e', script]);
});
