'use client';

import { CircleCheck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import {
  newModeratorHref,
  PROVIDER_TYPE_LABELS,
  type ProviderType,
} from '@/lib/admin-providers';

/**
 * What follows a new airline or hotel: a moderator for it (ACC-13), the list,
 * or another one. The heading takes the focus, so it is read at once.
 */
export function CreatedProvider({
  type,
  id,
  name,
  onAnother,
}: {
  type: ProviderType;
  id: string;
  name: string;
  onAnother: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const kind = PROVIDER_TYPE_LABELS[type].toLowerCase();

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <CircleCheck
          className="mt-1 size-5 shrink-0 text-success"
          aria-hidden
        />
        <div className="flex flex-col gap-1">
          <h2 ref={heading} tabIndex={-1} className="text-section outline-none">
            {name} is created
          </h2>
          <p className="text-text-2">
            {type === 'airline'
              ? 'It is active. Its moderator adds the flights, the cancellation policy and the bag rules.'
              : 'It is active. Its moderator adds the photos, the rooms and the policies.'}{' '}
            Nobody manages it until you create its moderator.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <LinkButton href={newModeratorHref(type, id)}>
          Create a moderator for it
        </LinkButton>
        <LinkButton href="/admin/providers" variant="secondary">
          Back to providers
        </LinkButton>
        <Button variant="ghost" onClick={onAnother}>
          Create another {kind}
        </Button>
      </div>
    </Card>
  );
}
