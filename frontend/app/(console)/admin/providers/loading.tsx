import { Skeleton } from '@/components/ui/skeleton';

export default function AdminProvidersLoading() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-56 max-w-full" />
      <div className="grid gap-4 md:grid-cols-3">
        {['search', 'type', 'status'].map((field) => (
          <Skeleton key={field} className="h-16" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-card" />
    </div>
  );
}
