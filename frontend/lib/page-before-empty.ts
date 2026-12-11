/**
 * The page to go to when page `page` of a list came back empty, or `null` to
 * stay. Marking the last unread item of a later page read leaves that page
 * empty while earlier pages still have items: go back to the page before, or
 * to the last page there is when that is earlier still.
 */
export function pageBeforeEmpty(
  page: number,
  totalPages: number,
): number | null {
  if (page <= 1) return null;
  return Math.max(1, Math.min(page - 1, totalPages));
}
