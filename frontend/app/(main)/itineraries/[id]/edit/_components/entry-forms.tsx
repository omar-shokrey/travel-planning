'use client';

import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import { CITIES } from '@/lib/api/mocks/cities';
import type { Schemas } from '@/lib/api/types';
import { formatDate } from '@/lib/format-date';
import { textOf } from '@/lib/use-api-form';
import { FormDialog } from './form-dialog';
import { BUDGET_CATEGORIES, type BudgetCategory } from './labels';
import { MoneyFields, readMoney } from './money-fields';

type Activity = Schemas['ActivityResponseDto'];
type Budget = Schemas['BudgetEntryResponseDto'];
type Transport = Schemas['TransportCostResponseDto'];
type Day = { id: string; dayNumber: number; date: string; cityId: string };

/** ITN-07: add an activity to a day, or edit one. */
export function ActivityForm({
  itineraryId,
  dayId,
  activity,
}: {
  itineraryId: string;
  dayId: string;
  activity?: Activity;
}) {
  // The API can change a cost but not remove it: an edit without a cost keeps
  // the old one, and `null` is refused (ITN-07). So once there is a cost, the
  // field is required.
  const initialCost =
    activity?.cost !== undefined && activity.currency
      ? { amount: activity.cost, currency: activity.currency }
      : null;
  return (
    <FormDialog
      trigger={activity ? 'Edit' : 'Add activity'}
      triggerLabel={activity ? `Edit ${activity.name}` : undefined}
      triggerVariant={activity ? 'ghost' : 'secondary'}
      title={activity ? 'Edit activity' : 'Add an activity'}
      submitLabel={activity ? 'Save activity' : 'Add activity'}
      done={activity ? 'Activity saved' : 'Activity added'}
      send={(data) => {
        const cost = readMoney(data, 'cost');
        if (initialCost && !cost) {
          const message =
            'Enter a cost. A cost can be changed but not removed.';
          throw new ApiError(400, message, { cost: message });
        }
        const body: Schemas['UpdateActivityDto'] = {
          name: textOf(data, 'name'),
          description: textOf(data, 'description'),
          // An empty text removes the time (the API's rule).
          time: textOf(data, 'time'),
          ...(cost && { cost: cost.amount, currency: cost.currency }),
        };
        return activity
          ? api.patch(`/activities/${encodeURIComponent(activity.id)}`, body)
          : api.post(
              `/itineraries/${encodeURIComponent(itineraryId)}/days/${encodeURIComponent(dayId)}/activities`,
              body,
            );
      }}
    >
      {(errors) => (
        <>
          <Field label="Name" error={errors.name}>
            {(control) => (
              <Input
                {...control}
                name="name"
                maxLength={100}
                defaultValue={activity?.name}
              />
            )}
          </Field>
          <Field label="Time" optional error={errors.time}>
            {(control) => (
              <Input
                {...control}
                name="time"
                type="time"
                defaultValue={activity?.time}
              />
            )}
          </Field>
          <Field label="Description" optional error={errors.description}>
            {(control) => (
              <Textarea
                {...control}
                name="description"
                rows={3}
                maxLength={1000}
                defaultValue={activity?.description}
              />
            )}
          </Field>
          <MoneyFields
            amountName="cost"
            amountLabel="Cost"
            optional={!initialCost}
            hint={
              initialCost ? 'A cost can be changed but not removed.' : undefined
            }
            initial={initialCost}
            errors={errors}
          />
        </>
      )}
    </FormDialog>
  );
}

