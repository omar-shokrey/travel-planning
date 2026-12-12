import { Skeleton } from '@/components/ui/skeleton';

export default function PublicItineraryLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-11 w-56" />
      </div>
      {['first', 'second', 'third'].map((day) => (
        <Skeleton key={day} className="h-40 rounded-card" />
      ))}
    </div>
  );
}
