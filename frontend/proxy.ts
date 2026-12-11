import { type NextRequest, NextResponse } from 'next/server';
import { ACCESS_COOKIE } from '@/lib/auth/access-cookie';
import { loginPath } from '@/lib/auth/next-path';

/**
 * A quick check before a private page is rendered: without the cookie there is
 * surely no login. It does not check the token; the server does that next.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(ACCESS_COOKIE)) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(
    new URL(loginPath(pathname + search), request.url),
  );
}

// Next.js reads this list when it builds, so it must be written out here.
export const config = {
  matcher: [
    '/account/:path*',
    '/change-password',
    '/favourites',
    '/notifications',
    '/payments/:path*',
    '/trips/:path*',
    '/flights/:id/book',
    '/hotels/:id/book',
    '/itineraries/mine/:path*',
    '/itineraries/:id/edit',
    '/blog/mine',
    '/blog/new',
    '/blog/:id/edit',
    '/airline/:path*',
    '/hotel/:path*',
    '/admin/:path*',
  ],
};
