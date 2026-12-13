import Image from 'next/image';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/ui/logo';
import windowSeat from '@/public/images/auth/window-seat.webp';

/**
 * Log in, sign up and change password: one card and nothing that distracts.
 * Wide screens also show a photo next to it.
 */
export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <div className="flex min-h-dvh flex-col items-center px-gutter pb-8 lg:w-1/2">
        <header className="flex h-header items-center">
          <Logo />
        </header>
        <main className="flex w-full max-w-md flex-1 flex-col justify-center">
          <Card>{children}</Card>
        </main>
      </div>
      <div className="fixed inset-y-0 right-0 w-1/2 max-lg:hidden">
        <Image
          src={windowSeat}
          alt="Plane wing above the clouds at sunset, seen from a window seat"
          fill
          placeholder="blur"
          sizes="50vw"
          className="object-cover"
        />
      </div>
    </>
  );
}
