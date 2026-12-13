/** One locale for the server and the browser, so both render the same text. */
const LOCALE = 'en';

/**
 * Formats an amount as the API sends it: a whole number of minor units and a
 * currency code (PAY-04). How many decimals a currency has comes from `Intl`,
 * as in the backend: 2 for USD (52500 is $525.00), 0 for JPY (5000 is ¥5,000).
 */
export function formatMoney(amount: number, currency: string): string {
  const format = new Intl.NumberFormat(LOCALE, { style: 'currency', currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(amount / 10 ** digits);
}
