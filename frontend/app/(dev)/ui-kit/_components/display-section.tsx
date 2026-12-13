import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import { Tag } from '@/components/ui/tag';
import { ChipsDemo, ErrorDemo, ListingsDemo } from './display-demos';

const BOOKINGS = [
  { reference: 'TRV-1042', trip: 'Cairo to Istanbul', amount: 52500 },
  { reference: 'TRV-1043', trip: 'Dubai to London', amount: 118000 },
];

export function DisplaySection() {
  return (
    <section aria-labelledby="display" className="flex flex-col gap-8">
      <h2 id="display" className="text-section">
        Display
      </h2>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Chip, badge and tag</h3>
        <ChipsDemo />
        <div className="flex flex-wrap gap-2">
          <Badge>New</Badge>
          <Badge tone="champagne">Top rated</Badge>
          <Badge tone="success">Free cancellation</Badge>
          <Badge tone="warning">Test mode</Badge>
          <Badge tone="danger">Sold out</Badge>
          <Badge tone="info">Updated</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="confirmed" />
          <StatusBadge status="pending_payment" />
          <StatusBadge status="cancelled" />
          <StatusBadge status="refunded" />
          <StatusBadge status="completed" />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-7 py-3">
          <Tag href="/">#food</Tag>
          <Tag href="/">#citybreak</Tag>
          <Tag href="/">#budget</Tag>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Price</h3>
        <div className="flex flex-wrap gap-6">
          <Price amount={52500} currency="USD" />
          <Price amount={2142500} currency="EGP" />
          <Price amount={5000} currency="JPY" />
          <Price amount={12500} currency="USD" per="per night" />
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Listing card</h3>
        <ListingsDemo />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h3 className="text-card-title">Card</h3>
          <p className="mt-2 text-text-2">Groups related content.</p>
        </Card>
        <Card className="flex flex-col gap-3">
          <h3 className="text-card-title">Skeleton</h3>
          <Skeleton className="h-24" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </Card>
        <Card>
          <EmptyState
            title="No trips yet"
            description="Book a flight or a hotel and it will appear here."
            action={<LinkButton href="/">Search flights</LinkButton>}
          />
        </Card>
        <Card className="lg:col-span-3">
          <ErrorDemo />
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-card-title">Table and pagination</h3>
        <TableShell label="Bookings">
          <thead>
            <tr>
              <th scope="col">Reference</th>
              <th scope="col">Trip</th>
              <th scope="col">Payment method</th>
              <th scope="col" className="text-right">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {BOOKINGS.map(({ reference, trip, amount }) => (
              <tr key={reference}>
                <td className="whitespace-nowrap">{reference}</td>
                <td className="whitespace-nowrap">{trip}</td>
                <td className="whitespace-nowrap">Card ending 4242</td>
                <td className="text-right">
                  <Price amount={amount} currency="USD" />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
        <Pagination
          page={1}
          totalPages={3}
          hrefFor={(page) => `?page=${page}`}
        />
        <Pagination
          page={5}
          totalPages={10}
          hrefFor={(page) => `?page=${page}`}
        />
      </div>
    </section>
  );
}
