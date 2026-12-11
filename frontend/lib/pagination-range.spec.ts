import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paginationRange } from './pagination-range.ts';

test('shows every page when there are few', () => {
  assert.deepEqual(paginationRange(1, 1), [1]);
  assert.deepEqual(paginationRange(2, 3), [1, 2, 3]);
});

test('leaves a gap on each side of the current page', () => {
  assert.deepEqual(paginationRange(5, 10), [1, 'gap', 4, 5, 6, 'gap', 10]);
});

test('shows a single missing page instead of a gap', () => {
  assert.deepEqual(paginationRange(4, 10), [1, 2, 3, 4, 5, 'gap', 10]);
});

test('first page, last page, and a page after the last', () => {
  assert.deepEqual(paginationRange(1, 10), [1, 2, 'gap', 10]);
  assert.deepEqual(paginationRange(10, 10), [1, 'gap', 9, 10]);
  assert.deepEqual(paginationRange(99, 3), [1, 2, 3]);
});
