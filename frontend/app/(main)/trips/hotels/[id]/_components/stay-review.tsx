'use client';

import { Star } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Radio, RadioGroup } from '@/components/ui/choice';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, FieldError } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { formatDate } from '@/lib/format-date';
import { RATING_LABELS, reviewErrors, reviewTextHint } from '@/lib/review-form';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Review = Schemas['ReviewResponseDto'];

/**
 * HTL-23: the one review of a completed stay. Without a review it is a form;
 * with one it is shown, and can be edited or deleted.
 */
export function StayReview({
  bookingId,
  review: saved,
}: {
  bookingId: string;
  review: Review | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const heading = useRef<HTMLHeadingElement>(null);
  const [review, setReview] = useState(saved);
  const [editing, setEditing] = useState(false);

  // The page was read again: what the API says now is what counts.
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) {
    setSeen(saved);
    setReview(saved);
    setEditing(false);
  }

  /** The buttons that had the focus are gone: go on from the heading. */
  function focusHeading() {
    requestAnimationFrame(() => heading.current?.focus());
  }

  function show(next: Review | null, message: string) {
    setReview(next);
    setEditing(false);
    toast(message);
    router.refresh();
    focusHeading();
  }

  /** Another tab was faster: say why, and show the review as it is now. */
  function changedElsewhere(message: string) {
    toast(message, 'error');
    router.refresh();
  }

  return (
    <section aria-labelledby="review" className="flex flex-col gap-4">
      <h2 id="review" ref={heading} tabIndex={-1} className="text-section">
        {!review
          ? 'Rate your stay'
          : editing
            ? 'Edit your review'
            : 'Your review'}
      </h2>
      <Card>
        {review && !editing ? (
          <SavedReview
            review={review}
            onEdit={() => {
              setEditing(true);
              focusHeading();
            }}
            onDeleted={() => show(null, 'Review deleted')}
            onGone={changedElsewhere}
          />
        ) : (
          <ReviewForm
            bookingId={bookingId}
            review={review}
            onSaved={(next) =>
              show(
                next,
                review ? 'Review changed' : 'Thank you for your review',
              )
            }
            onCancel={
              review
                ? () => {
                    setEditing(false);
                    focusHeading();
                  }
                : undefined
            }
            onConflict={changedElsewhere}
          />
        )}
      </Card>
    </section>
  );
}

function ReviewForm({
  bookingId,
  review,
  onSaved,
  onCancel,
  onConflict,
}: {
  bookingId: string;
  /** The review to edit, or `null` for a new one. */
  review: Review | null;
  onSaved: (review: Review) => void;
  onCancel?: () => void;
  onConflict: (message: string) => void;
}) {
  const ratings = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(review?.text ?? '');
  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const rating = textOf(data, 'rating');
    const errors = reviewErrors(rating, text);
    if (errors.rating)
      requestAnimationFrame(() =>
        ratings.current?.querySelector('input')?.focus(),
      );
    if (Object.keys(errors).length > 0)
      throw new ApiError(400, 'Validation failed', errors);

    // An edit also sends an empty text: that is how the old one is removed.
    const trimmed = text.trim();
    const body = {
      rating: Number(rating),
      ...((trimmed || review) && { text: trimmed }),
    };
    try {
      const { data: next } = review
        ? await api.patch<Review>(
            `/reviews/${encodeURIComponent(review.id)}`,
            body,
          )
        : await api.post<Review>(
            `/hotel-bookings/${encodeURIComponent(bookingId)}/review`,
            body,
          );
      onSaved(next);
    } catch (failure) {
      const { status, message } = toApiError(failure);
      if (status !== 409 && status !== 404) throw failure;
      onConflict(message);
    }
  });
  // The length is checked while typing, the rest when it is sent.
  const textError = reviewErrors('5', text).text ?? fieldErrors.text;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <div ref={ratings}>
        <RadioGroup legend="Your rating">
          <div className="flex flex-wrap gap-x-6">
            {RATING_LABELS.map(({ value, label }) => (
              <Radio
                key={value}
                name="rating"
                value={value}
                defaultChecked={review?.rating === value}
                label={label}
              />
            ))}
          </div>
        </RadioGroup>
        <div role="alert">
          {fieldErrors.rating && <FieldError>{fieldErrors.rating}</FieldError>}
        </div>
      </div>
      <Field
        label="Your review"
        optional
        hint={reviewTextHint(text)}
        error={textError}
      >
        {(control) => (
          <Textarea
            {...control}
            name="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={pending}>
          {review ? 'Save changes' : 'Send review'}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={pending}>
            Keep it as it was
          </Button>
        )}
      </div>
    </form>
  );
}

function SavedReview({
  review,
  onEdit,
  onDeleted,
  onGone,
}: {
  review: Review;
  onEdit: () => void;
  onDeleted: () => void;
  onGone: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function remove() {
    setPending(true);
    setError(undefined);
    try {
      await api.delete(`/reviews/${encodeURIComponent(review.id)}`);
      setOpen(false);
      onDeleted();
    } catch (failure) {
      const { status, message } = toApiError(failure);
      if (status === 404) {
        setOpen(false);
        onGone(message);
      } else setError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-1 font-semibold">
        <Star className="size-4 fill-champagne text-champagne" aria-hidden />
        <span aria-hidden>{review.rating}/5</span>
        <span className="sr-only">You rated it {review.rating} out of 5</span>
      </p>
      {review.text ? (
        <p className="break-words whitespace-pre-line">{review.text}</p>
      ) : (
        <p className="text-text-2">No written review.</p>
      )}
      {review.reply && (
        <div className="flex flex-col gap-1 border-l-2 border-border pl-4">
          <p className="text-small font-semibold">
            Reply from the hotel,{' '}
            <time dateTime={review.reply.repliedAt}>
              {formatDate(review.reply.repliedAt)}
            </time>
          </p>
          <p className="break-words whitespace-pre-line">{review.reply.text}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={onEdit}>
          Edit review
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setError(undefined);
            setOpen(true);
          }}
        >
          Delete review
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => void remove()}
        title="Delete your review?"
        description={`Your rating${review.text ? ' and text are' : ' is'} removed${review.reply ? ", with the hotel's reply" : ''}. This cannot be undone, but you can write a new review.`}
        confirmLabel="Delete review"
        cancelLabel="Keep review"
        pending={pending}
        error={error}
      />
    </div>
  );
}
