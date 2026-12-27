import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkRefused, linkToken } from './email-link.ts';

test('the token of the link, without outer spaces', () => {
  assert.equal(linkToken('abc_-123'), 'abc_-123');
  assert.equal(linkToken(' abc '), 'abc');
  assert.equal(linkToken(['first', 'second']), 'first');
});

test('a link without a token has none', () => {
  assert.equal(linkToken(undefined), undefined);
  assert.equal(linkToken(''), undefined);
  assert.equal(linkToken('  '), undefined);
  assert.equal(linkToken([]), undefined);
});

test('a 400 about the link refuses it', () => {
  assert.equal(linkRefused({ status: 400, fieldErrors: {} }), true);
  assert.equal(
    linkRefused({ status: 400, fieldErrors: { token: 'Token is too long' } }),
    true,
  );
});

test('a weak password or a failed server leaves the link as it is', () => {
  assert.equal(
    linkRefused({ status: 400, fieldErrors: { newPassword: 'Too short' } }),
    false,
  );
  assert.equal(linkRefused({ status: 500, fieldErrors: {} }), false);
  assert.equal(linkRefused({ status: 0, fieldErrors: {} }), false);
});
