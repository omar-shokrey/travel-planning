import assert from 'node:assert/strict';
import { test } from 'node:test';
import { largestNet, netBarWidth } from './net-bar-width.ts';

test('the bar is the share of the largest net on the page', () => {
  assert.equal(netBarWidth(10000, 10000), 100);
  assert.equal(netBarWidth(5000, 10000), 50);
  assert.equal(netBarWidth(1, 3), 33.3);
});

test('a net of zero or less has no bar', () => {
  assert.equal(netBarWidth(0, 10000), 0);
  assert.equal(netBarWidth(-500, 10000), 0);
});

test('a page where nobody earned has no bars', () => {
  assert.equal(netBarWidth(0, 0), 0);
  assert.equal(netBarWidth(-500, 0), 0);
  assert.equal(netBarWidth(-500, -100), 0);
});

test('the largest net of a page', () => {
  const rows = [300, 900, -100].map((netRevenue) => ({ netRevenue }));
  assert.equal(largestNet(rows), 900);
  assert.equal(largestNet([{ netRevenue: -100 }]), 0);
  assert.equal(largestNet([]), 0);
});
