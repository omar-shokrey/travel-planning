import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authorHref, DELETED_USER_NAME } from './author-link.ts';

test('links an author to their page', () => {
  assert.equal(
    authorHref({ id: '6740f1c2a4b5c6d7e8f90123', name: 'Mona Adel' }),
    '/authors/6740f1c2a4b5c6d7e8f90123',
  );
});

test('does not link a deleted user, who has no page', () => {
  assert.equal(
    authorHref({ id: '6740f1c2a4b5c6d7e8f90123', name: DELETED_USER_NAME }),
    null,
  );
});

test('uses the name the API sends for a deleted user', () => {
  assert.equal(DELETED_USER_NAME, 'Deleted user');
});
