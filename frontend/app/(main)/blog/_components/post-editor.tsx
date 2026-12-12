'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Status = Schemas['CreatePostDto']['status'];

/** What the editor needs of a post: the parts the API lets the author change. */
export interface EditablePost {
  id: string;
  title: string;
  body: string;
  tags: string[];
  images: string[];
  status: NonNullable<Status>;
}

/** The API's limits (BLG-01, BLG-08, GEN-08). */
const MAX_TAGS = 5;
const MAX_IMAGES = 5;

/** Five photos of 5 MB take longer than the usual limit of a call. */
const UPLOAD_TIMEOUT_MS = 120_000;

/**
 * BLG-01 (write), BLG-04 (edit), BLG-08 (tags) and BLG-10 (images). A new
 * post is created on its first save and stays in this editor afterwards,
 * because the API cannot read a draft back yet.
 *
 * TODO(backend): #<issue> (BLG-04) GET /api/posts/:id returns only published
 * posts and GET /api/posts/mine has no body, so a draft cannot be opened here
 * again. When a route returns the author's own post in any status with its
 * body, load drafts with it and drop the warning before "Move to drafts".
 */
export function PostEditor({ initial }: { initial: EditablePost | null }) {
  const router = useRouter();
  const toast = useToast();
  const [post, setPost] = useState<EditablePost | null>(initial);
  // The button that sent the form: FormData does not carry it.
  const nextStatus = useRef<NonNullable<Status>>('draft');
  // The same, for the spinner of the button that was pressed.
  const [clicked, setClicked] = useState<NonNullable<Status>>('draft');
  const form = useRef<HTMLFormElement>(null);
  // "Move to drafts" asks first: the draft could not be opened again (BLG-04).
  const [confirmingDraft, setConfirmingDraft] = useState(false);

  function choose(status: NonNullable<Status>) {
    nextStatus.current = status;
    setClicked(status);
  }

  const save = useApiForm(async (data) => {
    const body: Schemas['CreatePostDto'] = {
      title: textOf(data, 'title'),
      body: textOf(data, 'body'),
      status: nextStatus.current,
      tags: textOf(data, 'tags')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    };
    const { data: saved } = post
      ? await api.patch<Schemas['PostResponseDto']>(
          `/posts/${encodeURIComponent(post.id)}`,
          body,
        )
      : await api.post<Schemas['PostResponseDto']>('/posts', body);
    setPost(toEditable(saved));
    if (saved.status === 'published') {
      toast(post?.status === 'published' ? 'Post saved' : 'Post published');
      router.push(`/blog/${saved.id}`);
    } else {
      toast('Draft saved');
    }
  });

  // An error on one tag comes as "tags.2".
  const tagsError =
    save.fieldErrors.tags ??
    Object.entries(save.fieldErrors).find(([field]) =>
      field.startsWith('tags.'),
    )?.[1];

  const published = post?.status === 'published';

  return (
    <div className="flex flex-col gap-8">
      <form ref={form} onSubmit={save.onSubmit} className="flex flex-col gap-4">
        {save.error && <Notice tone="danger">{save.error}</Notice>}
        <Field label="Title" error={save.fieldErrors.title}>
          {(control) => (
            <Input
              {...control}
              name="title"
              maxLength={200}
              defaultValue={post?.title}
            />
          )}
        </Field>
        <Field label="Story" error={save.fieldErrors.body}>
          {(control) => (
            <Textarea
              {...control}
              name="body"
              rows={14}
              maxLength={20000}
              defaultValue={post?.body}
            />
          )}
        </Field>
        <Field
          label="Tags"
          optional
          hint={`Up to ${MAX_TAGS}, separated by commas, such as cairo, food. At most 30 characters each.`}
          error={tagsError}
        >
          {(control) => (
            <Input
              {...control}
              name="tags"
              defaultValue={post?.tags.join(', ')}
            />
          )}
        </Field>
        <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          {published ? (
            <>
              <Button
                variant="secondary"
                loading={save.pending && clicked === 'draft'}
                disabled={save.pending}
                onClick={() => setConfirmingDraft(true)}
              >
                Move to drafts
              </Button>
              <Button
                type="submit"
                loading={save.pending && clicked === 'published'}
                disabled={save.pending}
                onClick={() => choose('published')}
              >
                Save changes
              </Button>
            </>
          ) : (
            <>
              <Button
                type="submit"
                variant="secondary"
                loading={save.pending && clicked === 'draft'}
                disabled={save.pending}
                onClick={() => choose('draft')}
              >
                Save draft
              </Button>
              <Button
                type="submit"
                loading={save.pending && clicked === 'published'}
                disabled={save.pending}
                onClick={() => choose('published')}
              >
                Publish
              </Button>
            </>
          )}
        </div>
      </form>

      <section aria-labelledby="images" className="flex flex-col gap-4">
        <h2 id="images" className="text-section">
          Photos
        </h2>
        {post ? (
          <PostImages
            post={post}
            onChange={(saved) => setPost(toEditable(saved))}
          />
        ) : (
          <p className="text-text-2">
            Save the post first, as a draft or published, then add up to{' '}
            {MAX_IMAGES} photos.
          </p>
        )}
      </section>

      <ConfirmDialog
        open={confirmingDraft}
        onClose={() => setConfirmingDraft(false)}
        onConfirm={() => {
          setConfirmingDraft(false);
          choose('draft');
          form.current?.requestSubmit();
        }}
        title="Move this post to drafts?"
        description="A draft cannot be opened again for editing yet. To edit it later, publish it again from My posts."
        confirmLabel="Move to drafts"
        cancelLabel="Keep it published"
        destructive={false}
      />

      {post && !published && (
        <Notice>
          Stay on this page until you publish: a draft cannot be opened again
          for editing yet. You can still publish it from My posts.{' '}
          <LinkButton href="/blog/mine" variant="ghost" size="sm">
            Go to My posts
          </LinkButton>
        </Notice>
      )}
    </div>
  );
}

