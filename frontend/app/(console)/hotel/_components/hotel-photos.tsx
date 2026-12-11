'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { useApiForm } from '@/lib/use-api-form';

type Photo = Schemas['HotelPhotoResponseDto'];

/** The API's limit (GEN-08). */
const MAX_PHOTOS = 5;

/** HTL-01: up to five JPG or PNG photos, 5 MB each (GEN-08). */
export function HotelPhotos({
  hotelId,
  photos,
}: {
  hotelId: string;
  photos: Photo[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [removing, setRemoving] = useState<Photo | null>(null);
  const [pending, setPending] = useState(false);
  const [removeError, setRemoveError] = useState<string>();
  const path = `/hotels/${encodeURIComponent(hotelId)}/photos`;
  const free = MAX_PHOTOS - photos.length;

  const upload = useApiForm(async (data) => {
    await api.post(path, data);
    toast('Photos added');
    router.refresh();
  });

  async function remove() {
    if (!removing) return;
    setPending(true);
    setRemoveError(undefined);
    try {
      await api.delete(`${path}/${encodeURIComponent(removing.filename)}`);
      setRemoving(null);
      toast('Photo removed');
      router.refresh();
    } catch (error) {
      setRemoveError(toApiError(error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {photos.length === 0 ? (
        <p className="text-text-2">
          No photos yet. Guests see a plain tint until you add one.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {photos.map((photo, index) => (
            <li key={photo.filename} className="flex flex-col gap-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-field bg-photo-3">
                <Image
                  src={imageUrl(photo.url)}
                  alt={`Photo ${index + 1} of the hotel`}
                  fill
                  sizes="(width < 46.5rem) 50vw, 15rem"
                  className="object-cover"
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRemoveError(undefined);
                  setRemoving(photo);
                }}
              >
                Remove photo {index + 1}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {free > 0 ? (
        <form onSubmit={upload.onSubmit} className="flex flex-col gap-3">
          {upload.error && <Notice tone="danger">{upload.error}</Notice>}
          <Field
            label="Add photos"
            hint={`JPG or PNG, 5 MB at most each. You can add ${free} more.`}
            error={upload.fieldErrors.images}
          >
            {(control) => (
              <Input
                {...control}
                name="images"
                type="file"
                accept="image/jpeg,image/png"
                multiple
                className="py-2"
              />
            )}
          </Field>
          <Button
            type="submit"
            variant="secondary"
            loading={upload.pending}
            className="self-start"
          >
            Upload photos
          </Button>
        </form>
      ) : (
        <p className="text-text-2">
          Your hotel has {MAX_PHOTOS} photos, the most it can have. Remove one
          to add another.
        </p>
      )}

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => void remove()}
        title="Remove this photo?"
        description="Guests will no longer see it. To show it again, upload it again."
        confirmLabel="Remove photo"
        cancelLabel="Keep photo"
        pending={pending}
        error={removeError}
      />
    </div>
  );
}
