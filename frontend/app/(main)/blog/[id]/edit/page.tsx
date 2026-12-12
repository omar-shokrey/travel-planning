import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { PostEditor } from '../../_components/post-editor';

export const metadata: Metadata = { title: 'Edit post' };

type Post = Schemas['PostPageResponseDto'];

/**
 * BLG-04: edit one of my posts. The API reads only published posts, so a
 * draft (or a post that is hidden or gone) gets an explanation instead.
 */
// TODO(backend): #<issue> (BLG-04) read the post with the route that returns
// the author's own post in any status, with its body, so a draft opens here.
export default async function EditPostPage({
  params,
}: PageProps<'/blog/[id]/edit'>) {
  const { id } = await params;
  const user = await requireRole('user', `/blog/${id}/edit`);

  const api = await apiServer();
  let post: Post | null = null;
  try {
    ({ data: post } = await api.get<Post>(`/posts/${encodeURIComponent(id)}`, {
      params: { commentsLimit: 1 },
    }));
  } catch (error) {
    const status = toApiError(error).status;
    if (status !== 404 && status !== 400) throw error;
  }

  if (!post || post.author.id !== user.id) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
        <h1 className="text-page-title">Edit post</h1>
        <EmptyState
          title="This post cannot be opened for editing"
          description={
            post
              ? 'Only its author can edit a post.'
              : 'It is a draft, it was hidden or it no longer exists. A draft cannot be opened again for editing yet; you can publish it from My posts, then edit it here.'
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

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
      <h1 className="text-page-title">Edit post</h1>
      <PostEditor
        initial={{
          id: post.id,
          title: post.title,
          body: post.body,
          tags: post.tags,
          images: post.images,
          status: 'published',
        }}
      />
    </div>
  );
}
