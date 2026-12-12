import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/server';
import { PostEditor } from '../_components/post-editor';

export const metadata: Metadata = { title: 'Write a post' };

/**
 * BLG-01: a new post, saved as a draft or published. Only a registered user can
 * post: staff are stopped here, not after they wrote the whole story.
 */
export default async function NewPostPage() {
  await requireRole('user', '/blog/new');

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
      <h1 className="text-page-title">Write a post</h1>
      <PostEditor initial={null} />
    </div>
  );
}
