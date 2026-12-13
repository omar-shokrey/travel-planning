/**
 * The name the API gives an author whose account is gone or deactivated
 * (DELETED_USER_NAME in backend/src/blog/blog.constants.ts). The id stays, but
 * there is no author page behind it (BLG-12).
 */
export const DELETED_USER_NAME = 'Deleted user';

/** The page of an author, or `null` for a deleted user, who has none. */
export function authorHref(author: {
  id: string;
  name: string;
}): string | null {
  if (author.name === DELETED_USER_NAME) return null;
  return `/authors/${encodeURIComponent(author.id)}`;
}
