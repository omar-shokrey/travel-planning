import { Skeleton } from '@/components/ui/skeleton';

export default function FavouritesLoading() {
  return (
    <div className="flex flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-40" />
      <div className="flex flex-wrap gap-2">
        {['all', 'hotels', 'itineraries'].map((tab) => (
          <Skeleton key={tab} className="h-9 w-24" />
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {['first', 'second', 'third', 'fourth'].map((card) => (
          <div key={card} className="flex flex-col gap-3">
            <Skeleton className="aspect-[4/3] rounded-card" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-5 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
