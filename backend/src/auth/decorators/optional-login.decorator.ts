import { SetMetadata } from '@nestjs/common';

export const OPTIONAL_LOGIN_KEY = 'optionalLogin';

/**
 * For a `@Public()` route whose answer depends on who reads it, such as
 * `likedByMe` on `GET /api/posts/:id` (BLG-06). A caller with a valid login
 * gets `{ id, role }` on the request, as on any other route, so
 * `@CurrentUser()` reads it. A guest, and a caller whose cookie is missing,
 * invalid, expired, revoked, suspended or still has a temporary password, is
 * a guest: `@CurrentUser()` is `undefined` and the route still answers.
 * Without `@Public()` it changes nothing.
 */
export const OptionalLogin = () => SetMetadata(OPTIONAL_LOGIN_KEY, true);
