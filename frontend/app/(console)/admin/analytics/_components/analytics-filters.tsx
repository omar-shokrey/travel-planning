import Form from 'next/form';
import { FilterInput } from '@/components/filter-input';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import {
  ANALYTICS_TYPES,
  type AnalyticsQuery,
  analyticsHref,
  type Period,
} from '@/lib/analytics-period';

/**
 * BON-01: the type tabs, the ready-made periods and the two dates. All of them
 * live in the address, so they combine, survive a reload and can be shared.
 * None sends `page`: a new choice starts at page 1. The tabs are links, like
 * those of `/admin/reports`: `SegmentedControl` keeps its choice to itself.
 */
export function AnalyticsFilters({
  query,
  presets,
  errors,
}: {
  query: AnalyticsQuery;
  presets: { label: string; period: Period }[];
  errors: Record<string, string | undefined>;
}) {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Providers by type">
        <ul className="flex flex-wrap gap-2">
          {ANALYTICS_TYPES.map(({ value, label }) => (
            <li key={value}>
              <LinkButton
                href={analyticsHref({ ...query, type: value })}
                size="sm"
                variant={value === query.type ? 'primary' : 'secondary'}
                aria-current={value === query.type ? 'page' : undefined}
              >
                {label}
              </LinkButton>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start gap-4">
          <Form
            action="/admin/analytics"
            role="search"
            aria-label="Choose the period"
            className="flex w-full flex-wrap items-start gap-4 md:w-auto"
          >
            {query.type && (
              <input type="hidden" name="type" value={query.type} />
            )}
            <Field label="From" error={errors.from} className="w-full md:w-44">
              {(control) => (
                <FilterInput
                  {...control}
                  name="from"
                  type="date"
                  value={query.from}
                />
              )}
            </Field>
            <Field label="To" error={errors.to} className="w-full md:w-44">
              {(control) => (
                <FilterInput
                  {...control}
                  name="to"
                  type="date"
                  value={query.to}
                />
              )}
            </Field>
            <Button type="submit" className="md:mt-5">
              Apply
            </Button>
          </Form>
          <ul
            aria-label="Ready-made periods"
            className="flex flex-wrap gap-2 md:mt-6"
          >
            {presets.map(({ label, period }) => {
              const current =
                period.from === query.from && period.to === query.to;
              return (
                <li key={label}>
                  <LinkButton
                    href={analyticsHref({ ...query, ...period })}
                    size="sm"
                    variant={current ? 'primary' : 'secondary'}
                    aria-current={current ? 'true' : undefined}
                  >
                    {label}
                  </LinkButton>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="text-caption text-text-2">
          Counted by the day the booking was made (UTC). Both days are included.
        </p>
      </div>
    </div>
  );
}
