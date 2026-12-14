import { PLATFORM_CURRENCY } from './currency';

describe('PLATFORM_CURRENCY', () => {
  it('uses EGP as the platform currency', () => {
    expect(PLATFORM_CURRENCY).toBe('EGP');
  });
});
