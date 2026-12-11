import type { Metadata } from 'next';
import { ConsoleHome } from '../_components/console-home';

export const metadata: Metadata = { title: 'Airline console' };

export default function AirlinePage() {
  return <ConsoleHome role="airline_moderator" />;
}
