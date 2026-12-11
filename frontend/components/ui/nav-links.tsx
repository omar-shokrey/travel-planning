'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { activeHref } from '@/lib/is-active-path';

export interface NavItem {
  href: string;
  label: string;
}

const LAYOUTS = {
  /** A row in the header, with a line under the current page. */
  bar: {
    list: 'flex h-full items-stretch gap-6',
    link: 'inline-flex h-full min-w-11 items-center justify-center border-y-2 border-transparent px-1 font-semibold',
    active: 'border-b-ink text-text',
    idle: 'text-text-2 hover:text-text',
  },
  /** The sidebar of a console. On a narrow screen: rows that wrap. */
  sidebar: {
    list: 'flex flex-wrap gap-1 lg:flex-col',
    link: 'flex min-h-11 items-center rounded-field px-3 font-semibold',
    active: 'bg-surface-hover text-text',
    idle: 'text-text-2 hover:bg-surface-hover hover:text-text',
  },
  /** A column in a menu. */
  stack: {
    list: 'flex flex-col gap-1',
    link: 'flex min-h-11 items-center rounded-field px-3 font-semibold',
    active: 'bg-surface-hover text-text',
    idle: 'text-text-2 hover:bg-surface-hover hover:text-text',
  },
};

/** Links to the main places, with the current one marked. */
export function NavLinks({
  items,
  layout,
}: {
  items: NavItem[];
  layout: keyof typeof LAYOUTS;
}) {
  const active = activeHref(
    usePathname(),
    items.map(({ href }) => href),
  );
  const styles = LAYOUTS[layout];

  return (
    <ul className={styles.list}>
      {items.map(({ href, label }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={href === active ? 'page' : undefined}
            className={cn(
              styles.link,
              'transition-[background-color,color]',
              href === active ? styles.active : styles.idle,
            )}
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
