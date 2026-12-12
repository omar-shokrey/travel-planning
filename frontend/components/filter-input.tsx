'use client';

import { type ComponentProps, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';

/**
 * A text or date field of a filter form that follows the address. "Clear
 * filters" does not reload the page, so a plain `defaultValue` would keep what
 * was typed. A `key` would fix that too, but it replaces the field, which loses
 * the focus of someone who pressed Enter in it.
 */
export function FilterInput({
  value,
  ...props
}: Omit<ComponentProps<typeof Input>, 'defaultValue' | 'ref' | 'value'> & {
  /** The filter in the address. */
  value: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current && input.current.value !== value)
      input.current.value = value;
  }, [value]);

  return <Input {...props} ref={input} defaultValue={value} />;
}
