import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';
import { pageBeforeEmpty } from '@/lib/page-before-empty';
import { DeletePost } from './_components/delete-post';
import { PublishDraft } from './_components/publish-draft';

export const metadata: Metadata = { title: 'My posts' };

type MyPost = Schemas['MyPostResponseDto'];

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** BLG-03 (my posts, drafts included) and BLG-04 (edit or delete them). */
export default async function MyPostsPage({
  searchParams,
}: PageProps<'/blog/mine'>) {
  await requireRole('user', '/blog/mine');
  const pageNumber = Number(one((await searchParams).page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  const { data } = await api.get<Paginated<MyPost>>('/posts/mine', {
    params: { page },
  });

  const hrefFor = (target: number) =>
    target === 1 ? '/blog/mine' : `/blog/mine?page=${target}`;

  // Deleting the last post of a later page empties it: show the page before.
  if (data.items.length === 0 && page) {
    const target = pageBeforeEmpty(page, data.meta.totalPages);
    if (target) redirect(hrefFor(target));
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-gutter py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-page-title">My posts</h1>
        <LinkButton href="/blog/new">Write a post</LinkButton>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          title="No posts yet"
          description="Share a trip: write a story, add tags and photos, then publish it or keep it as a draft."
          action={
            <LinkButton href="/blog/new" variant="secondary">
              Write your first post
            </LinkButton>
          }
        />
      ) : (
        <TableShell label="My posts">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Status</th>
              <th scope="col">Date</th>
              <th scope="col">Likes</th>
              <th scope="col">Comments</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((post) => {
              const published = post.status === 'published';
              // Only a published post that is not hidden has a public page.
              const readable = published && post.moderation === 'visible';
              return (
                <tr key={post.id} className="align-top">
                  <td className="min-w-48 font-semibold break-words">
                    {readable ? (
                      <Link
                        href={`/blog/${post.id}`}
                        className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {post.title}
                      </Link>
                    ) : (
                      post.title
                    )}
                  </td>
                  <td>
                    <div className="flex flex-col items-start gap-1">
                      <Badge tone={published ? 'success' : 'neutral'}>
                        {published ? 'Published' : 'Draft'}
                      </Badge>
                      {post.moderation === 'hidden' && (
                        <StatusBadge status="hidden" />
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    {published && post.publishedAt ? (
                      <time dateTime={post.publishedAt}>
                        {formatDate(post.publishedAt)}
                      </time>
                    ) : (
                      <>
                        Written{' '}
                        <time dateTime={post.createdAt}>
                          {formatDate(post.createdAt)}
                        </time>
                      </>
                    )}
                  </td>
                  <td className="tabular-nums">{post.likeCount}</td>
                  <td className="tabular-nums">{post.commentCount}</td>
                  <td>
                    <div className="flex flex-col items-start gap-1">
                      {readable ? (
                        <LinkButton
                          href={`/blog/${post.id}/edit`}
                          variant="ghost"
                          size="sm"
                        >
                          Edit<span className="sr-only"> {post.title}</span>
                        </LinkButton>
                      ) : (
                        !published && (
                          <PublishDraft id={post.id} title={post.title} />
                        )
                      )}
                      <DeletePost id={post.id} title={post.title} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableShell>
      )}

      <Pagination
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        hrefFor={hrefFor}
      />
    </div>
  );
}
