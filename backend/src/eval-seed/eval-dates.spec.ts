import {
  arrivalLocal,
  dayPlus,
  localDateTime,
  parseEvalDate,
  toUtc,
} from './eval-dates';

describe('eval-dates', () => {
  it('accepts a real date and refuses anything else', () => {
    expect(parseEvalDate('2026-12-14')).toBe('2026-12-14');
    expect(() => parseEvalDate(undefined)).toThrow('--date');
    expect(() => parseEvalDate('14-12-2026')).toThrow('--date');
    expect(() => parseEvalDate('2026-02-30')).toThrow('not a real');
  });

  it('counts days across a month and a year end', () => {
    expect(dayPlus('2026-12-14', 5)).toBe('2026-12-19');
    expect(dayPlus('2026-12-14', 20)).toBe('2027-01-03');
    expect(dayPlus('2026-12-14', -4)).toBe('2026-12-10');
    expect(dayPlus('2026-12-14', 0)).toBe('2026-12-14');
  });

  it('builds local times and arrivals in another zone', () => {
    const departure = localDateTime('2026-12-14', 4, '10:00');
    expect(departure).toBe('2026-12-18T10:00');
    // Cairo is UTC+2 in December, Tokyo UTC+9: 10:00 + 11h30 = 21:30 Cairo = 04:30 next day Tokyo.
    expect(arrivalLocal(departure, 'Africa/Cairo', 'Asia/Tokyo', 690)).toBe(
      '2026-12-19T04:30',
    );
    expect(toUtc(departure, 'Africa/Cairo').toISOString()).toBe(
      '2026-12-18T08:00:00.000Z',
    );
  });
});
