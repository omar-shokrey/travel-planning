import { Skeleton } from '@/components/ui/skeleton';

export default function BlogPostLoading() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-64 rounded-card" />
      <Skeleton className="h-11 w-40" />
      <Skeleton className="h-32 rounded-card" />
    </div>
  );
}
