'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function createEnvironment() {
  const handlers = {};
  const document = {
    body: { style: { overflow: 'auto' } },
    activeElement: null,
    confirmOpen: false,
    addEventListener(type, handler) { handlers[type] = handler; },
    querySelector(selector) { return selector === '.app-dialog-overlay' && this.confirmOpen ? {} : null; },
  };
  function element() {
    const classes = new Set(['hidden']);
    const attributes = {};
    const listeners = {};
    return {
      isConnected: true,
      classList: {
        add(name) { classes.add(name); },
        remove(name) { classes.delete(name); },
        contains(name) { return classes.has(name); },
      },
      setAttribute(name, value) { attributes[name] = value; },
      getAttribute(name) { return attributes[name]; },
      addEventListener(type, handler) { listeners[type] = handler; },
      click(target) { listeners.click({ target }); },
      focus() { document.activeElement = this; },
    };
  }
  const window = {};
  vm.runInNewContext(fs.readFileSync('asset\\js\\modal.js', 'utf8'), { document, window });
  return {
    document, window, element,
    escape(prevented = false) {
      const event = { key: 'Escape', defaultPrevented: prevented, preventDefault() { this.defaultPrevented = true; } };
      handlers.keydown(event);
      return event;
    },
  };
}

test('modal opens and dismisses with focus and scroll restored', () => {
  const env = createEnvironment();
  const trigger = env.element();
  const overlay = env.element();
  const input = env.element();
  trigger.focus();
  let modal;
  modal = env.window.createSiteModal(overlay, () => modal.close());
  modal.open(input);
  assert.equal(env.document.activeElement, input);
  assert.equal(env.document.body.style.overflow, 'hidden');
  assert.equal(overlay.getAttribute('aria-hidden'), 'false');
  assert.equal(overlay.classList.contains('hidden'), false);
  overlay.click(input);
  assert.equal(overlay.classList.contains('hidden'), false);
  overlay.click(overlay);
  assert.equal(overlay.classList.contains('hidden'), true);
  assert.equal(overlay.getAttribute('aria-hidden'), 'true');
  assert.equal(env.document.body.style.overflow, 'auto');
  assert.equal(env.document.activeElement, trigger);
});

test('escape dismisses only the top modal and does not dismiss behind a confirmation', () => {
  const env = createEnvironment();
  const trigger = env.element();
  const firstOverlay = env.element();
  const secondOverlay = env.element();
  const firstInput = env.element();
  const secondInput = env.element();
  trigger.focus();
  let first, second;
  first = env.window.createSiteModal(firstOverlay, () => first.close());
  second = env.window.createSiteModal(secondOverlay, () => second.close());
  first.open(firstInput);
  second.open(secondInput);
  env.document.confirmOpen = true;
  env.escape();
  assert.equal(secondOverlay.classList.contains('hidden'), false);
  env.document.confirmOpen = false;
  env.escape(true);
  assert.equal(secondOverlay.classList.contains('hidden'), false);
  env.escape();
  assert.equal(secondOverlay.classList.contains('hidden'), true);
  assert.equal(firstOverlay.classList.contains('hidden'), false);
  assert.equal(env.document.body.style.overflow, 'hidden');
  assert.equal(env.document.activeElement, firstInput);
  env.escape();
  assert.equal(firstOverlay.classList.contains('hidden'), true);
  assert.equal(env.document.body.style.overflow, 'auto');
  assert.equal(env.document.activeElement, trigger);
});
