import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ReportButton } from '@/components/report-button';
import { SaveFavourite } from '@/components/save-favourite';
import { Card } from '@/components/ui/card';
import { Price } from '@/components/ui/price';
import { toApiError } from '@/lib/api/api-error';
import { countryName } from '@/lib/api/mocks/countries';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { getUser } from '@/lib/auth/server';
import { canSaveFavourites, loadSavedState } from '@/lib/favourites';
import { formatDate } from '@/lib/format-date';
import { BUDGET_CATEGORIES, cityName } from './edit/_components/labels';
import { CloneButton } from './_components/clone-button';

export const metadata: Metadata = { title: 'Itinerary' };

type Itinerary = Schemas['PublicItineraryDetailResponseDto'];
type Money = Schemas['MoneyResponseDto'];

function Amounts({ amounts }: { amounts: Money[] }) {
  if (amounts.length === 0) return <span className="text-text-2">nothing</span>;
  return (
    <>
      {amounts.map((money, index) => (
        <span key={money.currency}>
          {index > 0 && ' + '}
          <Price amount={money.amount} currency={money.currency} />
        </span>
      ))}
    </>
  );
}

/** ITN-21, GEN-09 and BON-02: a public itinerary, to copy, report or save. */
export default async function PublicItineraryPage({
  params,
}: PageProps<'/itineraries/[id]'>) {
  const { id } = await params;
  const [api, user] = await Promise.all([apiServer(), getUser()]);

  let itinerary: Itinerary;
  try {
    ({ data: itinerary } = await api.get<Itinerary>(
      `/itineraries/public/${encodeURIComponent(id)}`,
    ));
  } catch (error) {
    // A private, hidden or missing itinerary (404), or a malformed id (400).
    const status = toApiError(error).status;
    if (status === 404 || status === 400) notFound();
    throw error;
  }

  const path = `/itineraries/${itinerary.id}`;
  const mine = user?.id === itinerary.ownerId;
  const savedState = await loadSavedState(api, user, 'itinerary', itinerary.id);

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-gutter py-8">
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <h1 className="min-w-0 text-page-title break-words">
            {itinerary.title}
          </h1>
          {canSaveFavourites(user) && (
            <SaveFavourite
              {...savedState}
              targetType="itinerary"
              targetId={itinerary.id}
              itemName={itinerary.title}
              path={path}
              signedIn={user !== null}
            />
          )}
        </div>
        <p className="text-text-2">
          By {itinerary.author.name} ·{' '}
          {itinerary.countries.map(countryName).join(', ')}
        </p>
        <p className="text-text-2">
          Starts{' '}
          <time dateTime={itinerary.startDate}>
            {formatDate(itinerary.startDate)}
          </time>{' '}
          · {itinerary.dayCount} {itinerary.dayCount === 1 ? 'day' : 'days'}
        </p>
        {itinerary.clonedFrom && (
          <p className="text-small text-text-2">
            Copied from an itinerary by {itinerary.clonedFrom.authorName}.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {mine ? (
            <p className="text-small text-text-2">
              This is your itinerary. You edit it from My itineraries.
            </p>
          ) : (
            <>
              <CloneButton
                itineraryId={itinerary.id}
                path={path}
                signedIn={user !== null}
              />
              <ReportButton
                targetType="itinerary"
                targetId={itinerary.id}
                label="Report itinerary"
                path={path}
                signedIn={user !== null}
                size="md"
              />
            </>
          )}
        </div>
      </header>

      {itinerary.days.length === 0 ? (
        <p className="text-text-2">This itinerary has no days yet.</p>
      ) : (
        itinerary.cityGroups.map((group) => (
          <section
            key={`${group.cityId}-${group.firstDayNumber}`}
            aria-labelledby={`group-${group.firstDayNumber}`}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
              <h2 id={`group-${group.firstDayNumber}`} className="text-section">
                {cityName(group.cityId)}
                <span className="text-body font-normal text-text-2">
                  {' '}
                  · {group.dayCount} {group.dayCount === 1 ? 'day' : 'days'}
                </span>
              </h2>
              <p className="text-small">
                Budget: <Amounts amounts={group.budgetSubtotal} />
              </p>
            </div>
            {itinerary.days
              .filter(
                (day) =>
                  day.dayNumber >= group.firstDayNumber &&
                  day.dayNumber <= group.lastDayNumber,
              )
              .map((day) => (
                <Card key={day.id} className="flex flex-col gap-3">
                  <div>
                    <h3 className="text-card-title">Day {day.dayNumber}</h3>
                    <p className="text-small text-text-2">
                      <time dateTime={day.date}>{formatDate(day.date)}</time>
                    </p>
                  </div>
                  {day.notes && (
                    <p className="break-words whitespace-pre-line">
                      {day.notes}
                    </p>
                  )}
                  {day.activities.length > 0 && (
                    <ul className="flex flex-col gap-3">
                      {day.activities.map((activity) => (
                        <li key={activity.id} className="flex flex-col gap-1">
                          <p className="font-semibold break-words">
                            {activity.time && (
                              <span className="tabular-nums">
                                {activity.time} ·{' '}
                              </span>
                            )}
                            {activity.name}
                            {activity.cost !== undefined &&
                              activity.currency && (
                                <span className="font-normal text-text-2">
                                  {' '}
                                  ·{' '}
                                  <Price
                                    amount={activity.cost}
                                    currency={activity.currency}
                                  />
                                </span>
                              )}
                          </p>
                          {activity.description && (
                            <p className="text-small break-words whitespace-pre-line text-text-2">
                              {activity.description}
                            </p>
                          )}
                          {activity.images.length > 0 && (
                            <ul className="flex flex-wrap gap-2">
                              {activity.images.map((photo, index) => (
                                <li
                                  key={photo.filename}
                                  className="relative size-28 overflow-hidden rounded-field bg-photo-3"
                                >
                                  <Image
                                    src={imageUrl(photo.url)}
                                    alt={`Photo ${index + 1} of ${activity.name}`}
                                    fill
                                    sizes="7rem"
                                    className="object-cover"
                                  />
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {day.budgetEntries.length > 0 && (
                    <p className="text-small text-text-2">
                      Budget:{' '}
                      {day.budgetEntries.map((entry, index) => (
                        <span key={entry.id}>
                          {index > 0 && ', '}
                          {BUDGET_CATEGORIES[entry.category]}{' '}
                          <Price
                            amount={entry.amount}
                            currency={entry.currency}
                          />
                        </span>
                      ))}
                    </p>
                  )}
                  {day.transportCosts.map((cost) => (
                    <p key={cost.id} className="text-small text-text-2">
                      {cost.mode}, {cityName(cost.fromCityId)} to{' '}
                      {cityName(cost.toCityId)}:{' '}
                      <Price amount={cost.amount} currency={cost.currency} />
                    </p>
                  ))}
                  {day.activities.length === 0 &&
                    day.budgetEntries.length === 0 &&
                    day.transportCosts.length === 0 &&
                    !day.notes && (
                      <p className="text-small text-text-2">
                        Nothing planned yet.
                      </p>
                    )}
                </Card>
              ))}
          </section>
        ))
      )}
    </article>
  );
}
