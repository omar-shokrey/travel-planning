import type { Schemas } from './api/types.ts';
import {
  flightBookingPageHref,
  hotelBookingPageHref,
} from './booking-details.ts';

type LinkType = Schemas['NotificationLinkType'];

export interface NotificationLink {
  href: string;
  label: string;
}

/**
 * The page that a notification is about, from its `linkType` and `linkId`
 * (GEN-01), or `null` when it is about nothing. A booking opens its details
 * (FLT-25, HTL-20), a flight its page (FLT-17) and a hotel its page (HTL-02).
 */
export function notificationLink(
  linkType: LinkType | null,
  linkId: string | null,
): NotificationLink | null {
  if (!linkType || !linkId) return null;
  switch (linkType) {
    case 'flight_booking':
      return {
        href: flightBookingPageHref(linkId),
        label: 'See your flight booking',
      };
    case 'hotel_booking':
      return {
        href: hotelBookingPageHref(linkId),
        label: 'See your hotel stay',
      };
    case 'flight':
      return {
        href: `/flights/${encodeURIComponent(linkId)}`,
        label: 'See the flight',
      };
    case 'hotel':
      return {
        href: `/hotels/${encodeURIComponent(linkId)}`,
        label: 'See the hotel',
      };
  }
}
