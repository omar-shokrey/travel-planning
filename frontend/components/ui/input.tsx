import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { CONTROL_CLASS } from './control-styles';

/** A one-line text field. Put it in a `Field`, which gives it a label. */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input {...props} className={cn(CONTROL_CLASS, className)} />;
}
