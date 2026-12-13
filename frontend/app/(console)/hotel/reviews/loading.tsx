import { Skeleton } from '@/components/ui/skeleton';

export default function HotelReviewsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-5 w-56" />
      <div className="flex max-w-3xl flex-col gap-4">
        {['first', 'second', 'third'].map((review) => (
          <Skeleton key={review} className="h-44 rounded-card" />
        ))}
      </div>
    </div>
  );
}
