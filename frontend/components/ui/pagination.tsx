import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { paginationRange } from '@/lib/pagination-range';

interface PaginationProps {
  /** `meta.page` and `meta.totalPages` of an API list (GEN-05). */
  page: number;
  totalPages: number;
  /** The address of a page. Keep the filters in it, so it can be shared. */
  hrefFor: (page: number) => string;
  className?: string;
}

const ITEM =
  'inline-flex size-11 items-center justify-center rounded-pill text-small';

/** Links to the pages of a list. Narrow screens show "Page 3 of 10" instead of the numbers. */
export function Pagination({
  page,
  totalPages,
  hrefFor,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pages"
      className={cn('flex items-center justify-center gap-1', className)}
    >
      <Step label="Previous page" href={page > 1 ? hrefFor(page - 1) : null}>
        <ChevronLeft className="size-5" aria-hidden />
      </Step>
      <p className="px-2 text-small md:hidden">
        Page {page} of {totalPages}
      </p>
      <ol className="hidden items-center gap-1 md:flex">
        {paginationRange(page, totalPages).map((item, index) => (
          <li key={item === 'gap' ? `gap-${index}` : item}>
            {item === 'gap' ? (
              <span className={cn(ITEM, 'text-text-2')} aria-hidden>
                …
              </span>
            ) : (
              <Link
                href={hrefFor(item)}
                aria-label={`Page ${item}`}
                aria-current={item === page ? 'page' : undefined}
                className={cn(
                  ITEM,
                  'transition-[background-color]',
                  item === page
                    ? 'bg-ink text-on-ink'
                    : 'hover:bg-surface-hover',
                )}
              >
                {item}
              </Link>
            )}
          </li>
        ))}
      </ol>
      <Step
        label="Next page"
        href={page < totalPages ? hrefFor(page + 1) : null}
      >
        <ChevronRight className="size-5" aria-hidden />
      </Step>
    </nav>
  );
}

/** An arrow. On the first or last page it stays in place, but is not a link. */
function Step({
  label,
  href,
  children,
}: {
  label: string;
  href: string | null;
  children: ReactNode;
}) {
  return href ? (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        ITEM,
        'transition-[background-color] hover:bg-surface-hover',
      )}
    >
      {children}
    </Link>
  ) : (
    <span className={cn(ITEM, 'opacity-50')} aria-hidden>
      {children}
    </span>
  );
}
