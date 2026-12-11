import { Types } from 'mongoose';
import { RoomStatus } from '../room-status';
import { toRoomStatusResponse } from './room-status.mapper';

const room = {
  _id: new Types.ObjectId('6740f1c2a4b5c6d7e8f90124'),
  number: '101',
  type: 'Double',
  active: false,
  availability: [{ from: '2026-12-01', to: '2026-12-31' }],
};

describe('toRoomStatusResponse (HTL-08)', () => {
  it('returns the room id as a string with its ranges and segments', () => {
    expect(
      toRoomStatusResponse(
        room,
        [
          {
            from: '2026-12-01',
            to: '2026-12-03',
            status: RoomStatus.Available,
          },
          {
            from: '2026-12-03',
            to: '2026-12-05',
            status: RoomStatus.Booked,
            bookingId: '6740f1c2a4b5c6d7e8f90130',
            pendingPayment: true,
          },
        ],
        ['2026-12-11', '2026-12-10', '2026-12-20'],
      ),
    ).toEqual({
      id: '6740f1c2a4b5c6d7e8f90124',
      number: '101',
      type: 'Double',
      active: false,
      availability: [{ from: '2026-12-01', to: '2026-12-31' }],
      blocked: [
        { from: '2026-12-10', to: '2026-12-12' },
        { from: '2026-12-20', to: '2026-12-21' },
      ],
      segments: [
        { from: '2026-12-01', to: '2026-12-03', status: 'available' },
        {
          from: '2026-12-03',
          to: '2026-12-05',
          status: 'booked',
          bookingId: '6740f1c2a4b5c6d7e8f90130',
          pendingPayment: true,
        },
      ],
    });
  });

  it('leaves out the booking fields of a segment that has none', () => {
    const [segment] = toRoomStatusResponse(
      room,
      [{ from: '2026-12-01', to: '2026-12-02', status: RoomStatus.Blocked }],
      ['2026-12-01'],
    ).segments;

    expect(Object.keys(segment)).toEqual(['from', 'to', 'status']);
  });

  it('adds the reference of a booked segment when there is one', () => {
    const segments = toRoomStatusResponse(
      room,
      [
        {
          from: '2026-12-01',
          to: '2026-12-02',
          status: RoomStatus.Booked,
          bookingId: 'a',
          pendingPayment: false,
        },
        {
          from: '2026-12-02',
          to: '2026-12-03',
          status: RoomStatus.Booked,
          bookingId: 'b',
          pendingPayment: true,
        },
      ],
      [],
      new Map([['a', 'HB-7KQ2MX']]),
    ).segments;

    expect(segments[0].reference).toBe('HB-7KQ2MX');
    expect(segments[1]).not.toHaveProperty('reference');
  });
});
