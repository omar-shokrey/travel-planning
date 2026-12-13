import Link from 'next/link';
import { SITE_LINKS } from './site-header';

/** The end of every public page. The logo is only in the header. */
export function SiteFooter() {
  return (
    <footer className="flex flex-col gap-4 border-t border-border bg-surface-subtle px-gutter py-8 md:flex-row md:items-center md:justify-between">
      <nav aria-label="Footer">
        <ul className="flex flex-wrap gap-x-6">
          {SITE_LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                className="inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="text-text-2">
        Payments run in test mode. No real booking is made.
      </p>
    </footer>
  );
}
