import { X } from 'lucide-react';
import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import {
  adminAuditHref,
  type AdminAuditFilters,
  AUDIT_ACTIONS,
  AUDIT_TARGET_TYPES,
  hasAuditFilters,
} from '@/lib/admin-audit-filters';

/**
 * GEN-07. A GET form: the filters go into the address, so they survive a
 * reload and can be shared. It never sends `page`, so a new filter starts at
 * page 1. The ids have no field: they come from a link, stay in the form as
 * hidden values, and are shown below it, each with a way to remove it.
 * The `key` of a select makes it follow the address: without it, the old choice
 * stays visible after "Clear filters", which does not reload the page.
 */
export function AuditFilters({
  filters,
  errors,
  myId,
}: {
  filters: AdminAuditFilters;
  errors: Record<string, string | undefined>;
  /** The id of the admin who looks at the page, shown as "You". */
  myId: string;
}) {
  const ids = [
    {
      name: 'adminId',
      text: `Admin: ${filters.adminId === myId ? 'You' : filters.adminId}`,
      value: filters.adminId,
    },
    {
      name: 'targetId',
      text: `Target id: ${filters.targetId}`,
      value: filters.targetId,
    },
  ].filter(({ value }) => value);

  return (
    <div className="flex flex-col gap-4">
      <Form
        action="/admin/audit-logs"
        role="search"
        aria-label="Filter the audit log"
        className="grid gap-4 md:grid-cols-2 lg:grid-cols-[repeat(2,minmax(0,1fr))_auto_auto] lg:items-start"
      >
        <Field label="Action" optional error={errors.action}>
          {(control) => (
            <Select
              key={filters.action}
              {...control}
              name="action"
              defaultValue={filters.action}
            >
              <option value="">All actions</option>
              {AUDIT_ACTIONS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Target type" optional error={errors.targetType}>
          {(control) => (
            <Select
              key={filters.targetType}
              {...control}
              name="targetType"
              defaultValue={filters.targetType}
            >
              <option value="">All target types</option>
              {AUDIT_TARGET_TYPES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {ids.map(({ name, value }) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <Button type="submit" className="lg:mt-5">
          Apply
        </Button>
        {hasAuditFilters(filters) && (
          <LinkButton
            href="/admin/audit-logs"
            variant="ghost"
            className="lg:mt-5"
          >
            Clear filters
          </LinkButton>
        )}
      </Form>

      {ids.length > 0 && (
        <ul className="flex flex-wrap gap-3" aria-label="Active id filters">
          {ids.map(({ name, text }) => (
            <li key={name} className="max-w-full">
              <LinkButton
                href={adminAuditHref({ ...filters, [name]: '' })}
                variant="secondary"
                size="sm"
                className="max-w-full break-all"
              >
                {text}
                <span className="sr-only">, remove this filter</span>
                <X className="size-4 shrink-0" aria-hidden />
              </LinkButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
