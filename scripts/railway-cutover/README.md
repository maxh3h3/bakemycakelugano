# Supabase → Railway Postgres + R2: switch night

The code on `feat/railway-postgres-r2` talks only to `DATABASE_URL` (Railway
Postgres) and R2 (`bakemycake-files`). These steps move the data across. Pick
a quiet hour; the site is in maintenance for ~15 minutes (steps 4–8).

## Before the night
1. Railway, Bake My Cake project: add a **Postgres** service, backups on.
2. Apply the schema once: `psql "$RAILWAY_DATABASE_PUBLIC_URL" -f scripts/railway-cutover/schema.sql`
3. Copy the files early (most of the 432 MB):
   `./scripts/railway-cutover/export.sh` then `npx tsx scripts/railway-cutover/copy-files.ts`
4. Web service variables (CLI, stdin): `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   and `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

## The night
5. Stop writes: pause the Stripe webhook endpoint in the Stripe Dashboard and
   put the site in maintenance (or accept that no orders come in at 3 am).
6. `./scripts/railway-cutover/export.sh` (fresh export of every table + file list)
7. `npx tsx scripts/railway-cutover/copy-files.ts` (only what's new since step 3)
8. `DATABASE_URL="$RAILWAY_DATABASE_PUBLIC_URL" python3 scripts/railway-cutover/load.py`
   — every table must print `exported N, loaded N`.
9. `psql "$RAILWAY_DATABASE_PUBLIC_URL" -f scripts/railway-cutover/rewrite-file-urls.sql`
   (Supabase file links → `/api/files/...`; fails if any link is left)
10. Deploy the branch, then check in the admin: orders, production, a cake
    photo, an email attachment. Live Stripe can't take a test card, so watch
    the next real order come through the webhook.
11. Re-enable the Stripe webhook; Stripe re-sends anything it queued.

## After
- Supabase stays read-only for a week (fallback: point the old deployment back),
  then delete the project. The nightly job `advance-new-to-in-progress` now runs
  in `instrumentation.ts` (02:00 UTC); pg_cron goes with the Supabase project.

Tested 2026-12-13 against a local Postgres 17: schema.sql on an empty database,
load.py with matching counts for all tables, rewrite-file-urls.sql (524 order
items + 14 emails), copy-files.ts re-run skips copied files.