/** ITN-12: a budget entry of a day, in one of four categories. */
export function BudgetForm({
  itineraryId,
  dayId,
  entry,
}: {
  itineraryId: string;
  dayId: string;
  entry?: Budget;
}) {
  return (
    <FormDialog
      trigger={entry ? 'Edit' : 'Add budget'}
      triggerLabel={
        entry ? `Edit ${BUDGET_CATEGORIES[entry.category]} budget` : undefined
      }
      triggerVariant={entry ? 'ghost' : 'secondary'}
      title={entry ? 'Edit budget' : 'Add to the budget'}
      submitLabel={entry ? 'Save budget' : 'Add budget'}
      done={entry ? 'Budget saved' : 'Budget added'}
      send={(data) => {
        const money = readMoney(data, 'amount');
        const body: Schemas['CreateBudgetEntryDto'] = {
          category: textOf(data, 'category') as BudgetCategory,
          amount: money?.amount ?? 0,
          currency: money?.currency ?? textOf(data, 'currency'),
        };
        return entry
          ? api.patch(`/budgets/${encodeURIComponent(entry.id)}`, body)
          : api.post(
              `/itineraries/${encodeURIComponent(itineraryId)}/days/${encodeURIComponent(dayId)}/budgets`,
              body,
            );
      }}
    >
      {(errors) => (
        <>
          <Field label="Category" error={errors.category}>
            {(control) => (
              <Select
                {...control}
                name="category"
                defaultValue={entry?.category ?? 'food'}
              >
                {Object.entries(BUDGET_CATEGORIES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <MoneyFields
            amountName="amount"
            amountLabel="Amount"
            initial={entry}
            errors={errors}
          />
        </>
      )}
    </FormDialog>
  );
}

/** ITN-16: a trip between two cities on one day of the itinerary. */
export function TransportForm({
  itineraryId,
  days,
  dayId,
  cost,
}: {
  itineraryId: string;
  days: Day[];
  dayId: string;
  cost?: Transport;
}) {
  return (
    <FormDialog
      trigger={cost ? 'Edit' : 'Add transport'}
      triggerLabel={cost ? `Edit ${cost.mode}` : undefined}
      triggerVariant={cost ? 'ghost' : 'secondary'}
      title={cost ? 'Edit transport cost' : 'Add a transport cost'}
      description="A trip between two cities, such as a train or a flight."
      submitLabel={cost ? 'Save transport' : 'Add transport'}
      done={cost ? 'Transport saved' : 'Transport added'}
      send={(data) => {
        const money = readMoney(data, 'amount');
        const body: Schemas['CreateTransportCostDto'] = {
          dayId: textOf(data, 'dayId'),
          mode: textOf(data, 'mode'),
          fromCityId: textOf(data, 'fromCityId'),
          toCityId: textOf(data, 'toCityId'),
          amount: money?.amount ?? 0,
          currency: money?.currency ?? textOf(data, 'currency'),
        };
        return cost
          ? api.patch(`/transport-costs/${encodeURIComponent(cost.id)}`, body)
          : api.post(
              `/itineraries/${encodeURIComponent(itineraryId)}/transport-costs`,
              body,
            );
      }}
    >
      {(errors) => (
        <>
          <Field
            label="How you travel"
            hint="For example train, bus or flight."
            error={errors.mode}
          >
            {(control) => (
              <Input
                {...control}
                name="mode"
                maxLength={50}
                defaultValue={cost?.mode}
              />
            )}
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <CityField
              name="fromCityId"
              label="From"
              initial={cost?.fromCityId}
              error={errors.fromCityId}
            />
            <CityField
              name="toCityId"
              label="To"
              initial={cost?.toCityId}
              error={errors.toCityId}
            />
          </div>
          <Field label="Day" error={errors.dayId}>
            {(control) => (
              <Select {...control} name="dayId" defaultValue={dayId}>
                {days.map((day) => (
                  <option key={day.id} value={day.id}>
                    Day {day.dayNumber} · {formatDate(day.date)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <MoneyFields
            amountName="amount"
            amountLabel="Amount"
            initial={cost}
            errors={errors}
          />
        </>
      )}
    </FormDialog>
  );
}

/** A city of the list (TODO(backend) in cities.ts: no route lists them). */
export function CityField({
  name,
  label,
  initial,
  error,
}: {
  name: string;
  label: string;
  initial?: string;
  error?: string;
}) {
  return (
    <Field label={label} error={error}>
      {(control) => (
        <Select {...control} name={name} defaultValue={initial ?? ''}>
          <option value="" disabled>
            Choose a city
          </option>
          {CITIES.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}, {city.countryName}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
