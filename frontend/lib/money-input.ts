/**
 * Money typed in a form, the other way round from `formatMoney`: the API
 * wants whole minor units (PAY-04). How many decimals a currency has comes
 * from `Intl`, as in `formatMoney` and the backend: 2 for USD, 0 for JPY.
 */
function decimalsOf(currency: string): number {
  const format = new Intl.NumberFormat('en', { style: 'currency', currency });
  return format.resolvedOptions().maximumFractionDigits ?? 2;
}

/**
 * "12.5" in USD is 1250; "1500" in JPY is 1500. Returns `null` for text that
 * is not a plain non-negative number with at most the currency's decimals,
 * so the form can say so instead of sending a rounded amount.
 */
export function toMinorUnits(text: string, currency: string): number | null {
  const value = text.trim();
  const decimals = decimalsOf(currency);
  const pattern =
    decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`);
  if (!pattern.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return (
    Number(whole) * 10 ** decimals + Number(fraction.padEnd(decimals, '0') || 0)
  );
}

/** 1250 in USD is "12.50"; 1500 in JPY is "1500". For a form's default value. */
export function fromMinorUnits(amount: number, currency: string): string {
  const decimals = decimalsOf(currency);
  return decimals === 0
    ? String(amount)
    : (amount / 10 ** decimals).toFixed(decimals);
}

/** The step of a number input for this currency: 0.01 for USD, 1 for JPY. */
export function inputStep(currency: string): number {
  return 10 ** -decimalsOf(currency);
}
