import { ChevronDown, Search } from 'lucide-react';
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

interface SearchSelectProps extends Omit<
  ComponentProps<'select'>,
  'id' | 'className' | 'children'
> {
  label: string;
  /** The name of the filter in the address. */
  name: string;
  /** Shown before a choice is made. It is never sent. */
  placeholder: string;
  /** `value` is what is sent, such as "new_york". */
  options: { value: string; label: string }[];
}

/**
 * A `SearchField` with a fixed list, for a filter that takes an id. Typed text
 * could be any name, and the API would find nothing for it.
 */
export function SearchSelect({
  label,
  placeholder,
  options,
  ...props
}: SearchSelectProps) {
  return (
    <div className="min-w-0">
      <label className="flex cursor-pointer flex-col px-4 py-2 focus-within:rounded-field focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-solid lg:px-5 lg:focus-within:rounded-pill">
        <span className="text-caption font-bold">{label}</span>
        <span className="relative">
          <select
            // Starts on the placeholder, unless the caller controls the value.
            {...(props.value === undefined && { defaultValue: '' })}
            {...props}
            className="min-h-7 w-full min-w-0 cursor-pointer appearance-none bg-transparent pr-6 text-body text-text outline-none has-[option[value='']:checked]:text-text-2"
          >
            {/* Empty and first: a `required` list then needs a choice. An
                optional list can go back to it, to send nothing. */}
            <option value="" disabled={Boolean(props.required)}>
              {placeholder}
            </option>
            {options.map(({ value, label: text }) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute inset-y-0 right-0 my-auto size-4"
            aria-hidden
          />
        </span>
      </label>
    </div>
  );
}
