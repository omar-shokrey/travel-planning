import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { LocalMoment } from '@/components/ui/local-moment';
import { Pagination } from '@/components/ui/pagination';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';
import { cn } from '@/lib/cn';
import { notificationLink } from '@/lib/notification-link';
import { pageBeforeEmpty } from '@/lib/page-before-empty';
import { MarkAllReadButton, MarkReadButton } from './_components/mark-read';

export const metadata: Metadata = { title: 'Notifications' };

type Notification = Schemas['NotificationResponseDto'];
type NotificationType = Schemas['NotificationType'];

/** `Record` makes it complete: a new type from the API fails the type check. */
const TYPE_LABELS: Record<NotificationType, string> = {
  booking_confirmed: 'Booking confirmed',
  booking_cancelled: 'Booking cancelled',
  refund: 'Refund',
  flight_changed: 'Flight changed',
  account_suspended: 'Account suspended',
  provider_deactivated: 'Provider deactivated',
};

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** GEN-01: the list, the unread ones marked, and mark as read. */
export default async function NotificationsPage({
  searchParams,
}: PageProps<'/notifications'>) {
  await requireUser('/notifications');
  const query = await searchParams;
  const unreadOnly = one(query.show) === 'unread';
  const pageNumber = Number(one(query.page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  const [{ data: list }, { data: unread }] = await Promise.all([
    api.get<Paginated<Notification>>('/notifications', {
      params: { page, unread: unreadOnly || undefined },
    }),
    api.get<Schemas['UnreadCountResponseDto']>('/notifications/unread-count'),
  ]);

  const base = unreadOnly ? '/notifications?show=unread' : '/notifications';
  const hrefFor = (target: number) =>
    target === 1 ? base : `${base}${unreadOnly ? '&' : '?'}page=${target}`;

  // Marking the last item of a later page read empties it (with Unread on):
  // the earlier pages still have items, so show the page before.
  if (list.items.length === 0 && page) {
    const target = pageBeforeEmpty(page, list.meta.totalPages);
    if (target) redirect(hrefFor(target));
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-gutter py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-page-title">Notifications</h1>
        {unread.count > 0 && <MarkAllReadButton />}
      </div>

      <nav aria-label="Which notifications">
        <ul className="flex flex-wrap gap-2">
          <li>
            <LinkButton
              href="/notifications"
              size="sm"
              variant={unreadOnly ? 'secondary' : 'primary'}
              aria-current={unreadOnly ? undefined : 'page'}
            >
              All
            </LinkButton>
          </li>
          <li>
            <LinkButton
              href="/notifications?show=unread"
              size="sm"
              variant={unreadOnly ? 'primary' : 'secondary'}
              aria-current={unreadOnly ? 'page' : undefined}
            >
              Unread ({unread.count})
            </LinkButton>
          </li>
        </ul>
      </nav>

      {list.items.length === 0 ? (
        unreadOnly ? (
          <EmptyState
            title="Nothing unread"
            description="You have read every notification."
            action={
              <LinkButton href="/notifications" variant="secondary">
                Show all notifications
              </LinkButton>
            }
          />
        ) : (
          <EmptyState
            title="No notifications yet"
            description="We tell you here when a booking is confirmed, cancelled or refunded, or when a flight changes."
            action={
              <LinkButton href="/" variant="secondary">
                Plan a trip
              </LinkButton>
            }
          />
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {list.items.map((notification) => {
            const link = notificationLink(
              notification.linkType,
              notification.linkId,
            );
            return (
              <li key={notification.id}>
                <Card className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        className={cn(
                          'text-card-title',
                          notification.read && 'font-normal',
                        )}
                      >
                        {TYPE_LABELS[notification.type] ??
                          notification.type.replaceAll('_', ' ')}
                      </h2>
                      {!notification.read && (
                        <Badge tone="champagne">New</Badge>
                      )}
                    </div>
                    <p className="break-words">{notification.message}</p>
                    <p className="text-small text-text-2">
                      <LocalMoment value={notification.createdAt} />
                    </p>
                    {link && (
                      <LinkButton
                        href={link.href}
                        variant="ghost"
                        size="sm"
                        className="self-start"
                      >
                        {link.label}
                      </LinkButton>
                    )}
                  </div>
                  {!notification.read && (
                    <MarkReadButton id={notification.id} />
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={list.meta.page}
        totalPages={list.meta.totalPages}
        hrefFor={hrefFor}
      />
    </div>
  );
}
