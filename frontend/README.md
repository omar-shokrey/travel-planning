# Frontend

Next.js (App Router, TypeScript, Tailwind CSS) for Milestone 2. It talks to the API in `backend/` only.

## Run it

1. Start the API (see the root `README.md`). It runs at `http://localhost:3001/api`.
2. Copy `.env.example` to `.env.local` in this folder.
3. Run `npm ci`, then `npm run dev`. Open `http://localhost:3000`.

Payment page (`/payments/...`): put the publishable key of your Stripe test account in `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` of `.env.local` (a `pk_test_...` key; a live key is ignored). A booking is confirmed by the Stripe webhook, so also run the Stripe CLI while you test: `stripe listen --forward-to localhost:3001/api/payments/webhook`, and put the `whsec_` secret it prints in `STRIPE_WEBHOOK_SECRET` of `backend/.env`. Use the test card `4242 4242 4242 4242`, or `4000 0000 0000 0002` for a declined one.

Use `localhost`, not `127.0.0.1`: the API accepts requests with cookies from `http://localhost:3000` only. Safari also needs `COOKIE_SECURE=false` in `backend/.env`.

## Commands

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `npm run dev`       | Development server on port 3000                                 |
| `npm run lint`      | ESLint, must report 0 warnings                                  |
| `npm run typecheck` | Generates the route types, then runs `tsc --noEmit`             |
| `npm test`          | Unit tests of `lib/`, with the test runner of Node              |
| `npm run build`     | Production build                                                |
| `npm run api:types` | Writes `lib/api-types.ts` from Swagger. The API must be running |

`npm run format` in the repo root formats this folder. Never edit `lib/api-types.ts` by hand.

## Where things are

| Folder                              | What it holds                                                             |
| ----------------------------------- | ------------------------------------------------------------------------- |
| `app/(main)/`                       | Pages with the site header and footer                                     |
| `app/(auth)/`                       | Login, sign up and the password pages: one form on a card                 |
| `app/(console)/`                    | The consoles of the administrator, the airline and the hotel moderator    |
| `app/(dev)/ui-kit/`                 | Every component with its states, at `/ui-kit`. Only with `npm run dev`    |
| `app/<page>/_components/`           | Parts that only this page uses                                            |
| `components/ui/`                    | The design system. It knows nothing about the API                         |
| `components/`                       | Parts that several pages share and that know the user, such as `RoleGate` |
| `lib/api/`, `lib/auth/`, `context/` | The API clients, the login checks and `useAuth()`                         |

A folder in brackets is not part of the address: `app/(main)/trips/page.tsx` is `/trips`.

## Adding a page

One page is one pull request, with its requirement IDs in the title.

### 1. Read what the page must do

Read the requirement IDs in `docs/requirements/requirements.xlsx`, the matching part of `specs/travel-platform.md`, and the mockup of the page.

### 2. Check the API

Open Swagger at `http://localhost:3001/api/docs`, then run `npm run api:types`. If only `lib/api-types.ts` changed, commit it on its own.

If a route is missing, do not wait and do not change the backend in this pull request. Put typed sample data in `lib/api/mocks/`, marked `// TODO(backend): #<issue>`, and open the issue. `lib/api/mocks/cities.ts` is an example.

### 3. Decide where it renders

Start with a Server Component. Use `'use client'` only for the part that needs state, an event or the browser, and keep that part small: the page stays on the server and the form is a Client Component.

| The page                      | How                                                                         |
| ----------------------------- | --------------------------------------------------------------------------- |
| Public: search, details, blog | Server Component with `apiServer()`. It also works for a guest              |
| Private: trips, account       | The same, and `await requireUser('/trips')` first                           |
| Console                       | The same, and `await requireRole('admin', '/admin/accounts')` first         |
| Form, dialog, live filter     | Client Component with `api` from `lib/api/client`. Forms use `useApiForm()` |
| Public, the same for everyone | May be cached: `fetch` with `API_URL` and `next: { revalidate: 60 }`        |

Never cache an answer that depends on who is logged in.

CI builds without the API. So a cached page with an `[id]` also needs `export const generateStaticParams = () => [];`: each page is then made at its first visit, not during the build.

For a private page, also add its address to `matcher` in `proxy.ts`, if no line there covers it. Check the user in the page as well as in the layout: a layout is not rendered again when someone moves between its pages. These checks are for the visitor. The API is what protects the data.

### 4. Build it

This is a complete private page: a list with pages, for FLT-25.

