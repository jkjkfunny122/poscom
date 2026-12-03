'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function createPage() {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const attributes = {};
      const listeners = {};
      const classes = new Set(['hidden']);
      elements.set(id, {
        value: '', textContent: '', innerHTML: '', required: false,
        classList: {
          toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
          add(name) { classes.add(name); },
          remove(name) { classes.delete(name); },
          contains(name) { return classes.has(name); },
        },
        getAttribute(name) { return attributes[name]; },
        setAttribute(name, value) { attributes[name] = value; },
        addEventListener(name, callback) { (listeners[name] ||= []).push(callback); },
        focus() {},
        async emit(name) {
          for (const listener of listeners[name] || []) await listener({ preventDefault() {}, target: this });
        },
        reset() {
          for (const field of ['full-name', 'username', 'phone', 'password']) element(field).value = '';
          element('role').value = 'technician';
          element('status').value = '1';
        },
      });
    }
    return elements.get(id);
  }
  for (const id of ['full-name', 'username', 'password']) {
    element(id).setAttribute('aria-describedby', `${id}-error`);
  }
  const requests = [];
  const toasts = [];
  let duplicate = false;
  const user = { staff_id: 1, full_name: 'Test User', username: 'test', role: 'technician', is_active: 1 };
  const fetch = async (url, options) => {
    requests.push({ url, options });
    if (!options) return { ok: true, json: async () => ({ success: true, staff: [user], pagination: { page: 1, totalPages: 1, total: 1 } }) };
    if (duplicate) return { ok: false, status: 409, json: async () => ({ success: false, message: 'ชื่อผู้ใช้งานซ้ำในระบบ' }) };
    return { ok: true, status: 200, json: async () => ({ success: true, message: 'สำเร็จ' }) };
  };
  const window = {
    syncNativeSelectDropdown() {},
    showAppToast: (...args) => toasts.push(args),
    location: {},
    createSiteModal(modal) {
      return {
        open(target) { modal.classList.remove('hidden'); target.focus(); },
        close() { modal.classList.add('hidden'); },
      };
    },
  };
  const html = fs.readFileSync('public/settings.html', 'utf8');
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, { document: { getElementById: element }, window, fetch, URLSearchParams, console });
  await new Promise((resolve) => setImmediate(resolve));
  requests.length = 0;
  return { element, requests, toasts, window, setDuplicate(value) { duplicate = value; } };
}

test('create form displays required errors and clears them as fields are edited', async () => {
  const page = await createPage();
  await page.element('btn-open-create').emit('click');
  page.element('full-name').value = '  ';
  await page.element('staff-form').emit('submit');
  for (const id of ['full-name', 'username', 'password']) {
    assert.equal(page.element(id).getAttribute('aria-invalid'), 'true');
    assert.equal(page.element(`${id}-error`).classList.contains('hidden'), false);
  }
  assert.equal(page.requests.length, 0);
  page.element('full-name').value = 'Test User';
  await page.element('full-name').emit('input');
  assert.equal(page.element('full-name').getAttribute('aria-invalid'), 'false');
  assert.equal(page.element('full-name-error').classList.contains('hidden'), true);
});

test('duplicate usernames show inline and edit mode keeps password optional', async () => {
  const page = await createPage();
  await page.element('btn-open-create').emit('click');
  page.element('full-name').value = 'Test User';
  page.element('username').value = 'test';
  page.element('password').value = 'secret';
  page.setDuplicate(true);
  await page.element('staff-form').emit('submit');
  assert.match(page.element('username-error').textContent, /ซ้ำ/);
  assert.equal(page.element('username').getAttribute('aria-invalid'), 'true');
  assert.equal(page.element('staff-modal').classList.contains('hidden'), false);
  assert.equal(page.toasts.length, 0);

  page.window.openEditModal(1);
  assert.equal(page.element('username-error').classList.contains('hidden'), true);
  assert.equal(page.element('password').required, false);
  page.setDuplicate(false);
  await page.element('staff-form').emit('submit');
  const update = page.requests.find((request) => request.url === '/api/staff/1');
  assert.equal(update.options.method, 'PUT');
  assert.equal(Object.hasOwn(JSON.parse(update.options.body), 'password'), false);
  assert.equal(page.element('staff-modal').classList.contains('hidden'), true);
  assert.deepEqual(page.toasts[0], ['สำเร็จ', 'success']);
});
