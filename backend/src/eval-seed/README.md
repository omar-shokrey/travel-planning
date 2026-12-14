# Evaluation seed

Creates every row of the final evaluation **Seed List** (`eval.xlsx`) for an evaluation date **D**, on the **deployment database only**. It is a command-line tool, not part of the API: nothing imports it.

| Command (in `backend/`)                            | What it does                                                                                                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run seed:eval -- --date 2026-12-14 --dry-run` | Checks the settings, the deployed API, the reference data and the admin login. Writes nothing.                                                      |
| `npm run seed:eval -- --date 2026-12-14`           | Creates everything, then runs the re-apply step once.                                                                                               |
| `npm run seed:eval:reapply`                        | **Right before the slot:** U4 lock (15 min), S1 inactive session (30 min), HOLD-F5 (10 min), and re-uploads any seeded image Render lost.           |
| `npm run seed:eval:reset` / `-- --yes`             | Shows / deletes everything except the reference data and the admin, so the seed can run again (for example after the evaluation, or for another D). |

## Before the first run

1. The **EGP** change is deployed on Render (the seed checks it and stops otherwise).
2. Render has `STRIPE_WEBHOOK_SECRET`, and the Stripe dashboard (test mode) has the endpoint `https://<render>/api/payments/webhook` with `payment_intent.succeeded`, `payment_intent.payment_failed` and `payment_intent.canceled`. Bookings are confirmed by that webhook.
3. `npm run seed` ran on the deployment database (reference data + admin).
4. `eval-seed/.env.eval` exists: copy `eval-seed/env.eval.example` and fill it in. It is git-ignored.

## How it works

- **Through the deployed API** wherever the API can do it, logged in as the right account (admin, moderator, traveller). So validation, audit logs, notifications and uploads are real, and the images land on Render's disk.
- **Payments are real Stripe test payments:** accept policies, `POST /api/payments`, confirm the PaymentIntent with Stripe's test card `pm_card_visa`, then wait until the deployed webhook has confirmed the booking.
- **Moved in the database** only what lies in the past: F6 and FB6 are paid in the future, then moved to D-3 and marked Departed / Completed. HB1 and the 11 RV1 stays are paid in the future, then moved before D and marked Completed (their `room_nights` move too). FB7 and HB3 are real holds with a real PaymentIntent. Their hold end is moved 11 minutes back, and the backend's own every-minute job expires them, releasing seats and rooms and cancelling the PaymentIntent. P13 and P14 get different dates.
- **Resumable:** progress is saved after every step in `eval-seed/state.local.json`. If a step fails, fix the cause and run the same command again; finished steps are skipped.
- **Output:** `eval-seed/output.local.md` lists every account and password, the ids by Seed ID, the EMPTY route, the F7 local times and what the re-apply step did.

## Safety

- Settings come only from `eval-seed/.env.eval`, never from `backend/.env`.
- It stops unless the database in `MONGODB_URI` equals `EVAL_DB_NAME` and is not in `DENIED_DB_NAMES` (put the shared team database there), and unless the Stripe key is `sk_test_...`.
- A first run stops if the database already has accounts besides the admin and there is no state file.
- The reset keeps `countries`, `cities`, `airports`, `attractions` and the admin account.

## Not seeded (prepare by hand)

IMG test files, NEW-MOD / AL3 / H3 (created live), BUILD output, FXF (see below), REN pages, BON-* rows.

**FXF:** changing an environment variable on Render redeploys the server, and that wipes uploaded images. If you show the FX failure by changing `FXRATES_API_URL`, run `npm run seed:eval:reapply` afterwards to restore the images.

## Luxor

The Seed List uses Luxor (`LXR` / `luxor`). If the official reference data has no Luxor, set `LUXOR_AIRPORT` and `LUXOR_CITY` in `.env.eval` to another official Egyptian airport and city, and tell the TA.
