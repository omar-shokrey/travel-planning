import { Skeleton } from '@/components/ui/skeleton';

export default function FlightLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-40" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start lg:gap-12">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-9 w-80 max-w-full" />
          <Skeleton className="h-11 w-60 max-w-full" />
          <Skeleton shape="card" className="h-48" />
          <div className="grid gap-3 md:grid-cols-2">
            {['first', 'second', 'third', 'fourth'].map((fare) => (
              <Skeleton key={fare} shape="card" className="h-40" />
            ))}
          </div>
        </div>
        <Skeleton shape="card" className="h-64" />
      </div>
    </div>
  );
}
