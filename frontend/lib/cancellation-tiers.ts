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
