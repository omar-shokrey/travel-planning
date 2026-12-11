import type { Schemas } from '@/lib/api/types';
import { Badge, type BadgeTone } from './badge';

/** Every status the API can send. The names come from the generated types. */
type Status =
  | Schemas['FlightBookingStatus']
  | Schemas['HotelBookingStatus']
  | Schemas['FlightStatus']
  | Schemas['FlightChangeStatus']
  | Schemas['PaymentStatus']
  | Schemas['RefundStatus']
  | Schemas['UserStatus']
  | Schemas['ReportStatus']
  | Schemas['PostResponseDto']['status']
  | Schemas['RoomStatusSegmentResponseDto']['status'];

/**
 * `Record` makes this complete: when `npm run api:types` brings a new status,
 * the type check fails here until it has a label.
 */
const STATUSES: Record<Status, { label: string; tone: BadgeTone }> = {
  pending_payment: { label: 'Pending payment', tone: 'warning' },
  requires_payment: { label: 'Payment needed', tone: 'warning' },
  applying: { label: 'Applying', tone: 'warning' },
  pending: { label: 'Pending', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  succeeded: { label: 'Paid', tone: 'success' },
  active: { label: 'Active', tone: 'success' },
  published: { label: 'Published', tone: 'success' },
  available: { label: 'Available', tone: 'success' },
  completed: { label: 'Completed', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  departed: { label: 'Departed', tone: 'neutral' },
  deactivated: { label: 'Deactivated', tone: 'neutral' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'neutral' },
  blocked: { label: 'Blocked', tone: 'neutral' },
  unavailable: { label: 'Unavailable', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  refunded: { label: 'Refunded', tone: 'info' },
  open: { label: 'Open', tone: 'info' },
  booked: { label: 'Booked', tone: 'info' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  failed: { label: 'Failed', tone: 'danger' },
  suspended: { label: 'Suspended', tone: 'danger' },
  hidden: { label: 'Hidden', tone: 'danger' },
  deleted: { label: 'Deleted', tone: 'danger' },
};

/**
 * The state of a booking, payment, account or post. A status this version does
 * not know, from a newer API, is shown as it came, on a neutral badge.
 */
export function StatusBadge({ status }: { status: Status }) {
  const known = Object.hasOwn(STATUSES, status) ? STATUSES[status] : undefined;

  return (
    <Badge tone={known?.tone}>
      {known?.label ?? status.replaceAll('_', ' ')}
    </Badge>
  );
}
