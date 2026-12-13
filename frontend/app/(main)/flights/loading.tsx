import { Skeleton } from '@/components/ui/skeleton';

export default function FlightsLoading() {
  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-80 max-w-full" />
      <Skeleton className="h-16 rounded-card lg:rounded-pill" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        {['cabin', 'min', 'max', 'sort', 'order', 'apply'].map((field) => (
          <Skeleton key={field} className="h-11" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {['first', 'second', 'third', 'fourth'].map((card) => (
          <Skeleton key={card} className="h-56 rounded-card" />
        ))}
      </div>
    </div>
  );
}
