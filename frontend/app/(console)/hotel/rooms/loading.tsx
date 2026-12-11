import { Skeleton } from '@/components/ui/skeleton';

export default function HotelRoomsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="flex justify-between gap-4">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-11 w-36" />
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto]">
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
        <Skeleton className="h-11 w-24" />
      </div>
      <Skeleton className="h-96 rounded-card" />
    </div>
  );
}
