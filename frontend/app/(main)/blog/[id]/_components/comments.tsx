'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ReportButton } from '@/components/report-button';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { loginPath } from '@/lib/auth/next-path';
import { authorHref } from '@/lib/author-link';
import { formatDate } from '@/lib/format-date';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Comment = Schemas['PostCommentResponseDto'];

/** The API's limit for a comment (BLG-05). */
const MAX_COMMENT = 500;

/** BLG-05: a new comment. A guest is sent to log in and back (ACC-10). */
export function CommentForm({
  postId,
  path,
  signedIn,
}: {
  postId: string;
  path: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  // A new key empties the box after a comment is posted.
  const [round, setRound] = useState(0);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['CreateCommentDto'] = { body: textOf(data, 'body') };
    await api.post(`/posts/${encodeURIComponent(postId)}/comments`, body);
    setRound((now) => now + 1);
    router.refresh();
  });

  if (!signedIn) {
    return (
      <LinkButton
        href={loginPath(`${path}#comments`)}
        variant="secondary"
        className="self-start"
      >
        Log in to comment
      </LinkButton>
    );
  }

  return (
    <form key={round} onSubmit={onSubmit} className="flex flex-col gap-3">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field
        label="Add a comment"
        hint={`Up to ${MAX_COMMENT} characters.`}
        error={fieldErrors.body}
      >
        {(control) => (
          <Textarea {...control} name="body" rows={3} maxLength={MAX_COMMENT} />
        )}
      </Field>
      <Button type="submit" loading={pending} className="self-start">
        Post comment
      </Button>
    </form>
  );
}

/** One comment; its author can edit or delete it (BLG-05). */
export function CommentItem({
  comment,
  mine,
  path,
  signedIn,
}: {
  comment: Comment;
  mine: boolean;
  path: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pending, setPending] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const url = `/comments/${encodeURIComponent(comment.id)}`;

  const edit = useApiForm(async (data) => {
    const body: Schemas['UpdateCommentDto'] = { body: textOf(data, 'body') };
    await api.patch(url, body);
    setEditing(false);
    toast('Comment saved');
    router.refresh();
  });

  async function remove() {
    setPending(true);
    setDeleteError(undefined);
    try {
      await api.delete(url);
      setDeleting(false);
      toast('Comment deleted');
      router.refresh();
    } catch (error) {
      setDeleteError(toApiError(error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-small text-text-2">
        {authorHref(comment.author) ? (
          <Link
            href={authorHref(comment.author)!}
            className="rounded-sm font-semibold text-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {comment.author.name}
          </Link>
        ) : (
          <span className="font-semibold text-text">{comment.author.name}</span>
        )}{' '}
        ·{' '}
        <time dateTime={comment.createdAt}>
          {formatDate(comment.createdAt)}
        </time>
        {comment.updatedAt !== comment.createdAt && ' · edited'}
      </p>

      {editing ? (
        <form onSubmit={edit.onSubmit} className="flex flex-col gap-3">
          {edit.error && <Notice tone="danger">{edit.error}</Notice>}
          <Field label="Your comment" error={edit.fieldErrors.body}>
            {(control) => (
              <Textarea
                {...control}
                name="body"
                rows={3}
                maxLength={MAX_COMMENT}
                defaultValue={comment.body}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" loading={edit.pending}>
              Save comment
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditing(false)}
              disabled={edit.pending}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <p className="break-words whitespace-pre-line">{comment.body}</p>
      )}

      {!editing && (
        <div className="flex flex-wrap gap-1">
          {mine ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditing(true)}
              >
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDeleteError(undefined);
                  setDeleting(true);
                }}
              >
                Delete
              </Button>
            </>
          ) : (
            <ReportButton
              targetType="comment"
              targetId={comment.id}
              label="Report comment"
              path={path}
              signedIn={signedIn}
            />
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={() => void remove()}
        title="Delete your comment?"
        description="This cannot be undone."
        confirmLabel="Delete comment"
        cancelLabel="Keep comment"
        pending={pending}
        error={deleteError}
      />
    </div>
  );
}
