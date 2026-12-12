import { Skeleton } from '@/components/ui/skeleton';

export default function NewHotelLoading() {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-9 w-56 max-w-full" />
      {['name', 'address', 'city', 'description', 'amenities'].map((field) => (
        <Skeleton key={field} className="h-16" />
      ))}
    </div>
  );
}
