import { Skeleton } from '@/components/ui/skeleton';

export default function AuthorLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-5 w-48" />
      </div>
      <Skeleton className="h-7 w-32" />
      {['first', 'second'].map((post) => (
        <Skeleton key={post} className="h-36 rounded-card" />
      ))}
      <Skeleton className="h-7 w-48" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-28 rounded-card" />
      </div>
    </div>
  );
}
