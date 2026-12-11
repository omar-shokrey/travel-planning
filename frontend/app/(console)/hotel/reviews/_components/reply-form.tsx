'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';

/** The API's limit for a reply (HTL-26). */
const MAX_REPLY = 1000;

/** HTL-26: a review gets one reply, which cannot be changed afterwards. */
export function ReplyForm({ reviewId }: { reviewId: string }) {
  const router = useRouter();
  const toast = useToast();

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['CreateReviewReplyDto'] = {
      text: textOf(data, 'text'),
    };
    await api.post(`/reviews/${encodeURIComponent(reviewId)}/reply`, body);
    toast('Reply posted');
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field
        label="Reply"
        hint="Public, under the review. One reply per review, up to 1000 characters."
        error={fieldErrors.text}
      >
        {(control) => (
          <Textarea {...control} name="text" rows={3} maxLength={MAX_REPLY} />
        )}
      </Field>
      <Button
        type="submit"
        variant="secondary"
        loading={pending}
        className="self-start"
      >
        Post reply
      </Button>
    </form>
  );
}
