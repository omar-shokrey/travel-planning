import { Skeleton } from '@/components/ui/skeleton';

export default function FlightBookingsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-40" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-6 w-96 max-w-full" />
        <Skeleton className="h-6 w-48 max-w-full" />
      </div>
      <Skeleton className="h-6 w-24" />
      <Skeleton shape="card" className="h-48" />
      <Skeleton className="h-6 w-32" />
      <Skeleton shape="card" className="h-72" />
    </div>
  );
}
