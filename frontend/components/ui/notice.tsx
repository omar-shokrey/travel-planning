import { CircleAlert, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A message about the whole form or page. One field has its own error. */
export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'danger';
  children: ReactNode;
}) {
  const Icon = tone === 'danger' ? CircleAlert : Info;

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex gap-2 rounded-field px-3 py-3',
        tone === 'danger' ? 'bg-danger-bg text-danger' : 'bg-info-bg text-info',
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}
