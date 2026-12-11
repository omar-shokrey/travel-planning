export type PaginationItem = number | 'gap';

/**
 * The page numbers to show: always the first, the last and the neighbours of
 * the current one, with a gap where pages are left out. A gap that would hide
 * a single page shows that page instead.
 */
export function paginationRange(
  page: number,
  totalPages: number,
): PaginationItem[] {
  const shown = [1, page - 1, page, page + 1, totalPages]
    .filter((n) => n >= 1 && n <= totalPages)
    .filter((n, index, all) => all.indexOf(n) === index)
    .sort((a, b) => a - b);

  return shown.flatMap((n, index): PaginationItem[] => {
    const missing = index === 0 ? 0 : n - shown[index - 1] - 1;
    if (missing === 0) return [n];
    return missing === 1 ? [n - 1, n] : ['gap', n];
  });
}
