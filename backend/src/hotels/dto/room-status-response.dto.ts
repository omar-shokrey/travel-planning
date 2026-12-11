import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoomStatus } from '../room-status';
import { RoomAvailabilityResponseDto } from './room-availability-response.dto';

/** Consecutive nights of a room with the same status (HTL-08). */
export class RoomStatusSegmentResponseDto {
  @ApiProperty({ description: 'First night, inclusive', example: '2026-12-04' })
  from: string;

  @ApiProperty({
    description: 'The day after the last night (exclusive)',
    example: '2026-12-07',
  })
  to: string;

  @ApiProperty({
    enum: RoomStatus,
    description:
      '`available`: bookable and free. `booked`: a reservation has the nights. `blocked`: blocked by the moderator (HTL-06). `unavailable`: outside every availability range of the room.',
    example: RoomStatus.Booked,
  })
  status: RoomStatus;

  @ApiPropertyOptional({
    description:
      'Only when booked: the id of the reservation that has the nights.',
    example: '6740f1c2a4b5c6d7e8f90130',
  })
  bookingId?: string;

  @ApiPropertyOptional({
    description:
      'Only when booked by a Confirmed reservation: its booking reference. A reservation waiting for payment has none yet.',
    example: 'HB-7KQ2MX',
  })
  reference?: string;

  @ApiPropertyOptional({
    description:
      'Only when booked: true while the reservation is Pending Payment and its hold has not expired, false when it is Confirmed.',
    example: false,
  })
  pendingPayment?: boolean;
}

/** One room of the hotel with the status of every night of the range. */
export class RoomStatusResponseDto {
  @ApiProperty({ example: '6740f1c2a4b5c6d7e8f90124' })
  id: string;

  @ApiProperty({ example: '101' })
  number: string;

  @ApiProperty({ example: 'Double' })
  type: string;

  @ApiProperty({
    description: 'False when the room is deactivated (HTL-06)',
    example: true,
  })
  active: boolean;

  @ApiProperty({
    type: [RoomAvailabilityResponseDto],
    description:
      'HTL-05. Every date range in which the room is bookable, first night first, whatever range was asked for. Send it back, changed, to `PATCH /api/hotels/{id}/rooms/{roomId}/availability`.',
    example: [{ from: '2026-12-01', to: '2026-12-31' }],
  })
  availability: RoomAvailabilityResponseDto[];

  @ApiProperty({
    type: [RoomAvailabilityResponseDto],
    description:
      'HTL-06. The date ranges in which the moderator blocked the room, from today (UTC) on, first night first, whatever range was asked for. A range that started before today starts today here; earlier blocked nights are left out, but `segments` still shows them. `to` is the day after the last blocked night. Send the list back, changed, to `PATCH /api/hotels/{id}/rooms/{roomId}/availability`.',
    example: [{ from: '2026-12-10', to: '2026-12-12' }],
  })
  blocked: RoomAvailabilityResponseDto[];

  @ApiProperty({
    type: [RoomStatusSegmentResponseDto],
    description:
      'The whole range, in order, with no gap: consecutive nights of the same status and the same reservation are joined.',
  })
  segments: RoomStatusSegmentResponseDto[];
}
