import { Skeleton } from '@/components/ui/skeleton';

export default function NewPostLoading() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-11" />
      <Skeleton className="h-72" />
      <Skeleton className="h-11" />
      <Skeleton className="h-11 w-48 self-end" />
    </div>
  );
}
