import Image, { type StaticImageData } from 'next/image';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  title: string;
  /** One line: why it is empty or what to do next. */
  description: string;
  /** One action, usually a `LinkButton`. */
  action?: ReactNode;
  /** A small photo above the title, imported from `public/`. */
  image?: StaticImageData;
  className?: string;
}

/** Shown when a list or a search has no results (GEN-04). */
export function EmptyState({
  title,
  description,
  action,
  image,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 px-4 py-12 text-center',
        className,
      )}
    >
      {image && (
        <Image
          src={image}
          // Decoration: the title below it says what happened.
          alt=""
          placeholder="blur"
          sizes="20rem"
          className="mb-4 aspect-[4/3] w-full max-w-xs rounded-card object-cover"
        />
      )}
      <p className="text-section">{title}</p>
      <p className="max-w-prose text-text-2">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
