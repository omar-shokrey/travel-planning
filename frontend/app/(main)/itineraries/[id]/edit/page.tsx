import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';
import { AddDay, MAX_DAYS } from './_components/add-day';
import { BudgetSummary } from './_components/budget-summary';
import { DayCard } from './_components/day-card';
import { cityName } from './_components/labels';
import { SettingsForm } from './_components/settings-form';
import { FlightSearch, HotelSearch } from './_components/trip-search';

export const metadata: Metadata = { title: 'Edit itinerary' };

type Itinerary = Schemas['ItineraryDetailResponseDto'];
type Summary = Schemas['BudgetSummaryResponseDto'];

/**
 * ITN-01, ITN-05 to ITN-20: the editor of one of my itineraries. Days are
 * shown in their city groups (ITN-09), as the API groups them.
 */
export default async function EditItineraryPage({
  params,
}: PageProps<'/itineraries/[id]/edit'>) {
  const { id } = await params;
  await requireUser(`/itineraries/${id}/edit`);

  const api = await apiServer();
  const path = `/itineraries/${encodeURIComponent(id)}`;
  let itinerary: Itinerary;
  let summary: Summary;
  try {
    [{ data: itinerary }, { data: summary }] = await Promise.all([
      api.get<Itinerary>(path),
      api.get<Summary>(`${path}/budget-summary`),
    ]);
  } catch (error) {
    // Another user's itinerary (403) is not shown, as if it did not exist.
    const status = toApiError(error).status;
    if (status === 400 || status === 403 || status === 404) notFound();
    throw error;
  }

  const { days, cityGroups } = itinerary;
  const lastDay = days.at(-1);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-gutter py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-page-title break-words">{itinerary.title}</h1>
        <p className="text-text-2">
          Starts{' '}
          <time dateTime={itinerary.startDate}>
            {formatDate(itinerary.startDate)}
          </time>{' '}
          · {itinerary.dayCount} {itinerary.dayCount === 1 ? 'day' : 'days'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={itinerary.visibility === 'public' ? 'info' : 'neutral'}>
            {itinerary.visibility === 'public' ? 'Public' : 'Private'}
          </Badge>
          {itinerary.visibility === 'public' &&
            itinerary.moderation === 'visible' && (
              <LinkButton
                href={`/itineraries/${itinerary.id}`}
                variant="ghost"
                size="sm"
              >
                See the public page
              </LinkButton>
            )}
        </div>
        {itinerary.moderation === 'hidden' && (
          <Notice tone="danger">
            An administrator hid this itinerary. Only you can see it.
          </Notice>
        )}
        {itinerary.clonedFrom && (
          <p className="text-small text-text-2">
            Copied from an itinerary by {itinerary.clonedFrom.authorName}.
          </p>
        )}
      </header>

      <Section id="settings" title="Trip">
        <SettingsForm itinerary={itinerary} />
      </Section>

      <section aria-labelledby="days" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="days" className="text-section">
            Days ({days.length} of {MAX_DAYS})
          </h2>
          {days.length > 0 && days.length < MAX_DAYS && (
            <AddDay itineraryId={itinerary.id} lastCityId={lastDay?.cityId} />
          )}
        </div>

        {days.length === 0 ? (
          <EmptyState
            title="No days yet"
            description="Add the first day and its city, then its activities and budget."
            action={<AddDay itineraryId={itinerary.id} variant="secondary" />}
          />
        ) : (
          cityGroups.map((group) => (
            <section
              key={`${group.cityId}-${group.firstDayNumber}`}
              aria-label={`${cityName(group.cityId)}, days ${group.firstDayNumber} to ${group.lastDayNumber}`}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                <p className="text-card-title">
                  {cityName(group.cityId)}
                  <span className="font-normal text-text-2">
                    {' '}
                    · {group.dayCount} {group.dayCount === 1 ? 'day' : 'days'},{' '}
                    {formatDate(group.startDate)}
                    {group.dayCount > 1 && ` to ${formatDate(group.endDate)}`}
                  </span>
                </p>
                <p className="text-small">
                  Subtotal:{' '}
                  {group.budgetSubtotalConverted ? (
                    <Price
                      amount={group.budgetSubtotalConverted.amount}
                      currency={group.budgetSubtotalConverted.currency}
                    />
                  ) : group.budgetSubtotal.length > 0 ? (
                    group.budgetSubtotal.map((money, index) => (
                      <span key={money.currency}>
                        {index > 0 && ' + '}
                        <Price
                          amount={money.amount}
                          currency={money.currency}
                        />
                      </span>
                    ))
                  ) : (
                    <span className="text-text-2">nothing yet</span>
                  )}
                </p>
              </div>
              {days
                .filter(
                  (day) =>
                    day.dayNumber >= group.firstDayNumber &&
                    day.dayNumber <= group.lastDayNumber,
                )
                .map((day) => (
                  <DayCard
                    key={day.id}
                    itineraryId={itinerary.id}
                    day={day}
                    days={days}
                  />
                ))}
            </section>
          ))
        )}
        {days.length >= MAX_DAYS && (
          <Notice>An itinerary has {MAX_DAYS} days at most.</Notice>
        )}
      </section>

      <Section id="stays" title="Hotels for a stay">
        {cityGroups.length === 0 ? (
          <p className="text-text-2">
            Add a day first: the hotels are for the nights in one city.
          </p>
        ) : (
          <HotelSearch itineraryId={itinerary.id} cityGroups={cityGroups} />
        )}
      </Section>

      <Section id="flights" title="Flights to the first city">
        {lastDay ? (
          <FlightSearch
            itineraryId={itinerary.id}
            startDate={itinerary.startDate}
            lastDate={lastDay.date}
          />
        ) : (
          <p className="text-text-2">
            Add a day first: the flights go to the city of the first day.
          </p>
        )}
      </Section>

      <Section id="budget" title="Budget">
        <BudgetSummary summary={summary} />
      </Section>
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section aria-labelledby={id} className="flex flex-col gap-4">
        <h2 id={id} className="text-section">
          {title}
        </h2>
        {children}
      </section>
    </Card>
  );
}
