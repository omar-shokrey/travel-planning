/** The part of a flight segment that decides an airline's share (BON-01). */
export interface SplitSegment {
  airlineId: string;
  /** Minor units per seat. */
  fare: number;
  seatsReserved: number;
}

/** One airline's share of an amount. */
export interface AirlineShare {
  airlineId: string;
  amount: number;
}

/**
 * Splits `amount` (whole minor units) of a flight booking between the
 * distinct airlines of its segments (BON-01). Each airline's weight is the
 * sum of `fare × seatsReserved` over its segments; its share is
 * `floor(amount × weight / total weight)`. What the rounding leaves goes to
 * the airline of the first segment, so the shares always add up to `amount`.
 * The airlines come in the order of their first segment. Pure: no database.
 */
export function splitByAirline(
  amount: number,
  segments: SplitSegment[],
): AirlineShare[] {
  if (segments.length === 0) {
    return [];
  }
  const weights = new Map<string, number>();
  for (const { airlineId, fare, seatsReserved } of segments) {
    weights.set(
      airlineId,
      (weights.get(airlineId) ?? 0) + fare * seatsReserved,
    );
  }
  const totalWeight = [...weights.values()].reduce((sum, w) => sum + w, 0);
  const shares = [...weights].map(([airlineId, weight]) => ({
    airlineId,
    // A booking always has a fare above 0; a weight of 0 gives the first
    // airline everything through the remainder.
    amount: totalWeight > 0 ? Math.floor((amount * weight) / totalWeight) : 0,
  }));
  const remainder = amount - shares.reduce((sum, s) => sum + s.amount, 0);
  // The first entry is the airline of the first segment (Map keeps order).
  shares[0].amount += remainder;
  return shares;
}
