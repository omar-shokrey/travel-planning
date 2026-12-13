import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function HotelLoading() {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-72 max-w-full" />
      {['profile', 'photos', 'policies'].map((section) => (
        <Card key={section} className="flex flex-col gap-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-24" />
          <Skeleton className="h-11 w-36" />
        </Card>
      ))}
    </div>
  );
}
