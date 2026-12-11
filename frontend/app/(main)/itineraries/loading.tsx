import { Skeleton } from '@/components/ui/skeleton';

export default function ItinerariesLoading() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-11" />
      <div className="grid gap-4 md:grid-cols-2">
        {['first', 'second', 'third', 'fourth'].map((itinerary) => (
          <Skeleton key={itinerary} className="h-32 rounded-card" />
        ))}
      </div>
    </div>
  );
}