function toEditable(post: Schemas['PostResponseDto']): EditablePost {
  return {
    id: post.id,
    title: post.title,
    body: post.body,
    tags: post.tags,
    images: post.images,
    status: post.status === 'published' ? 'published' : 'draft',
  };
}

/** BLG-10: JPG or PNG, 5 MB each, five at most (GEN-08). */
function PostImages({
  post,
  onChange,
}: {
  post: EditablePost;
  onChange: (saved: Schemas['PostResponseDto']) => void;
}) {
  const toast = useToast();
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [removeError, setRemoveError] = useState<string>();
  // A new key empties the file input after an upload.
  const [round, setRound] = useState(0);
  const path = `/posts/${encodeURIComponent(post.id)}/images`;
  const free = MAX_IMAGES - post.images.length;

  const upload = useApiForm(async (data) => {
    const { data: saved } = await api.post<Schemas['PostResponseDto']>(
      path,
      data,
      { timeout: UPLOAD_TIMEOUT_MS },
    );
    onChange(saved);
    setRound((now) => now + 1);
    toast('Photos added');
  });

  async function remove() {
    if (!removing) return;
    setPending(true);
    setRemoveError(undefined);
    try {
      const { data: saved } = await api.delete<Schemas['PostResponseDto']>(
        `${path}/${encodeURIComponent(removing)}`,
      );
      onChange(saved);
      setRemoving(null);
      toast('Photo removed');
    } catch (error) {
      setRemoveError(toApiError(error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {post.images.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {post.images.map((filename, index) => (
            <li key={filename} className="flex flex-col gap-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-field bg-photo-3">
                <Image
                  src={imageUrl(`/api/uploads/${filename}`)}
                  alt={`Photo ${index + 1} of the post`}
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
                  setRemoving(filename);
                }}
              >
                Remove photo {index + 1}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {free > 0 ? (
        <form
          key={round}
          onSubmit={upload.onSubmit}
          className="flex flex-col gap-3"
        >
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
          This post has {MAX_IMAGES} photos, the most it can have. Remove one to
          add another.
        </p>
      )}

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => void remove()}
        title="Remove this photo?"
        description="It is deleted from the post. To show it again, upload it again."
        confirmLabel="Remove photo"
        cancelLabel="Keep photo"
        pending={pending}
        error={removeError}
      />
    </div>
  );
}
