import { Search } from 'lucide-react';
import Form from 'next/form';
import { type ComponentProps, type ReactNode, useId } from 'react';

interface SearchPillProps {
  /** The results page. The fields are added to its address as `?name=value`. */
  action: string;
  /** What is searched, such as "Search flights". */
  label: string;
  /** Two to five `SearchField`s. */
  children: ReactNode;
}

/**
 * The search bar of the home and results pages. It is a plain GET form, so the
 * filters are in the address and a search can be shared. On narrow screens the
 * fields are stacked.
 */
export function SearchPill({ action, label, children }: SearchPillProps) {
  return (
    <Form
      action={action}
      role="search"
      aria-label={label}
      className="flex flex-col rounded-card border border-field-border bg-surface p-2 shadow-2 lg:flex-row lg:items-center lg:rounded-pill"
    >
      <div className="grid flex-1 divide-y divide-border lg:auto-cols-fr lg:grid-flow-col lg:divide-x lg:divide-y-0">
        {children}
      </div>
      <button
        type="submit"
        className="mt-2 inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-field bg-ink font-semibold text-on-ink transition-[background-color,scale] enabled-hover:bg-ink-hover active:scale-[0.98] lg:mt-0 lg:ml-2 lg:size-12 lg:shrink-0 lg:rounded-pill"
      >
        <Search className="size-5" aria-hidden />
        <span className="lg:sr-only">{label}</span>
      </button>
    </Form>
  );
}

interface SearchFieldProps extends Omit<
  ComponentProps<'input'>,
  'id' | 'list' | 'className'
> {
  label: string;
  /** The name of the filter in the address. */
  name: string;
  /** Suggestions while typing. `value` is what is sent, such as "CAI". */
  options?: { value: string; label: string }[];
}

/** One part of a `SearchPill`: a small label above a field without a box. */
export function SearchField({ label, options, ...props }: SearchFieldProps) {
  const listId = useId();

  return (
    <div className="min-w-0">
      <label className="flex cursor-text flex-col px-4 py-2 focus-within:rounded-field focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-solid lg:px-5 lg:focus-within:rounded-pill">
        <span className="text-caption font-bold">{label}</span>
        <input
          {...props}
          list={options && listId}
          className="min-h-7 w-full min-w-0 bg-transparent text-body text-text outline-none placeholder:text-text-2"
        />
      </label>
      {/* Outside the label, so the suggestions are not part of its name. */}
      {options && (
        <datalist id={listId}>
          {options.map(({ value, label: text }) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </datalist>
      )}
    </div>
  );
}
