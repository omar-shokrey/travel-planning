import { splitByAirline, type SplitSegment } from './airline-revenue-split';

const segment = (
  airlineId: string,
  fare: number,
  seatsReserved = 1,
): SplitSegment => ({ airlineId, fare, seatsReserved });

const sumOf = (shares: { amount: number }[]) =>
  shares.reduce((sum, share) => sum + share.amount, 0);

describe('splitByAirline (BON-01)', () => {
  it('gives everything to the one airline of a one-way booking', () => {
    expect(splitByAirline(22500, [segment('A', 20000)])).toEqual([
      { airlineId: 'A', amount: 22500 },
    ]);
  });

  it('lists an airline once when it flies both segments', () => {
    expect(
      splitByAirline(42500, [segment('A', 20000), segment('A', 10000)]),
    ).toEqual([{ airlineId: 'A', amount: 42500 }]);
  });

  it('splits by fare × seats between two airlines', () => {
    // A: 10000 × 2 = 20000, B: 30000 × 2 = 60000, so 1/4 and 3/4.
    expect(
      splitByAirline(80000, [segment('A', 10000, 2), segment('B', 30000, 2)]),
    ).toEqual([
      { airlineId: 'A', amount: 20000 },
      { airlineId: 'B', amount: 60000 },
    ]);
  });

  it('gives the rounding remainder to the airline of the first segment', () => {
    // Equal weights: 100 / 2 would be 50 each; 101 leaves 1 over.
    const shares = splitByAirline(101, [segment('B', 500), segment('A', 500)]);

    expect(shares).toEqual([
      { airlineId: 'B', amount: 51 },
      { airlineId: 'A', amount: 50 },
    ]);
    expect(sumOf(shares)).toBe(101);
  });

  it('adds up to the amount whatever the weights', () => {
    const segments = [segment('A', 33333, 3), segment('B', 7, 1)];
    for (const amount of [1, 2, 99, 100003, 123457]) {
      expect(sumOf(splitByAirline(amount, segments))).toBe(amount);
    }
  });

  it('keeps every share a whole number', () => {
    const shares = splitByAirline(1000, [segment('A', 1), segment('B', 2)]);

    expect(shares.every((share) => Number.isInteger(share.amount))).toBe(true);
    expect(shares).toEqual([
      { airlineId: 'A', amount: 334 },
      { airlineId: 'B', amount: 666 },
    ]);
  });

  it('gives 0 shares for an amount of 0', () => {
    expect(splitByAirline(0, [segment('A', 1), segment('B', 1)])).toEqual([
      { airlineId: 'A', amount: 0 },
      { airlineId: 'B', amount: 0 },
    ]);
  });

  it('gives everything to the first airline when every weight is 0', () => {
    expect(splitByAirline(500, [segment('A', 0), segment('B', 0)])).toEqual([
      { airlineId: 'A', amount: 500 },
      { airlineId: 'B', amount: 0 },
    ]);
  });

  it('returns nothing without segments', () => {
    expect(splitByAirline(500, [])).toEqual([]);
  });
});
