'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Price } from '@/components/ui/price';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { formatDate } from '@/lib/format-date';
import { textOf } from '@/lib/use-api-form';
import { ActivityPhotos } from './activity-photos';
import { DeleteButton } from './delete-button';
import {
  ActivityForm,
  BudgetForm,
  CityField,
  TransportForm,
} from './entry-forms';
import { FormDialog } from './form-dialog';
import { BUDGET_CATEGORIES, cityName } from './labels';
import { useAction } from './use-action';

type Day = Schemas['ItineraryDayResponseDto'];
type Money = Schemas['MoneyResponseDto'];

/** An amount as entered, and the same in the reader's currency (ITN-18). */
function Amount({
  amount,
  currency,
  converted,
}: {
  amount: number;
  currency: string;
  converted?: Money | null;
}) {
  return (
    <span>
      <Price amount={amount} currency={currency} />
      {converted && converted.currency !== currency && (
        <span className="text-small text-text-2">
          {' '}
          (about{' '}
          <Price amount={converted.amount} currency={converted.currency} />)
        </span>
      )}
    </span>
  );
}

/** ITN-05 to ITN-16: one day, with what happens and what it costs. */
export function DayCard({
  itineraryId,
  day,
  days,
}: {
  itineraryId: string;
  day: Day;
  days: Day[];
}) {
  const move = useAction();
  const dayPath = `/itineraries/${encodeURIComponent(itineraryId)}/days/${encodeURIComponent(day.id)}`;
  const label = `day ${day.dayNumber}`;

  function moveTo(position: number) {
    void move.run(
      () =>
        api.patch(
          `/itineraries/${encodeURIComponent(itineraryId)}/days/reorder`,
          { dayId: day.id, position } satisfies Schemas['MoveDayDto'],
        ),
      `Day moved to day ${position}`,
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-card-title">
            Day {day.dayNumber} · {cityName(day.cityId)}
          </h3>
          <p className="text-small text-text-2">
            <time dateTime={day.date}>{formatDate(day.date)}</time>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Move ${label} up`}
            disabled={day.dayNumber === 1 || move.pending}
            onClick={() => moveTo(day.dayNumber - 1)}
          >
            <ArrowUp className="size-4" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Move ${label} down`}
            disabled={day.dayNumber === days.length || move.pending}
            onClick={() => moveTo(day.dayNumber + 1)}
          >
            <ArrowDown className="size-4" aria-hidden />
          </Button>
          <FormDialog
            trigger="Edit"
            triggerLabel={`Edit ${label}`}
            title={`Edit day ${day.dayNumber}`}
            submitLabel="Save day"
            done="Day saved"
            send={(data) =>
              api.patch(dayPath, {
                cityId: textOf(data, 'cityId'),
                notes: textOf(data, 'notes'),
              } satisfies Schemas['UpdateDayDto'])
            }
          >
            {(errors) => (
              <>
                <CityField
                  name="cityId"
                  label="City"
                  initial={day.cityId}
                  error={errors.cityId}
                />
                <Field label="Notes" optional error={errors.notes}>
                  {(control) => (
                    <Textarea
                      {...control}
                      name="notes"
                      rows={3}
                      defaultValue={day.notes}
                    />
                  )}
                </Field>
              </>
            )}
          </FormDialog>
          <DeleteButton
            url={dayPath}
            what={label}
            label={`Delete ${label}`}
            description="Its activities, budget and transport costs are deleted too, and the later days move up by one."
          />
        </div>
      </div>
      {move.error && (
        <p role="alert" className="text-small text-danger">
          {move.error}
        </p>
      )}
      {day.notes && (
        <p className="break-words whitespace-pre-line">{day.notes}</p>
      )}

      <section
        className="flex flex-col gap-2"
        aria-label={`Activities of ${label}`}
      >
        <h4 className="text-caption font-bold">Activities</h4>
        {day.activities.length === 0 ? (
          <p className="text-small text-text-2">No activities yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {day.activities.map((activity) => (
              <li
                key={activity.id}
                className="flex flex-col gap-2 border-t border-border pt-3 first:border-0 first:pt-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      {activity.time && (
                        <span className="tabular-nums">{activity.time} · </span>
                      )}
                      {activity.name}
                    </p>
                    {activity.cost !== undefined && activity.currency && (
                      <p className="text-small">
                        <Amount
                          amount={activity.cost}
                          currency={activity.currency}
                          converted={activity.converted}
                        />
                      </p>
                    )}
                    {activity.description && (
                      <p className="text-small break-words whitespace-pre-line text-text-2">
                        {activity.description}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <ActivityForm
                      itineraryId={itineraryId}
                      dayId={day.id}
                      activity={activity}
                    />
                    <DeleteButton
                      url={`/activities/${encodeURIComponent(activity.id)}`}
                      what="this activity"
                      label={`Delete ${activity.name}`}
                    />
                  </div>
                </div>
                <ActivityPhotos
                  activityId={activity.id}
                  activityName={activity.name}
                  photos={activity.images}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="flex flex-col gap-2"
        aria-label={`Budget of ${label}`}
      >
        <h4 className="text-caption font-bold">Budget</h4>
        {day.budgetEntries.length === 0 ? (
          <p className="text-small text-text-2">No budget yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {day.budgetEntries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  {BUDGET_CATEGORIES[entry.category]}:{' '}
                  <Amount
                    amount={entry.amount}
                    currency={entry.currency}
                    converted={entry.converted}
                  />
                </span>
                <span className="flex gap-1">
                  <BudgetForm
                    itineraryId={itineraryId}
                    dayId={day.id}
                    entry={entry}
                  />
                  <DeleteButton
                    url={`/budgets/${encodeURIComponent(entry.id)}`}
                    what="this budget entry"
                    label={`Delete ${BUDGET_CATEGORIES[entry.category]} budget`}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="flex flex-col gap-2"
        aria-label={`Transport between cities on ${label}`}
      >
        <h4 className="text-caption font-bold">Transport between cities</h4>
        {day.transportCosts.length === 0 ? (
          <p className="text-small text-text-2">No transport costs yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {day.transportCosts.map((cost) => (
              <li
                key={cost.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="break-words">
                  {cost.mode}, {cityName(cost.fromCityId)} to{' '}
                  {cityName(cost.toCityId)}:{' '}
                  <Amount
                    amount={cost.amount}
                    currency={cost.currency}
                    converted={cost.converted}
                  />
                </span>
                <span className="flex gap-1">
                  <TransportForm
                    itineraryId={itineraryId}
                    days={days}
                    dayId={day.id}
                    cost={cost}
                  />
                  <DeleteButton
                    url={`/transport-costs/${encodeURIComponent(cost.id)}`}
                    what="this transport cost"
                    label={`Delete ${cost.mode} from ${cityName(cost.fromCityId)}`}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <ActivityForm itineraryId={itineraryId} dayId={day.id} />
        <BudgetForm itineraryId={itineraryId} dayId={day.id} />
        <TransportForm itineraryId={itineraryId} days={days} dayId={day.id} />
      </div>
    </Card>
  );
}
