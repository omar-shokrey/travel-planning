import { Skeleton } from '@/components/ui/skeleton';

export default function HotelsLoading() {
  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton className="h-16 rounded-card lg:rounded-pill" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        {['min', 'max', 'rating', 'sort', 'order', 'apply'].map((field) => (
          <Skeleton key={field} className="h-11" />
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {['first', 'second', 'third'].map((card) => (
          <div key={card} className="flex flex-col gap-3">
            <Skeleton className="aspect-[4/3] rounded-card" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
