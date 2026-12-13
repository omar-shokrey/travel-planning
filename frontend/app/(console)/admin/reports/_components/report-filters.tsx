import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import {
  type AdminReportFilters,
  adminReportsHref,
  REPORT_STATUSES,
  REPORT_TYPES,
} from '@/lib/admin-reports';

/**
 * GEN-10: the status tabs and the type filter. Both live in the address, so
 * they combine, survive a reload and can be shared. Neither sends `page`: a
 * new choice starts at page 1. The tabs are links, like those of `/trips`:
 * `SegmentedControl` keeps its choice to itself, not in the address. The `key`
 * of the select makes it follow the address after "Show all types".
 */
export function ReportFilters({ filters }: { filters: AdminReportFilters }) {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Reports by status">
        <ul className="flex flex-wrap gap-2">
          {REPORT_STATUSES.map(({ value, label }) => (
            <li key={value}>
              <LinkButton
                href={adminReportsHref({ ...filters, status: value })}
                size="sm"
                variant={value === filters.status ? 'primary' : 'secondary'}
                aria-current={value === filters.status ? 'page' : undefined}
              >
                {label}
              </LinkButton>
            </li>
          ))}
        </ul>
      </nav>
      <Form
        action="/admin/reports"
        role="search"
        aria-label="Filter reports by type"
        className="flex flex-wrap items-end gap-4"
      >
        {filters.status !== 'open' && (
          <input type="hidden" name="status" value={filters.status} />
        )}
        <Field label="Type" optional className="w-60 max-w-full">
          {(control) => (
            <Select
              key={filters.targetType}
              {...control}
              name="targetType"
              defaultValue={filters.targetType}
            >
              <option value="">All types</option>
              {REPORT_TYPES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button type="submit" variant="secondary">
          Apply
        </Button>
      </Form>
    </div>
  );
}
