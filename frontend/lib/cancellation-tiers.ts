/** A cancellation tier as typed in the form: the text of its two fields. */
export interface TierInput {
  daysBefore: string;
  refundPercent: string;
}

const REQUIRED = {
  daysBefore: 'Enter the number of days before check-in.',
  refundPercent: 'Enter the refund percentage.',
} as const;

/**
 * The errors of the tiers, by the field names the API uses, such as
 * "cancellationTiers.0.daysBefore". An empty field is refused here, because
 * `Number('')` is 0 and would be sent as a real value (HTL-10).
 */
export function tierErrors(tiers: TierInput[]): Record<string, string> {
  const errors: Record<string, string> = {};
  tiers.forEach((tier, index) => {
    for (const field of ['daysBefore', 'refundPercent'] as const) {
      if (tier[field].trim() === '') {
        errors[`cancellationTiers.${index}.${field}`] = REQUIRED[field];
      }
    }
  });
  return errors;
}

/**
 * An airline's cancellation policy in words, the longest notice first (FLT-09).
 * The last line says what is left below the smallest threshold: no refund, the
 * rule of the API when no tier applies.
 */
export function flightPolicyLines(
  tiers: { daysBefore: number; refundPercent: number }[],
): string[] {
  if (tiers.length === 0) return ['No refund if you cancel'];
  const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;
  const sorted = tiers.toSorted((a, b) => b.daysBefore - a.daysBefore);
  const lines = sorted.map(({ daysBefore, refundPercent }) => {
    const when =
      daysBefore === 0
        ? 'Any time before departure'
        : `${days(daysBefore)} or more before departure`;
    return `${when}: ${refundPercent === 0 ? 'no refund' : `${refundPercent}% refund`}`;
  });
  const smallest = sorted[sorted.length - 1].daysBefore;
  if (smallest > 0) {
    lines.push(`Less than ${days(smallest)} before departure: no refund`);
  }
  return lines;
}

/** What a cancellation is counted back from: a flight's or a stay's start. */
export type CancellationEvent = 'departure' | 'check-in';

function dayCount(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

/**
 * A cancellation policy in words, as a traveller reads it, the longest notice
 * first: an airline's before `departure` (FLT-09) or a hotel's before
 * `check-in` (HTL-10). The refund is the tier with the highest threshold that
 * does not exceed the days left; below the smallest one there is no refund.
 */
export function describeCancellationTiers(
  tiers: { daysBefore: number; refundPercent: number }[],
  event: CancellationEvent,
): string[] {
  if (tiers.length === 0) return ['No refund if you cancel.'];
  const sorted = [...tiers].sort((a, b) => b.daysBefore - a.daysBefore);
  const lines = sorted.map(({ daysBefore, refundPercent }, index) => {
    const refund =
      refundPercent === 0 ? 'no refund' : `${refundPercent}% refund`;
    if (index === 0)
      return daysBefore === 0
        ? `Cancel any time before ${event}: ${refund}.`
        : `Cancel ${dayCount(daysBefore)} or more before ${event}: ${refund}.`;
    const below = sorted[index - 1].daysBefore - 1;
    return below === daysBefore
      ? `Cancel ${dayCount(daysBefore)} before ${event}: ${refund}.`
      : `Cancel ${daysBefore} to ${dayCount(below)} before ${event}: ${refund}.`;
  });
  const lowest = sorted[sorted.length - 1].daysBefore;
  if (lowest > 0)
    lines.push(
      lowest === 1
        ? `Cancel on the day of ${event}: no refund.`
        : `Cancel less than ${dayCount(lowest)} before ${event}: no refund.`,
    );
  return lines;
}
