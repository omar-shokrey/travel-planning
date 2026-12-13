import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from './api/api-error.ts';
import { formMessage } from './form-message.ts';

const fields =
  (...names: string[]) =>
  (name: string) =>
    names.includes(name);

test('no error, no message', () => {
  assert.equal(formMessage(undefined, fields()), undefined);
});

test('an error without fields is shown for the whole form', () => {
  const error = new ApiError(409, 'This email is already used');
  assert.equal(
    formMessage(error, fields('email')),
    'This email is already used',
  );
});

test('nothing for the whole form when every field shows its own message', () => {
  const error = new ApiError(400, 'Validation failed', {
    email: 'Not an email',
    password: 'Too short',
  });
  assert.equal(formMessage(error, fields('email', 'password')), undefined);
});

test('a message for a field the form does not have is shown for the whole form', () => {
  const error = new ApiError(400, 'Validation failed', {
    email: 'Not an email',
    'passengers.0.fullName': 'Full name is empty',
    role: 'property role should not exist',
  });
  assert.equal(
    formMessage(error, fields('email')),
    'Full name is empty. property role should not exist',
  );
});
