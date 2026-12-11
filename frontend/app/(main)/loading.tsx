import { Skeleton } from '@/components/ui/skeleton';

/** Shown at once while a page loads (GEN-16). A page can have its own. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-64 max-w-full" />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {['first', 'second', 'third', 'fourth'].map((card) => (
          <div key={card} className="flex flex-col gap-3">
            <Skeleton className="aspect-[4/3] rounded-card" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
