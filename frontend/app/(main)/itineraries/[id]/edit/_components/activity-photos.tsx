'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { FormDialog } from './form-dialog';
import { useAction } from './use-action';

type Photo = Schemas['ActivityImageResponseDto'];

/** The API's limit (GEN-08). */
const MAX_PHOTOS = 5;

/** ITN-07: up to five photos of an activity, JPG or PNG, 5 MB each. */
export function ActivityPhotos({
  activityId,
  activityName,
  photos,
}: {
  activityId: string;
  activityName: string;
  photos: Photo[];
}) {
  const [removing, setRemoving] = useState<Photo | null>(null);
  const action = useAction();
  const path = `/activities/${encodeURIComponent(activityId)}/images`;
  const free = MAX_PHOTOS - photos.length;

  return (
    <div className="flex flex-col items-start gap-2">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {photos.map((photo, index) => (
            <li
              key={photo.filename}
              className="flex flex-col items-center gap-1"
            >
              <div className="relative size-24 overflow-hidden rounded-field bg-photo-3">
                <Image
                  src={imageUrl(photo.url)}
                  alt={`Photo ${index + 1} of ${activityName}`}
                  fill
                  sizes="6rem"
                  className="object-cover"
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Remove photo ${index + 1} of ${activityName}`}
                onClick={() => {
                  action.clearError();
                  setRemoving(photo);
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {free > 0 && (
        <FormDialog
          trigger="Add photos"
          triggerLabel={`Add photos of ${activityName}`}
          title={`Photos of ${activityName}`}
          submitLabel="Upload photos"
          done="Photos added"
          send={(data) => api.post(path, data)}
        >
          {(errors) => (
            <Field
              label="Photos"
              hint={`JPG or PNG, 5 MB at most each. You can add ${free} more.`}
              error={errors.images}
            >
              {(control) => (
                <Input
                  {...control}
                  name="images"
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  required
                  className="py-2"
                />
              )}
            </Field>
          )}
        </FormDialog>
      )}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          const removed = await action.run(
            () =>
              api.delete(`${path}/${encodeURIComponent(removing.filename)}`),
            'Photo removed',
          );
          if (removed) setRemoving(null);
        }}
        title="Remove this photo?"
        description="It is deleted from the activity."
        confirmLabel="Remove photo"
        cancelLabel="Keep photo"
        pending={action.pending}
        error={action.error}
      />
    </div>
  );
}
