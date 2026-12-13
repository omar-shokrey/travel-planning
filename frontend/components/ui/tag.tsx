import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** A blog tag that opens the posts with the same tag (BLG-08). */
export function Tag({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={cn(
        'relative inline-flex items-center text-small text-champagne-text underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3.5 hover:underline',
        className,
      )}
    />
  );
}
