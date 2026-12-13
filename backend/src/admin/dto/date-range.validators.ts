import { ValidateBy } from 'class-validator';
import { BOOKING_RANGE_ORDER_MESSAGE } from '../admin-bookings.constants';

/**
 * `from` is not after `to` (ACC-17, BON-01). Two `YYYY-MM-DD` strings compare
 * correctly as plain text. Without a `to` (or with an invalid one, which its
 * own rule rejects) there is nothing to compare.
 */
export const IsNotAfterTo = (): PropertyDecorator =>
  ValidateBy({
    name: 'isNotAfterTo',
    validator: {
      validate: (value: unknown, args): boolean => {
        const to = (args?.object as { to?: unknown } | undefined)?.to;
        return (
          typeof value !== 'string' || typeof to !== 'string' || value <= to
        );
      },
      defaultMessage: (): string => BOOKING_RANGE_ORDER_MESSAGE,
    },
  });
