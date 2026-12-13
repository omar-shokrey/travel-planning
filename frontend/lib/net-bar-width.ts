/** The highest net revenue of the rows, or 0 when nobody earned anything. */
export function largestNet(rows: { netRevenue: number }[]): number {
  return Math.max(0, ...rows.map(({ netRevenue }) => netRevenue));
}

/**
 * The width of a net revenue bar (BON-01), in percent with one decimal: the
 * share of `largest`, the highest net on the page. 0 when nothing was earned.
 */
export function netBarWidth(net: number, largest: number): number {
  if (net <= 0 || largest <= 0) return 0;
  return Math.round((net / largest) * 1000) / 10;
}
