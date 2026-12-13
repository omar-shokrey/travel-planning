import type { Types } from 'mongoose';
import type { RoomStatusResponseDto } from '../dto/room-status-response.dto';
import type { Room } from '../models/room.schema';
import { toRanges } from '../room-dates';
import type { RoomStatusSegment } from '../room-status';

export type RoomStatusSource = Pick<
  Room,
  'number' | 'type' | 'active' | 'availability'
> & {
  _id: Types.ObjectId;
};

/**
 * HTL-08: a room and the status segments of the requested range, with the
 * room's bookable ranges (HTL-05) and its blocked nights joined into ranges
 * (HTL-06). A booked segment gets the reference of its reservation, from
 * `references` (by reservation id), when it has one.
 */
export function toRoomStatusResponse(
  room: RoomStatusSource,
  segments: readonly RoomStatusSegment[],
  blockedNights: readonly string[],
  references: ReadonlyMap<string, string> = new Map(),
): RoomStatusResponseDto {
  return {
    id: room._id.toString(),
    number: room.number,
    type: room.type,
    active: room.active,
    availability: room.availability.map(({ from, to }) => ({ from, to })),
    blocked: toRanges(blockedNights),
    segments: segments.map(
      ({ from, to, status, bookingId, pendingPayment }) => ({
        from,
        to,
        status,
        ...(bookingId !== undefined && { bookingId }),
        ...(bookingId !== undefined &&
          references.has(bookingId) && {
            reference: references.get(bookingId),
          }),
        ...(pendingPayment !== undefined && { pendingPayment }),
      }),
    ),
  };
}
