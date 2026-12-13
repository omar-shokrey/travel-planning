import { type ComponentProps, type ReactNode, useId } from 'react';
import { cn } from '@/lib/cn';
import { FieldError } from './field';

interface ChoiceProps extends Omit<ComponentProps<'input'>, 'type' | 'id'> {
  /** Text, or text with a link. The whole row is clickable. */
  label: ReactNode;
  error?: string;
}

/** The row behind `Checkbox` and `Radio`: the browser's own control and its label. */
function Choice({
  type,
  label,
  error,
  className,
  ...props
}: ChoiceProps & { type: 'checkbox' | 'radio' }) {
  const errorId = useId();

  return (
    <div className={className}>
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed has-disabled:text-text-2">
        <input
          {...props}
          type={type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="size-5 shrink-0 cursor-[inherit] accent-ink"
        />
        <span>{label}</span>
      </label>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

/** One setting that is on or off, or several options that can be combined. */
export function Checkbox(props: ChoiceProps) {
  return <Choice {...props} type="checkbox" />;
}

/** One option of a `RadioGroup`. Options of a group share the same `name`. */
export function Radio(props: Omit<ChoiceProps, 'error'>) {
  return <Choice {...props} type="radio" />;
}

/** Two to five options of which one is chosen. Use a `Select` for more. */
export function RadioGroup({
  legend,
  className,
  children,
}: {
  legend: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={cn('flex flex-col', className)}>
      <legend className="text-caption font-bold">{legend}</legend>
      {children}
    </fieldset>
  );
}
