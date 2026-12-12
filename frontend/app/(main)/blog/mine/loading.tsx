import { Skeleton } from '@/components/ui/skeleton';

export default function MyPostsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="flex justify-between gap-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-11 w-36" />
      </div>
      <Skeleton className="h-80 rounded-card" />
    </div>
  );
}
