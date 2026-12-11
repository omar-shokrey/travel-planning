import { CircleAlert } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { cn } from '@/lib/cn';

/** What `Field` gives its control: spread it on `Input`, `Select` or `Textarea`. */
export interface FieldControlProps {
  id: string;
  required: boolean;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  label: string;
  hint?: string;
  /** What is wrong and how to fix it. Shown instead of the hint (GEN-02). */
  error?: string;
  /** Fields are required unless marked; the label then says "(optional)". */
  optional?: boolean;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

/**
 * A label, a control, and a hint or an error. `children` is a function, so the
 * label and the message are always linked to the control:
 *
 *   <Field label="Email" error={error}>
 *     {(control) => <Input {...control} type="email" />}
 *   </Field>
 */
export function Field({
  label,
  hint,
  error,
  optional = false,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-caption font-bold">
        {label}
        {optional && (
          <span className="font-normal text-text-2"> (optional)</span>
        )}
      </label>
      {children({
        id,
        required: !optional,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? messageId : undefined,
      })}
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={messageId} className="text-caption text-text-2">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** The error under a control: an icon and text, never colour alone. */
export function FieldError({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <p id={id} className="flex gap-1 text-caption text-danger">
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}
