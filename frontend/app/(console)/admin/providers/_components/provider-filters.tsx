import Form from 'next/form';
import { FilterInput } from '@/components/filter-input';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import {
  hasProviderFilters,
  PROVIDER_SEARCH_MAX_LENGTH,
  PROVIDER_STATUSES,
  PROVIDER_TYPES,
  type ProviderFilters as Filters,
} from '@/lib/admin-providers';

/**
 * ACC-15. A GET form: the filters go into the address, so they survive a
 * reload and can be shared. The page leaves the empty ones out of the API call.
 * The `key` of a select makes it follow the address after "Clear filters".
 */
export function ProviderFilters({
  filters,
  errors,
}: {
  filters: Filters;
  errors: Record<string, string | undefined>;
}) {
  return (
    <Form
      action="/admin/providers"
      role="search"
      aria-label="Filter providers"
      className="grid gap-4 md:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto_auto] lg:items-start"
    >
      <Field
        label="Search"
        hint="Part of the name, or an airline's code."
        optional
        error={errors.search}
        className="md:col-span-3 lg:col-span-1"
      >
        {(control) => (
          <FilterInput
            {...control}
            name="search"
            type="search"
            maxLength={PROVIDER_SEARCH_MAX_LENGTH}
            value={filters.search}
          />
        )}
      </Field>
      <Field label="Type" optional error={errors.type}>
        {(control) => (
          <Select
            key={filters.type}
            {...control}
            name="type"
            defaultValue={filters.type}
          >
            <option value="">Airlines and hotels</option>
            {PROVIDER_TYPES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}s
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Status" optional error={errors.active}>
        {(control) => (
          <Select
            key={filters.active}
            {...control}
            name="active"
            defaultValue={filters.active}
          >
            <option value="">Any status</option>
            {PROVIDER_STATUSES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Button type="submit" className="lg:mt-5">
        Apply
      </Button>
      {hasProviderFilters(filters) && (
        <LinkButton href="/admin/providers" variant="ghost" className="lg:mt-5">
          Clear filters
        </LinkButton>
      )}
    </Form>
  );
}
