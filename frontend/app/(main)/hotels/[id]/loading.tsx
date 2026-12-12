import { Skeleton } from '@/components/ui/skeleton';

export default function HotelDetailsLoading() {
  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="aspect-[16/9] rounded-card md:aspect-[21/9]" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-24" />
          <Skeleton className="h-40 rounded-card" />
        </div>
        <Skeleton className="h-72 rounded-card" />
      </div>
    </div>
  );
}
