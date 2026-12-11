# Frontend

Next.js (App Router, TypeScript, Tailwind CSS) for Milestone 2. It talks to the API in `backend/` only.

## Run it

1. Start the API (see the root `README.md`). It runs at `http://localhost:3001/api`.
2. Copy `.env.example` to `.env.local` in this folder.
3. Run `npm ci`, then `npm run dev`. Open `http://localhost:3000`.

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
