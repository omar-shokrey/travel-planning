import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { CONTROL_CLASS } from './control-styles';

/** A text field for several lines. Put it in a `Field`, which gives it a label. */
export function Textarea({
  rows = 4,
  className,
  ...props
}: ComponentProps<'textarea'>) {
  return (
    <textarea
      {...props}
      rows={rows}
      className={cn(CONTROL_CLASS, 'py-3', className)}
    />
  );
}
