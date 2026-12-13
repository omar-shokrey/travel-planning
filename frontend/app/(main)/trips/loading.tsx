import { Skeleton } from '@/components/ui/skeleton';

export default function TripsLoading() {
  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-32" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-9 w-28" />
      </div>
      {['flights', 'hotels'].map((section) => (
        <div key={section} className="flex flex-col gap-4">
          <Skeleton className="h-6 w-32" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-48 rounded-card" />
            <Skeleton className="h-48 rounded-card" />
          </div>
        </div>
      ))}
    </div>
  );
}
