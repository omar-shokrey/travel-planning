import { createdAtRange } from './created-at-range';

describe('createdAtRange (ACC-17, BON-01)', () => {
  it('is undefined without from and to', () => {
    expect(createdAtRange()).toBeUndefined();
  });

  it('starts at 00:00 UTC of from', () => {
    expect(createdAtRange('2026-02-28')).toEqual({
      $gte: new Date('2026-02-28T00:00:00.000Z'),
    });
  });

  it('includes the whole to day: it ends before 00:00 UTC of the next day', () => {
    expect(createdAtRange(undefined, '2026-02-28')).toEqual({
      $lt: new Date('2026-03-01T00:00:00.000Z'),
    });
  });

  it('gives both ends, one day when from equals to', () => {
    expect(createdAtRange('2026-12-31', '2026-12-31')).toEqual({
      $gte: new Date('2026-12-31T00:00:00.000Z'),
      $lt: new Date('2027-01-01T00:00:00.000Z'),
    });
  });
});
