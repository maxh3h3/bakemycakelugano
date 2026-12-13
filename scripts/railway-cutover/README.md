# Supabase → Railway Postgres + R2: switch night

The code on `feat/railway-postgres-r2` talks only to `DATABASE_URL` (Railway
Postgres) and R2 (`bakemycake-files`). These steps move the data across. Pick
a quiet hour; the site is in maintenance for ~15 minutes (steps 4–8).

## Before the night (done 2026-12-13)
1. Railway, Bake My Cake project: **Postgres** service (f2c97b22, Postgres 18,
   europe-west4) with a public TCP proxy for loading from the Mac. No backups:
   Railway backup schedules need a Pro workspace.
2. `schema.sql` applied (11 tables, 5 triggers, empty).
3. Web service variables set without a deploy: `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   and the four `R2_*`. The Supabase variables stay until Supabase is deleted.
4. Files copied early with `copy-files.ts`.

Railway's public connection URL: this template has no DATABASE_PUBLIC_URL, so
build it from PGUSER/PGPASSWORD/PGDATABASE + RAILWAY_TCP_PROXY_DOMAIN/PORT
(`railway variables --service Postgres --json`), never printed.

## The night (late, when no one uses the admin or orders)
5. Note the time, then `./export.sh` (every table + file list, read-only).
6. `npx tsx copy-files.ts` (only files new since the early copy).
7. `DATABASE_URL=<railway public> python3 load.py` — every table must print
   `exported N, loaded N`.
8. `psql <railway public> -f rewrite-file-urls.sql` (fails if a Supabase link is left).
9. Merge `feat/railway-postgres-r2` into `main` and push: Railway builds and
   swaps in the new site (~3–5 min). Until the swap the old site still writes
   to Supabase.
10. `DATABASE_URL=<railway public> python3 delta-check.py <time from step 5>`:
    lists anything Supabase got after the export; copy those rows by hand.
    Incoming emails need nothing: the new site re-reads 30 days of the
    mailbox at boot and stores what it doesn't have.
11. Check in the admin: orders, production, a cake photo, an email
    attachment. Live Stripe can't take a test card: watch the next real order.

## After
- Supabase stays read-only for a week (fallback: point the old deployment back),
  then delete the project. The nightly job `advance-new-to-in-progress` now runs
  in `instrumentation.ts` (02:00 UTC); pg_cron goes with the Supabase project.

Tested 2026-12-13 against a local Postgres 17: schema.sql on an empty database,
load.py with matching counts for all tables, rewrite-file-urls.sql (524 order
items + 14 emails), copy-files.ts re-run skips copied files.
