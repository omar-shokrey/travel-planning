import Link from 'next/link';

/** The product name with its mark, a route between two places. It opens the home page. */
export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 shrink-0 items-center gap-2 text-card-title whitespace-nowrap"
    >
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden>
        <rect width="28" height="28" rx="8" className="fill-ink" />
        <path
          d="M8 19C8 11 20 17 20 9"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-on-ink"
        />
        <circle cx="8" cy="20" r="2.5" className="fill-on-ink" />
        <circle cx="20" cy="8" r="2.5" className="fill-on-ink" />
      </svg>
      Travel Planning
    </Link>
  );
}
