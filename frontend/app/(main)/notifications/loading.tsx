import { Skeleton } from '@/components/ui/skeleton';

export default function NotificationsLoading() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-56 max-w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-16" />
        <Skeleton className="h-9 w-28" />
      </div>
      {['first', 'second', 'third'].map((item) => (
        <Skeleton key={item} className="h-28 rounded-card" />
      ))}
    </div>
  );
}
