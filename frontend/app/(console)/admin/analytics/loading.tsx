import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

/** The same places as the tiles of the totals. */
const TILES = [
  { name: 'bookings', span: 'md:col-span-3' },
  { name: 'cancelled', span: 'md:col-span-3' },
  { name: 'gross', span: 'md:col-span-2' },
  { name: 'refunded', span: 'md:col-span-2' },
  { name: 'net', span: 'col-span-2' },
];

export default function AdminAnalyticsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="h-9 w-64 max-w-full" />
      <div className="flex flex-wrap gap-4">
        {['from', 'to', 'presets'].map((field) => (
          <Skeleton key={field} className="h-16 w-full md:w-44" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-6 xl:grid-cols-5">
        {TILES.map(({ name, span }) => (
          <Skeleton
            key={name}
            shape="card"
            className={cn('h-20 xl:col-span-1', span)}
          />
        ))}
      </div>
      <Skeleton shape="card" className="h-96" />
    </div>
  );
}
