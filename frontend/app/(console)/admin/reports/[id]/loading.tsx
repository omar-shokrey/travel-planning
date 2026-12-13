import { Skeleton } from '@/components/ui/skeleton';

export default function AdminReportLoading() {
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-36" />
      <Skeleton className="h-9 w-72 max-w-full" />
      {['report', 'content', 'actions'].map((part) => (
        <Skeleton key={part} className="h-48 rounded-card" />
      ))}
    </div>
  );
}
