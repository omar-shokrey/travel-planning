import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/server';
import { PostEditor } from '../_components/post-editor';

export const metadata: Metadata = { title: 'Write a post' };

/** BLG-01: a new post, saved as a draft or published. */
export default async function NewPostPage() {
  await requireUser('/blog/new');

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
      <h1 className="text-page-title">Write a post</h1>
      <PostEditor initial={null} />
    </div>
  );
}