```tsx
// app/(main)/trips/page.tsx
import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { Price } from '@/components/ui/price';
import { StatusBadge } from '@/components/ui/status-badge';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';

export const metadata: Metadata = { title: 'Trips' };

type Booking = Schemas['FlightBookingListItemResponseDto'];

export default async function TripsPage({ searchParams }: PageProps<'/trips'>) {
  await requireUser('/trips');
  const { page } = await searchParams;

  const api = await apiServer();
  const { data } = await api.get<Paginated<Booking>>('/flight-bookings', {
    params: { page },
  });

  return (
    <div className="px-gutter py-8">
      <h1 className="text-page-title">Trips</h1>
      {data.items.length === 0 ? (
        <EmptyState
          title="No trips yet"
          description="Your flights appear here after you book them."
          action={<LinkButton href="/">Search flights</LinkButton>}
        />
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {data.items.map((booking) => (
            <li key={booking.id} className="flex items-center gap-4">
              <span>{booking.reference ?? 'Not confirmed yet'}</span>
              <StatusBadge status={booking.status} />
              <Price amount={booking.total} currency={booking.currency} />
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        hrefFor={(target) => `/trips?page=${target}`}
      />
    </div>
  );
}
```

This is a form. `useApiForm()` sends one request at a time, puts each error of the API next to its field and keeps what was typed:

```tsx
// app/(main)/account/_components/name-form.tsx
'use client';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/auth-provider';
import { api } from '@/lib/api/client';
import { textOf, useApiForm } from '@/lib/use-api-form';

export function NameForm({ name }: { name: string }) {
  const { refresh } = useAuth();
  const toast = useToast();
  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    await api.patch('/users/me', { name: textOf(data, 'name') });
    // The change is saved: a failed reload must not show it as failed.
    await refresh().catch(() => undefined);
    toast('Name changed');
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Name" error={fieldErrors.name}>
        {(control) => <Input {...control} name="name" defaultValue={name} />}
      </Field>
      <Button type="submit" loading={pending}>
        Save name
      </Button>
    </form>
  );
}
```

Good to know:

- Use the components of `components/ui/` and the tokens of `app/globals.css`. No hard-coded colour or size. A new or changed shared component is a pull request of its own.
- **Empty filters.** A search form also sends the fields that were left empty (`returnDate=`), and the API refuses an empty value. Remove them before the call: `Object.fromEntries(Object.entries(filters).filter(([, value]) => value))`.
- **The flight search** of the home page sends `from` and `to`. The API calls them `departureAirport` and `arrivalAirport`.
- **Errors.** Every failed call throws an `ApiError` with `status`, `message` and `fieldErrors`. In a Server Component, turn a 404 into `notFound()`. Let the other errors go: `error.tsx` shows them.
- **Slow calls.** A call stops after 15 seconds (`API_TIMEOUT_MS`) with the "did not answer" error. An upload may take longer: give it its own limit, `api.post(url, form, { timeout: 120_000 })`.
- **Session.** An expired login, a suspended account and a temporary password are handled in one place, `lib/api/create-api.ts`. A page does nothing for them. Only a request that the visitor did not ask for, such as the unread count in the header, needs `{ background: true }`: it never sends anyone to the login page.
- **Money** is whole cents plus a currency. Always show it with `Price`.
- **Photos.** The API returns a path. `ListingCard` and `imageUrl()` add the host. A photo of our own is a file in `public/images/`: import it and pass it as `photo` to `ListingCard`, or as `image` to `EmptyState` and `StatusPage`. It is used as it is and wins over `photoUrl`. Never use one for a hotel or other data from the API.
- **Delete, cancel, suspend** always ask first, with `ConfirmDialog`. The button names the action.
- **Roles.** `RoleGate` hides a button that a role cannot use. It does not protect anything.

### 5. Finish every state

- [ ] Loading: a `loading.tsx` with `Skeleton`, and `loading` on the button
- [ ] Error: the nearest `error.tsx` fits, or the page has its own (with `useRetry()`)
- [ ] Empty: an `EmptyState` with what to do next
- [ ] One `h1`, and one or two prominent buttons per screen
- [ ] Everything works with the keyboard alone, and the focus is always visible
- [ ] Buttons and links are at least 44 by 44 px; an icon button has a label
- [ ] No meaning by colour alone
- [ ] Looks right at 390 and 1440 px, light and dark, and the page does not scroll sideways

### 6. Check and open the pull request

Run `npm run format` in the repo root, then `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` here. Add a unit test for logic you put in `lib/`. In the pull request, name the requirement IDs and add screenshots at both widths.

## Before it goes online

The pages read the login cookie of the API on the server of Next.js. That works only when the browser sends this cookie to both, so the frontend and the API must share one host name, as they do on `localhost`. For example, serve the API at `/api` of the same site.
