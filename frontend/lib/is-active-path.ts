/**
 * True when `href` is the current page or a page above it: "/flights" is
 * active on "/flights/123", but not on "/flights-sale".
 */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The one link to mark in a menu. When several match, the longest wins, so
 * "/admin" is not marked on "/admin/reports" when that has its own link.
 */
export function activeHref(
  pathname: string,
  hrefs: string[],
): string | undefined {
  return hrefs
    .filter((href) => isActivePath(pathname, href))
    .sort((a, b) => b.length - a.length)[0];
}
