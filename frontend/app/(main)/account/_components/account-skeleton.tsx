import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** The shape of the account page while the user is loading. */
export function AccountSkeleton() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-64 max-w-full" />
      {['profile', 'password', 'deactivate'].map((section) => (
        <Card key={section} className="flex flex-col gap-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11 w-40" />
        </Card>
      ))}
    </div>
  );
}
