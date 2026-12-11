import type { Metadata } from 'next';
import { ConsoleHome } from '../_components/console-home';

export const metadata: Metadata = { title: 'Admin console' };

export default function AdminPage() {
  return <ConsoleHome role="admin" />;
}
