import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reviewErrors, reviewTextHint } from './review-form.ts';

test('a review needs a rating, the text is optional', () => {
  assert.deepEqual(reviewErrors('', ''), {
    rating: 'Choose a rating from 1 to 5 stars.',
  });
  assert.deepEqual(reviewErrors('4', ''), {});
});

test('a text has at most 1000 characters, outer spaces not counted', () => {
  assert.deepEqual(reviewErrors('4', `  ${'a'.repeat(1000)}\n`), {});
  assert.deepEqual(reviewErrors('4', 'a'.repeat(1001)), {
    text: 'Use at most 1000 characters. You have 1001.',
  });
});

test('the counter counts as the API does', () => {
  assert.equal(reviewTextHint(' abc '), '3 / 1000');
});
