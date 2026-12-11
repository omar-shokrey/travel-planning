import { Skeleton } from '@/components/ui/skeleton';

export default function BlogLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-11" />
      {['first', 'second', 'third'].map((post) => (
        <Skeleton key={post} className="h-40 rounded-card" />
      ))}
    </div>
  );
}
