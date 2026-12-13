import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { hasPublicPage } from '@/lib/public-post';
import { PostEditor } from '../../_components/post-editor';

export const metadata: Metadata = { title: 'Edit post' };

type Post = Schemas['PostResponseDto'];

/**
 * BLG-04: edit one of my posts, a draft or one an admin hid (GEN-10) included.
 */
export default async function EditPostPage({
  params,
}: PageProps<'/blog/[id]/edit'>) {
  const { id } = await params;
  const path = encodeURIComponent(id);
  await requireRole('user', `/blog/${path}/edit`);

  const api = await apiServer();
  let post: Post | null = null;
  let status = 200;
  try {
    ({ data: post } = await api.get<Post>(`/posts/mine/${path}`));
  } catch (error) {
    status = toApiError(error).status;
    // Someone else's post (403), a missing one (404) or a malformed id (400).
    if (![400, 403, 404].includes(status)) throw error;
  }

  if (!post) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
        <h1 className="text-page-title">Edit post</h1>
        <EmptyState
          title="This post cannot be opened for editing"
          description={
            status === 403
              ? 'Only its author can edit a post.'
              : 'It no longer exists, or the address is wrong.'
          }
          action={
            <LinkButton href="/blog/mine" variant="secondary">
              Go to My posts
            </LinkButton>
          }
        />
      </div>
    );
  }

  const hidden =
    post.status === 'published' && !(await hasPublicPage(api, post.id));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
      <h1 className="text-page-title">Edit post</h1>
      {hidden && (
        <Notice>
          An administrator hid this post. Only you and the administrators can
          see it. You can still edit it.
        </Notice>
      )}
      <PostEditor
        initial={{
          id: post.id,
          title: post.title,
          body: post.body,
          tags: post.tags,
          images: post.images,
          status: post.status,
        }}
      />
    </div>
  );
}
