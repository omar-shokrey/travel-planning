import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { CONTROL_CLASS } from './control-styles';

/** The browser's own list, with our box around it. Put it in a `Field`. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <span className={cn('relative block', className)}>
      <select
        {...props}
        className={cn(CONTROL_CLASS, 'appearance-none pr-10')}
      />
      <ChevronDown
        className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4"
        aria-hidden
      />
    </span>
  );
}
