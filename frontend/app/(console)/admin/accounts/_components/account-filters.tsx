import Form from 'next/form';
import { FilterInput } from '@/components/filter-input';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import {
  ACCOUNT_ROLES,
  ACCOUNT_SEARCH_MAX_LENGTH,
  ACCOUNT_STATUSES,
  type AdminAccountFilters,
  hasAccountFilters,
} from '@/lib/admin-account-filters';

/**
 * ACC-14. A GET form: the filters go into the address, so they survive a
 * reload and can be shared. The page leaves the empty ones out of the API call.
 * The `key` of a select makes it follow the address after "Clear filters".
 */
export function AccountFilters({
  filters,
  errors,
}: {
  filters: AdminAccountFilters;
  errors: Record<string, string | undefined>;
}) {
  return (
    <Form
      action="/admin/accounts"
      role="search"
      aria-label="Filter accounts"
      className="grid gap-4 md:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto_auto] lg:items-start"
    >
      <Field
        label="Search"
        hint="Part of the name or the email."
        optional
        error={errors.search}
        className="md:col-span-3 lg:col-span-1"
      >
        {(control) => (
          <FilterInput
            {...control}
            name="search"
            type="search"
            maxLength={ACCOUNT_SEARCH_MAX_LENGTH}
            value={filters.search}
          />
        )}
      </Field>
      <Field label="Role" optional error={errors.role}>
        {(control) => (
          <Select
            key={filters.role}
            {...control}
            name="role"
            defaultValue={filters.role}
          >
            <option value="">Any role</option>
            {ACCOUNT_ROLES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Status" optional error={errors.status}>
        {(control) => (
          <Select
            key={filters.status}
            {...control}
            name="status"
            defaultValue={filters.status}
          >
            <option value="">Any status</option>
            {ACCOUNT_STATUSES.map(({ value, label }) => (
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
      {hasAccountFilters(filters) && (
        <LinkButton href="/admin/accounts" variant="ghost" className="lg:mt-5">
          Clear filters
        </LinkButton>
      )}
    </Form>
  );
}
