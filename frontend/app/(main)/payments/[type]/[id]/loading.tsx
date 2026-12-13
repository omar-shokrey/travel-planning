import { Skeleton } from '@/components/ui/skeleton';

export default function PaymentLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-gutter py-8">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-9 w-48 max-w-full" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <Skeleton shape="card" className="h-40" />
          <Skeleton shape="card" className="h-56" />
          <Skeleton className="h-11 w-2/3" />
        </div>
        <Skeleton shape="card" className="h-64" />
      </div>
    </div>
  );
}
