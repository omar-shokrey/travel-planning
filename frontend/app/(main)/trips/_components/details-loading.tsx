import { Skeleton } from '@/components/ui/skeleton';

/** The shape of both details pages while they load. */
export function DetailsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-11 w-28" />
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <Skeleton shape="card" className="h-56" />
          <Skeleton shape="card" className="h-40" />
        </div>
        <Skeleton shape="card" className="h-56" />
      </div>
    </div>
  );
}
