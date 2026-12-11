import { Skeleton } from '@/components/ui/skeleton';

export default function MyItinerariesLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="flex justify-between gap-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-11 w-36" />
      </div>
      {['first', 'second', 'third'].map((itinerary) => (
        <Skeleton key={itinerary} className="h-36 rounded-card" />
      ))}
    </div>
  );
}
