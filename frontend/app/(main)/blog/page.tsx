import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { Tag } from '@/components/ui/tag';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { authorHref } from '@/lib/author-link';
import { formatDate } from '@/lib/format-date';

export const metadata: Metadata = { title: 'Travel blog' };

type Post = Schemas['PostSummaryResponseDto'];

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function plural(count: number, single: string, many: string): string {
  return `${count} ${count === 1 ? single : many}`;
}

function blogHref(q: string, tag: string, page?: number): string {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (tag) params.set('tag', tag);
  if (page && page > 1) params.set('page', String(page));
  const search = params.toString();
  return search ? `/blog?${search}` : '/blog';
}

/** BLG-02 (browse), BLG-08 (tags) and BLG-09 (search). Public. */
export default async function BlogPage({ searchParams }: PageProps<'/blog'>) {
  const query = await searchParams;
  const q = one(query.q);
  const tag = one(query.tag);
  const pageNumber = Number(one(query.page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  // A tag on its own has its own route; with a keyword, the list filters both.
  const { data } =
    tag && !q
      ? await api.get<Paginated<Post>>(
          `/tags/${encodeURIComponent(tag)}/posts`,
          { params: { page } },
        )
      : await api.get<Paginated<Post>>('/posts', {
          params: { q: q || undefined, tag: tag || undefined, page },
        });

  const filtered = Boolean(q || tag);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-gutter py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-page-title">
            {tag ? `Posts tagged “${tag}”` : 'Travel blog'}
          </h1>
          {/* The API orders a search by likes and comments (BLG-09), and
              everything else by date. */}
          <p className="text-text-2">
            {q
              ? 'Stories and tips from other travellers, most liked and discussed first.'
              : 'Stories and tips from other travellers, newest first.'}
          </p>
        </div>
        {/* A guest is sent to the login page and back (proxy.ts). */}
        <LinkButton href="/blog/new">Write a post</LinkButton>
      </div>

      <Form
        action="/blog"
        role="search"
        className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end"
      >
        {tag && <input type="hidden" name="tag" value={tag} />}
        <Field
          label="Search posts"
          hint="A word in the title, a tag or an author's name."
        >
          {(control) => (
            <Input {...control} name="q" type="search" defaultValue={q} />
          )}
        </Field>
        <Button type="submit">Search</Button>
      </Form>

      {data.items.length === 0 ? (
        <EmptyState
          title={filtered ? 'No results' : 'No posts yet'}
          description={
            filtered
              ? 'Try another word, or browse every post.'
              : 'Posts appear here once travellers publish them.'
          }
          action={
            filtered ? (
              <LinkButton href="/blog" variant="secondary">
                Show every post
              </LinkButton>
            ) : undefined
          }
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {data.items.map((post) => (
            <li key={post.id}>
              <Card className="flex flex-col gap-3">
                <h2 className="text-card-title">
                  <Link
                    href={`/blog/${post.id}`}
                    className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {post.title}
                  </Link>
                </h2>
                <p className="text-small text-text-2">
                  {authorHref(post.author) ? (
                    <Link
                      href={authorHref(post.author)!}
                      className="rounded-sm underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {post.author.name}
                    </Link>
                  ) : (
                    post.author.name
                  )}{' '}
                  ·{' '}
                  <time dateTime={post.publishedAt}>
                    {formatDate(post.publishedAt)}
                  </time>{' '}
                  · {plural(post.likeCount, 'like', 'likes')} ·{' '}
                  {plural(post.commentCount, 'comment', 'comments')}
                </p>
                <p className="break-words text-text-2">{post.excerpt}</p>
                {post.tags.length > 0 && (
                  <ul className="flex flex-wrap gap-2" aria-label="Tags">
                    {post.tags.map((name) => (
                      <li key={name}>
                        <Tag href={blogHref('', name)}>{name}</Tag>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        hrefFor={(target) => blogHref(q, tag, target)}
      />
    </div>
  );
}
