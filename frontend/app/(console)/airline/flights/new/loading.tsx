import { Skeleton } from '@/components/ui/skeleton';

export default function NewFlightLoading() {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-40" />
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="h-16 md:w-80" />
      <div className="grid gap-4 md:grid-cols-2">
        {['from', 'to', 'departure', 'arrival'].map((field) => (
          <Skeleton key={field} className="h-20" />
        ))}
      </div>
    </div>
  );
}
