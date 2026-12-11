import type { ReactNode } from 'react';
import { Logo } from './logo';
import { type NavItem, NavLinks } from './nav-links';
import { SkipLink } from './skip-link';

interface ConsoleShellProps {
  /** Who works here, such as "Airline console". */
  title: string;
  links: NavItem[];
  /** The account side of the top bar. */
  actions: ReactNode;
  children: ReactNode;
}

/**
 * The frame of the moderator and administrator pages: a top bar and a sidebar.
 * On narrow screens the sidebar is stacked above the content.
 */
export function ConsoleShell({
  title,
  links,
  actions,
  children,
}: ConsoleShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <header className="sticky top-0 z-40 flex h-header items-center justify-between gap-4 border-b border-border bg-surface px-gutter">
        <Logo />
        {actions}
      </header>
      <div className="flex flex-1 flex-col lg:flex-row">
        <nav
          aria-label={title}
          className="border-b border-border bg-surface px-gutter py-4 lg:w-72 lg:shrink-0 lg:border-r lg:border-b-0 lg:py-8"
        >
          <p className="mb-2 px-3 text-caption font-bold text-text-2">
            {title}
          </p>
          <NavLinks items={links} layout="stack" />
        </nav>
        <main id="content" className="min-w-0 flex-1 px-gutter py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
