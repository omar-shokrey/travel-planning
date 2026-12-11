'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { HeaderMenu } from './header-menu';
import { LinkButton } from './link-button';
import { type NavItem, NavLinks } from './nav-links';

interface AccountActionsProps {
  /** `null` for a guest. */
  user: { name: string; email: string; preferredCurrency?: string } | null;
  /** The pages of the account menu. They depend on the role. */
  links: NavItem[];
  unreadCount: number;
  onLogout?: () => void;
}

/** The right side of a header: log in, or currency, notifications and account. */
export function AccountActions({
  user,
  links,
  unreadCount,
  onLogout,
}: AccountActionsProps) {
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <LinkButton href="/login" variant="ghost" className="px-4!">
          Log in
        </LinkButton>
        <LinkButton href="/register" className="max-md:hidden">
          Sign up
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {user.preferredCurrency && (
        <Link
          href="/account"
          aria-label={`Currency: ${user.preferredCurrency}. Change it in your account`}
          className="inline-flex min-h-11 items-center rounded-pill px-3 font-semibold transition-[background-color] hover:bg-surface-hover max-md:hidden"
        >
          {user.preferredCurrency}
        </Link>
      )}
      <Link
        href="/notifications"
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : 'Notifications'
        }
        className="relative inline-flex size-11 items-center justify-center rounded-pill transition-[background-color] hover:bg-surface-hover"
      >
        <Bell className="size-5" aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0 min-w-5 rounded-pill bg-champagne px-1 text-center text-caption leading-5 font-bold text-on-champagne">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Link>
      <HeaderMenu
        label="Account"
        trigger={
          <span className="inline-flex size-8 items-center justify-center rounded-pill bg-ink font-semibold text-on-ink uppercase">
            {[...user.name][0]}
          </span>
        }
      >
        <div className="mb-2 border-b border-border px-3 pt-1 pb-3">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="truncate text-small text-text-2">{user.email}</p>
        </div>
        <NavLinks items={links} layout="stack" />
        <button
          type="button"
          onClick={onLogout}
          className="mt-1 flex min-h-11 w-full cursor-pointer items-center rounded-field px-3 font-semibold text-text-2 transition-[background-color,color] enabled-hover:bg-surface-hover enabled-hover:text-text"
        >
          Log out
        </button>
      </HeaderMenu>
    </div>
  );
}
