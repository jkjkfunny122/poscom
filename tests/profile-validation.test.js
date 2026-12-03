'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function createPage() {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const attributes = {};
      const listeners = {};
      const classes = new Set(['hidden']);
      elements.set(id, {
        value: '', textContent: '', listeners,
        classList: {
          toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
          contains(name) { return classes.has(name); },
        },
        getAttribute(name) { return attributes[name]; },
        setAttribute(name, value) { attributes[name] = value; },
        addEventListener(name, callback) { (listeners[name] ||= []).push(callback); },
        async emit(name) {
          for (const listener of listeners[name] || []) await listener({ preventDefault() {}, target: this });
        },
        reset() {
          for (const field of ['pwd-current', 'pwd-new', 'pwd-confirm']) element(field).value = '';
        },
      });
    }
    return elements.get(id);
  }
  for (const id of ['profile-fullname-input', 'pwd-current', 'pwd-new', 'pwd-confirm']) {
    element(id).setAttribute('aria-describedby', id === 'profile-fullname-input' ? 'profile-fullname-error' : `${id}-error`);
  }
  const requests = [];
  const toasts = [];
  let wrongPassword = false;
  const fetch = async (url, options) => {
    requests.push({ url, options });
    if (url === '/api/user/check') {
      return { status: 200, json: async () => ({ success: true, user: { staff_id: 1, full_name: 'Test', username: 'test', role: 'admin' } }) };
    }
    if (url === '/api/profile/password' && wrongPassword) {
      return { status: 400, json: async () => ({ success: false, message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' }) };
    }
    return { status: 200, json: async () => ({ success: true, message: 'สำเร็จ' }) };
  };
  const html = fs.readFileSync('public/profile.html', 'utf8');
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, {
    document: { getElementById: element },
    window: { showAppToast: (...args) => toasts.push(args), location: {} },
    fetch,
  });
  return { element, requests, toasts, setWrongPassword(value) { wrongPassword = value; } };
}

test('profile validation shows and clears field errors without submitting invalid input', async () => {
  const page = createPage();
  await new Promise((resolve) => setImmediate(resolve));
  page.requests.length = 0;
  const name = page.element('profile-fullname-input');
  name.value = '   ';
  await page.element('profile-info-form').emit('submit');
  assert.equal(name.getAttribute('aria-invalid'), 'true');
  assert.equal(page.element('profile-fullname-error').classList.contains('hidden'), false);
  name.value = 'Test';
  await name.emit('input');
  assert.equal(name.getAttribute('aria-invalid'), 'false');
  assert.equal(page.element('profile-fullname-error').classList.contains('hidden'), true);

  await page.element('profile-password-form').emit('submit');
  for (const id of ['pwd-current', 'pwd-new', 'pwd-confirm']) {
    assert.equal(page.element(id).getAttribute('aria-invalid'), 'true');
  }
  page.element('pwd-current').value = 'old';
  page.element('pwd-new').value = 'abc';
  page.element('pwd-confirm').value = 'different';
  await page.element('profile-password-form').emit('submit');
  assert.match(page.element('pwd-new-error').textContent, /4/);
  assert.match(page.element('pwd-confirm-error').textContent, /ไม่ตรงกัน/);
  await page.element('pwd-new').emit('input');
  assert.equal(page.element('pwd-confirm-error').classList.contains('hidden'), true);
  assert.equal(page.requests.length, 0);
});

test('incorrect current password is shown under its field and valid saves still work', async () => {
  const page = createPage();
  await new Promise((resolve) => setImmediate(resolve));
  page.element('pwd-current').value = 'wrong';
  page.element('pwd-new').value = 'valid';
  page.element('pwd-confirm').value = 'valid';
  page.setWrongPassword(true);
  await page.element('profile-password-form').emit('submit');
  assert.match(page.element('pwd-current-error').textContent, /ไม่ถูกต้อง/);
  assert.equal(page.toasts.length, 0);
  page.element('pwd-current').value = 'correct';
  await page.element('pwd-current').emit('input');
  page.setWrongPassword(false);
  await page.element('profile-password-form').emit('submit');
  assert.equal(page.element('pwd-new').value, '');
  assert.deepEqual(page.toasts[0], ['สำเร็จ', 'success']);
  await page.element('profile-info-form').emit('submit');
  assert.equal(page.requests.filter((request) => request.url === '/api/profile').length, 1);
});
