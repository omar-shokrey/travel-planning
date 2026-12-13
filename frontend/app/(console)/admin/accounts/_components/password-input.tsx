'use client';

import { Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';

/**
 * A temporary password the admin types (ACC-07a, ACC-13), with a show/hide
 * button. The value stays in the input only: it is never kept in state,
 * stored in the browser or put in an address.
 */
export function PasswordInput(props: Omit<ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        className="min-w-0 flex-1"
      />
      <IconButton
        // A toggle keeps one name; `aria-pressed` says whether it is on.
        label="Show password"
        aria-pressed={visible}
        onClick={() => setVisible((shown) => !shown)}
      >
        {visible ? (
          <EyeOff className="size-5" aria-hidden />
        ) : (
          <Eye className="size-5" aria-hidden />
        )}
      </IconButton>
    </div>
  );
}
