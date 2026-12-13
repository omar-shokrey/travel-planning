import { Skeleton } from '@/components/ui/skeleton';

export default function HotelReservationsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-56 max-w-full" />
      <div className="flex gap-2">
        {['all', 'confirmed', 'completed', 'cancelled'].map((filter) => (
          <Skeleton key={filter} className="h-9 w-24" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-card" />
    </div>
  );
}
