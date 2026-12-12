/** The API's limits for an airline (FLT-01, FLT-08, FLT-09, GEN-08). */
export const AIRLINE_NAME_MAX = 100;
export const AIRLINE_CODE_MAX = 10;
export const LOGO_MAX_BYTES = 5 * 1024 * 1024;
export const LOGO_TYPES = ['image/jpeg', 'image/png'];
export const EXTRA_BAG_PRICE_MAX = 1_000_000;
export const MAX_EXTRA_BAGS = 10;
export const MAX_AIRLINE_TIERS = 20;

/**
 * Why a chosen logo cannot be sent, or `null` when it can. The API checks it
 * again (413, 415); this says it before a 5 MB upload is wasted.
 */
export function logoError(file: { type: string; size: number }): string | null {
  if (!LOGO_TYPES.includes(file.type)) return 'Choose a JPG or PNG image.';
  if (file.size > LOGO_MAX_BYTES) return 'Choose an image of 5 MB at most.';
  return null;
}

/** A tier as typed: the text of its two fields. */
export interface AirlineTierInput {
  daysBefore: string;
  refundPercent: string;
}

const WHOLE = /^\d+$/;

/**
 * The errors of the tiers, by the API's field names (`tiers.0.daysBefore`).
 * An empty field is refused here, because `Number('')` is 0. A second tier
 * with the same days is named while it is typed (FLT-09).
 */
export function airlineTierErrors(
  tiers: AirlineTierInput[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  const seen = new Set<string>();
  tiers.forEach((tier, index) => {
    const days = tier.daysBefore.trim();
    const percent = tier.refundPercent.trim();
    const daysField = `tiers.${index}.daysBefore`;
    const percentField = `tiers.${index}.refundPercent`;

    if (days === '') errors[daysField] = 'Enter the days before departure.';
    else if (!WHOLE.test(days))
      errors[daysField] = 'Enter a whole number of days, 0 or more.';
    else if (seen.has(String(Number(days))))
      errors[daysField] = 'Another tier already has this number of days.';
    else seen.add(String(Number(days)));

    if (percent === '') errors[percentField] = 'Enter the refund percentage.';
    else if (!WHOLE.test(percent) || Number(percent) > 100)
      errors[percentField] = 'Enter a whole percentage from 0 to 100.';
  });
  return errors;
}

/** The tiers to send, highest threshold first, as the API stores them. */
export function toAirlineTiers(
  tiers: AirlineTierInput[],
): { daysBefore: number; refundPercent: number }[] {
  return tiers
    .map((tier) => ({
      daysBefore: Number(tier.daysBefore),
      refundPercent: Number(tier.refundPercent),
    }))
    .sort((a, b) => b.daysBefore - a.daysBefore);
}

function days(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

/**
 * The policy in words, as a traveller reads it. The refund is the tier with
 * the highest threshold that does not exceed the days left; none is 0%.
 */
export function describeAirlineTiers(
  tiers: { daysBefore: number; refundPercent: number }[],
): string[] {
  if (tiers.length === 0) return ['No refund if you cancel.'];
  const sorted = [...tiers].sort((a, b) => b.daysBefore - a.daysBefore);
  const lines = sorted.map(({ daysBefore, refundPercent }, index) => {
    const refund =
      refundPercent === 0 ? 'no refund' : `${refundPercent}% refund`;
    if (index === 0)
      return daysBefore === 0
        ? `Cancel any time before departure: ${refund}.`
        : `Cancel ${days(daysBefore)} or more before departure: ${refund}.`;
    const below = sorted[index - 1].daysBefore - 1;
    return below === daysBefore
      ? `Cancel ${days(daysBefore)} before departure: ${refund}.`
      : `Cancel ${daysBefore} to ${days(below)} before departure: ${refund}.`;
  });
  const lowest = sorted[sorted.length - 1].daysBefore;
  if (lowest > 0)
    lines.push(
      lowest === 1
        ? 'Cancel on the day of departure: no refund.'
        : `Cancel less than ${days(lowest)} before departure: no refund.`,
    );
  return lines;
}
