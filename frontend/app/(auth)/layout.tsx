import { Card } from '@/components/ui/card';
import { Logo } from '@/components/ui/logo';

/** Log in, sign up and change password: one card and nothing that distracts. */
export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-gutter pb-8">
      <header className="flex h-header items-center">
        <Logo />
      </header>
      <main className="flex w-full max-w-md flex-1 flex-col justify-center">
        <Card>{children}</Card>
      </main>
    </div>
  );
}
