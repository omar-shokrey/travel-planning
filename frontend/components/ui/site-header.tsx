import { Menu } from 'lucide-react';
import type { ReactNode } from 'react';
import { HeaderMenu } from './header-menu';
import { Logo } from './logo';
import { type NavItem, NavLinks } from './nav-links';
import { SkipLink } from './skip-link';

export const SITE_LINKS: NavItem[] = [
  { href: '/flights', label: 'Flights' },
  { href: '/hotels', label: 'Hotels' },
  { href: '/itineraries', label: 'Itineraries' },
  { href: '/blog', label: 'Blog' },
];

/**
 * The header of the public site. `children` is the account side, because it
 * depends on who is logged in and the rest does not. On narrow screens the
 * links move into a menu.
 */
export function SiteHeader({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <header className="sticky top-0 z-40 flex h-header items-center justify-between gap-4 border-b border-border bg-surface px-gutter">
        <Logo />
        <nav aria-label="Main" className="h-full max-lg:hidden">
          <NavLinks items={SITE_LINKS} layout="bar" />
        </nav>
        <div className="flex items-center">
          {children}
          <HeaderMenu
            label="Menu"
            trigger={<Menu className="size-5" aria-hidden />}
            className="lg:hidden"
          >
            <nav aria-label="Main">
              <NavLinks items={SITE_LINKS} layout="stack" />
            </nav>
          </HeaderMenu>
        </div>
      </header>
    </>
  );
}
