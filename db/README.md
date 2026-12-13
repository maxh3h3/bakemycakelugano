# Database

Postgres on Railway (service `Postgres` in the Bake My Cake project). The site reaches it over
Railway's private network through `DATABASE_URL`; queries go through Drizzle (`lib/db`).
Files (order photos, email attachments) are in the private R2 bucket `bakemycake-files`, served
to logged-in admins by `app/api/files/[...key]` as 5-minute signed links.

| File | What it is |
|---|---|
| `schema.sql` | The whole schema: tables, indexes, triggers. Run once on an empty database. |
| `../lib/db/schema.ts` | The same tables for Drizzle, which the code queries through. |
| `restore.py` | Puts a nightly backup back into a database. |
| `with-railway-db.py` | Runs a command with `DATABASE_URL` set to the Railway database (public proxy), password masked. |

## Connecting from this Mac

The Postgres service has a TCP proxy (public address) for this. Needs the `railway` CLI, logged in.

```bash
python3 db/with-railway-db.py sh -c 'psql "$DATABASE_URL"'
```

## Changing the schema

1. Write the change as plain SQL (`ALTER TABLE …`) and try it on a local copy first.
2. Apply it: `python3 db/with-railway-db.py sh -c 'psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f change.sql'`
3. Put the same change into `schema.sql` and `lib/db/schema.ts`, so a fresh database and the code match.
4. A new table also goes into `BACKUP_TABLES` (`lib/db/backup.ts`) and `ORDER` (`restore.py`).

## Backups

Every night at 03:30 (Europe/Rome) the site writes every table into R2 as
`backups/db/YYYY-MM-DD.json.gz` and keeps 30 days (`lib/db/backup.ts`). A failed backup is a
Telegram alert. Railway's own backups need a Pro workspace, which this project is not on.

To restore: download the file from R2, create an empty database with `schema.sql`, then

```bash
DATABASE_URL=postgres://... python3 db/restore.py 2026-12-13.json.gz
```

Restoring over a database that still has rows needs `--replace`, which empties every table first.

The data as it was before the move to Railway (2026-12-13) is archived in R2 as
`backups/before-railway-2026-12-13.tar.gz`; the older migration files are in git history.
