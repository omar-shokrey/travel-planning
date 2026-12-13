'use client';

import { ErrorState } from '@/components/ui/error-state';
import { inter } from './fonts';
import './globals.css';

/**
 * The last safety net: it replaces the root layout when that fails, so it
 * brings its own `<html>` and styles.
 */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <title>Something went wrong · Travel Planning</title>
        <main className="flex min-h-dvh items-center justify-center">
          <ErrorState
            titleAs="h1"
            title="Something went wrong"
            description="Try again. If it keeps happening, come back in a few minutes."
            onRetry={retry}
          />
        </main>
      </body>
    </html>
  );
}
