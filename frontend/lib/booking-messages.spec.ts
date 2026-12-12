import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asSentence, isEmailNotVerified } from './booking-messages.ts';

test('a message of the API ends in one full stop', () => {
  assert.equal(
    asSentence('This flight can no longer be booked'),
    'This flight can no longer be booked.',
  );
  assert.equal(
    asSentence('The flight changed while booking. Try again.'),
    'The flight changed while booking. Try again.',
  );
});

test('only the 403 of the API about the email is an unverified email', () => {
  const unverified = 'Verify your email address before booking';
  assert.equal(isEmailNotVerified(403, unverified), true);
  assert.equal(isEmailNotVerified(403, 'Your account is suspended'), false);
  assert.equal(isEmailNotVerified(409, unverified), false);
});
