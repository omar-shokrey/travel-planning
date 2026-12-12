import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { Tag } from '@/components/ui/tag';
import { toApiError } from '@/lib/api/api-error';
import { countryName } from '@/lib/api/mocks/countries';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { formatDate } from '@/lib/format-date';

export const metadata: Metadata = { title: 'Author' };

type Author = Schemas['AuthorPageResponseDto'];

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pageOf(value: string | string[] | undefined): number | undefined {
  const page = Number(one(value));
  return Number.isInteger(page) && page > 1 ? page : undefined;
}

function plural(count: number, single: string, many: string): string {
  return `${count} ${count === 1 ? single : many}`;
}

/** BLG-12: an author's published posts and public itineraries. Public. */
export default async function AuthorPage({
  params,
  searchParams,
}: PageProps<'/authors/[id]'>) {
  const { id } = await params;
  const query = await searchParams;
  const postsPage = pageOf(query.postsPage);
  const itinerariesPage = pageOf(query.itinerariesPage);

  const api = await apiServer();
  let author: Author;
  try {
    ({ data: author } = await api.get<Author>(
      `/authors/${encodeURIComponent(id)}`,
      { params: { postsPage, itinerariesPage } },
    ));
  } catch (error) {
    const status = toApiError(error).status;
    // An unknown, deactivated or staff account (404), or a malformed id (400).
    if (status === 404 || status === 400) notFound();
    throw error;
  }

  const path = `/authors/${author.id}`;
  // Each list keeps the other's page.
  const hrefFor = (posts?: number, itineraries?: number) => {
    const search = new URLSearchParams();
    if (posts && posts > 1) search.set('postsPage', String(posts));
    if (itineraries && itineraries > 1)
      search.set('itinerariesPage', String(itineraries));
    const text = search.toString();
    return text ? `${path}?${text}` : path;
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-gutter py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-page-title break-words">{author.name}</h1>
        <p className="text-text-2">
          Member since{' '}
          <time dateTime={author.joinedAt}>{formatDate(author.joinedAt)}</time>
        </p>
      </header>

      <section aria-labelledby="posts" className="flex flex-col gap-4">
        <h2 id="posts" className="text-section">
          Posts ({author.posts.meta.total})
        </h2>
        {author.posts.items.length === 0 ? (
          <p className="text-text-2">
            {author.posts.meta.total === 0
              ? 'No published posts yet.'
              : 'No posts on this page.'}
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {author.posts.items.map((post) => (
              <li key={post.id}>
                <Card className="flex flex-col gap-2">
                  <h3 className="text-card-title">
                    <Link
                      href={`/blog/${post.id}`}
                      className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {post.title}
                    </Link>
                  </h3>
                  <p className="text-small text-text-2">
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
                          <Tag href={`/blog?tag=${encodeURIComponent(name)}`}>
                            {name}
                          </Tag>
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
          page={author.posts.meta.page}
          totalPages={author.posts.meta.totalPages}
          hrefFor={(target) => hrefFor(target, itinerariesPage)}
        />
      </section>

      <section aria-labelledby="itineraries" className="flex flex-col gap-4">
        <h2 id="itineraries" className="text-section">
          Public itineraries ({author.itineraries.meta.total})
        </h2>
        {author.itineraries.items.length === 0 ? (
          <p className="text-text-2">
            {author.itineraries.meta.total === 0
              ? 'No public itineraries yet.'
              : 'No itineraries on this page.'}
          </p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {author.itineraries.items.map((itinerary) => (
              <li key={itinerary.id}>
                <Card className="flex h-full flex-col gap-1">
                  <h3 className="text-card-title break-words">
                    <Link
                      href={`/itineraries/${itinerary.id}`}
                      className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {itinerary.title}
                    </Link>
                  </h3>
                  <p className="text-text-2">
                    {itinerary.countries.map(countryName).join(', ')}
                  </p>
                  <p className="text-small text-text-2">
                    Starts{' '}
                    <time dateTime={itinerary.startDate}>
                      {formatDate(itinerary.startDate)}
                    </time>{' '}
                    · {plural(itinerary.dayCount, 'day', 'days')}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
        <Pagination
          page={author.itineraries.meta.page}
          totalPages={author.itineraries.meta.totalPages}
          hrefFor={(target) => hrefFor(postsPage, target)}
        />
      </section>
    </div>
  );
}
