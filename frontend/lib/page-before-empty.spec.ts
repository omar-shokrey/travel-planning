import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageBeforeEmpty } from './page-before-empty.ts';

test('an empty first page stays: there is nothing before it', () => {
  assert.equal(pageBeforeEmpty(1, 0), null);
  assert.equal(pageBeforeEmpty(1, 3), null);
});

test('an empty later page goes to the page before', () => {
  assert.equal(pageBeforeEmpty(3, 2), 2);
  assert.equal(pageBeforeEmpty(2, 1), 1);
});

test('a page far past the end goes to the last page there is', () => {
  assert.equal(pageBeforeEmpty(9, 2), 2);
});

test('with nothing left at all, page 1', () => {
  assert.equal(pageBeforeEmpty(4, 0), 1);
});
