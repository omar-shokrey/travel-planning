import type { Metadata } from 'next';
import { ConsoleHome } from '../_components/console-home';

export const metadata: Metadata = { title: 'Hotel console' };

export default function HotelPage() {
  return <ConsoleHome role="hotel_moderator" />;
}
