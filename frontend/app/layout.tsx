import type { Metadata } from 'next';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider } from '@/context/auth-provider';
import { inter } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: { template: '%s · Travel Planning', default: 'Travel Planning' },
  description:
    'Book flights and hotels, plan itineraries and share your trips.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
