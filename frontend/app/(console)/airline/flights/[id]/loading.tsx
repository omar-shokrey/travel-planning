import { Skeleton } from '@/components/ui/skeleton';

export default function AirlineFlightLoading() {
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-40" />
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton shape="card" className="h-72" />
      <Skeleton shape="card" className="h-56" />
    </div>
  );
}
