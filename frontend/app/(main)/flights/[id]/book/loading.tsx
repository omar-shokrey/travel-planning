import { Skeleton } from '@/components/ui/skeleton';

export default function FlightBookingLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-9 w-72 max-w-full" />
      <div className="grid gap-3 md:grid-cols-2">
        <Skeleton shape="card" className="h-36" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <Skeleton shape="card" className="h-80" />
        <Skeleton shape="card" className="h-48" />
      </div>
    </div>
  );
}
