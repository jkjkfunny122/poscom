'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('pagination displays page numbers and ellipses for short and long lists', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync('asset/js/pagination.js', 'utf8'), { window });
  const pages = (current, total) => Array.from(window.getPaginationPages(current, total));
  assert.deepEqual(pages(1, 3), [1, 2, 3]);
  assert.deepEqual(pages(1, 9), [1, 2, '...', 9]);
  assert.deepEqual(pages(5, 9), [1, '...', 4, 5, 6, '...', 9]);
  assert.deepEqual(pages(9, 9), [1, '...', 8, 9]);
});
