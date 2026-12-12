import { Skeleton } from '@/components/ui/skeleton';

export default function AirlineFlightsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="h-16 w-64 max-w-full" />
      <Skeleton className="h-96 rounded-card" />
    </div>
  );
}
