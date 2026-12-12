import type { Schemas } from './api/types.ts';

type LinkType = Schemas['NotificationLinkType'];

export interface NotificationLink {
  href: string;
  label: string;
}

/**
 * The page that a notification is about, from its `linkType` and `linkId`
 * (GEN-01), or `null` when no page exists for it yet. A booking has no page of
 * its own: its list on the trips page is where the reader finds it. A hotel
 * opens its page (HTL-02). A flight has no page by id yet, so it gets no link.
 */
export function notificationLink(
  linkType: LinkType | null,
  linkId: string | null,
): NotificationLink | null {
  if (!linkType || !linkId) return null;
  switch (linkType) {
    case 'flight_booking':
      return { href: '/trips#flights', label: 'See your flight bookings' };
    case 'hotel_booking':
      return { href: '/trips#hotels', label: 'See your hotel bookings' };
    case 'hotel':
      return {
        href: `/hotels/${encodeURIComponent(linkId)}`,
        label: 'See the hotel',
      };
    case 'flight':
      return null;
  }
}
