import { Skeleton } from '@/components/ui/skeleton';

export default function AdminBookingsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-56 max-w-full" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {['type', 'status', 'from', 'to'].map((field) => (
          <Skeleton key={field} className="h-16" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-card" />
    </div>
  );
}
