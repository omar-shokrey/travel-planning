import { Skeleton } from '@/components/ui/skeleton';

export default function EditItineraryLoading() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-5 w-48" />
      </div>
      <Skeleton className="h-72 rounded-card" />
      <Skeleton className="h-7 w-32" />
      {['first', 'second'].map((day) => (
        <Skeleton key={day} className="h-64 rounded-card" />
      ))}
      <Skeleton className="h-64 rounded-card" />
    </div>
  );
}
