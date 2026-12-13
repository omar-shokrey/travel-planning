'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Chip } from '@/components/ui/chip';
import { ErrorState } from '@/components/ui/error-state';
import { FavouriteButton } from '@/components/ui/favourite-button';
import { ListingCard } from '@/components/ui/listing-card';
import { Price } from '@/components/ui/price';

const FILTERS = ['Free cancellation', 'Breakfast included', 'Pool'];

const HOTELS = [
  { title: 'Nile View Hotel', city: 'Cairo, Egypt', amount: 12500 },
  {
    title: 'Marina Suites',
    city: 'Dubai, United Arab Emirates',
    amount: 21000,
  },
  { title: 'Hotel Lumière', city: 'Paris, France', amount: 18950 },
  {
    title: 'The Very Long Name Garden Hotel and Conference Centre',
    city: 'London, United Kingdom',
    amount: 30500,
  },
];

export function ChipsDemo() {
  const [active, setActive] = useState<string[]>([FILTERS[0]]);

  return (
    <div className="flex flex-wrap gap-x-2 gap-y-4">
      {FILTERS.map((name) => (
        <Chip
          key={name}
          pressed={active.includes(name)}
          onClick={() =>
            setActive((now) =>
              now.includes(name)
                ? now.filter((other) => other !== name)
                : [...now, name],
            )
          }
        >
          {name}
        </Chip>
      ))}
      <Chip pressed={false} disabled>
        Unavailable
      </Chip>
    </div>
  );
}

export function ListingsDemo() {
  const [saved, setSaved] = useState<string[]>([HOTELS[1].title]);

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {HOTELS.map(({ title, city, amount }, index) => (
        <ListingCard
          key={title}
          href="/"
          title={title}
          photoUrl={null}
          meta={city}
          price={<Price amount={amount} currency="USD" per="per night" />}
          badge={index === 0 && <Badge tone="champagne">Top rated</Badge>}
          action={
            <FavouriteButton
              itemName={title}
              saved={saved.includes(title)}
              onClick={() =>
                setSaved((now) =>
                  now.includes(title)
                    ? now.filter((other) => other !== title)
                    : [...now, title],
                )
              }
            />
          }
        />
      ))}
    </div>
  );
}

export function ErrorDemo() {
  const [tries, setTries] = useState(0);

  return (
    <ErrorState
      description={
        tries === 0 ? undefined : `Still not working. Attempts: ${tries}.`
      }
      onRetry={() => setTries((now) => now + 1)}
    />
  );
}
