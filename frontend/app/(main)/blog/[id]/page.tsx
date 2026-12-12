import Link from 'next/link';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { Tag } from '@/components/ui/tag';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { getUser } from '@/lib/auth/server';
import { authorHref } from '@/lib/author-link';
import { formatDate } from '@/lib/format-date';
import { CommentForm, CommentItem } from './_components/comments';
import { LikeButton } from './_components/like-button';
import { ReportButton } from './_components/report-button';

export const metadata: Metadata = { title: 'Blog post' };

type Post = Schemas['PostPageResponseDto'];

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** BLG-02, BLG-05 to BLG-07 and GEN-09 (report). Public. */
export default async function BlogPostPage({
  params,
  searchParams,
}: PageProps<'/blog/[id]'>) {
  const { id } = await params;
  const pageNumber = Number(one((await searchParams).commentsPage));
  const commentsPage =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const [api, user] = await Promise.all([apiServer(), getUser()]);
  let post: Post;
  try {
    ({ data: post } = await api.get<Post>(`/posts/${encodeURIComponent(id)}`, {
      params: { commentsPage },
    }));
  } catch (error) {
    const status = toApiError(error).status;
    // A malformed id (400) or a missing, draft or hidden post (404).
    if (status === 404 || status === 400) notFound();
    throw error;
  }

  const path = `/blog/${post.id}`;
  const { comments } = post;

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-gutter py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-page-title break-words">{post.title}</h1>
        <p className="text-text-2">
          By{' '}
          {authorHref(post.author) ? (
            <Link
              href={authorHref(post.author)!}
              className="rounded-sm font-semibold text-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {post.author.name}
            </Link>
          ) : (
            <span className="font-semibold text-text">{post.author.name}</span>
          )}{' '}
          ·{' '}
          <time dateTime={post.publishedAt}>
            {formatDate(post.publishedAt)}
          </time>
        </p>
        {post.tags.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Tags">
            {post.tags.map((name) => (
              <li key={name}>
                <Tag href={`/blog?tag=${encodeURIComponent(name)}`}>{name}</Tag>
              </li>
            ))}
          </ul>
        )}
      </header>

      {post.images.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {post.images.map((filename, index) => (
            <li
              key={filename}
              className="relative aspect-[4/3] overflow-hidden rounded-card bg-photo-3"
            >
              <Image
                src={imageUrl(`/api/uploads/${filename}`)}
                alt={`Photo ${index + 1} of the post`}
                fill
                sizes="(width < 46.5rem) 100vw, 24rem"
                className="object-cover"
              />
            </li>
          ))}
        </ul>
      )}

      <div className="break-words whitespace-pre-line">{post.body}</div>

      <div className="flex flex-wrap items-center gap-3">
        <LikeButton
          postId={post.id}
          initialCount={post.likeCount}
          initialLiked={post.likedByMe}
          path={path}
          signedIn={user !== null}
        />
        {user?.id === post.author.id ? (
          <LinkButton href={`${path}/edit`} variant="secondary">
            Edit post
          </LinkButton>
        ) : (
          <ReportButton
            targetType="post"
            targetId={post.id}
            label="Report post"
            path={path}
            signedIn={user !== null}
          />
        )}
      </div>

      <section aria-labelledby="comments" className="flex flex-col gap-4">
        <h2 id="comments" className="text-section">
          Comments ({post.commentCount})
        </h2>
        {comments.items.length === 0 ? (
          <p className="text-text-2">No comments yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {comments.items.map((comment) => (
              <li key={comment.id}>
                <Card>
                  <CommentItem
                    comment={comment}
                    mine={user?.id === comment.author.id}
                    path={path}
                    signedIn={user !== null}
                  />
                </Card>
              </li>
            ))}
          </ul>
        )}
        <Pagination
          page={comments.meta.page}
          totalPages={comments.meta.totalPages}
          hrefFor={(target) =>
            target === 1
              ? `${path}#comments`
              : `${path}?commentsPage=${target}#comments`
          }
        />
        <CommentForm postId={post.id} path={path} signedIn={user !== null} />
      </section>
    </article>
  );
}
