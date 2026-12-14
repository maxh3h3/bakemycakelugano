"""Restore a nightly backup (lib/db/backup.ts → R2 backups/db/YYYY-MM-DD.json.gz) into a database.

usage: DATABASE_URL=postgres://... python3 restore.py <backup.json.gz> [--replace]

The target must already have the schema (db/schema.sql). Tables that hold rows are
refused unless --replace is given: then every table is emptied first. Triggers are off
while loading, so updated_at and totals come back exactly as they were backed up.
Prints backed-up vs loaded counts; exits 1 on any mismatch.
"""
import gzip, json, os, pathlib, subprocess, sys

# Parent tables first: same order as BACKUP_TABLES in lib/db/backup.ts.
ORDER = ['clients', 'orders', 'order_items', 'checkout_attempts', 'financial_transactions', 'meetings',
         'order_emails', 'b2b_prospects', 'cake_configurations', 'user_profiles', 'academy_quiz_results',
         'academy_quiz_events']

args = [a for a in sys.argv[1:] if a != '--replace']
if len(args) != 1:
    sys.exit(__doc__)
replace = '--replace' in sys.argv
backup = json.loads(gzip.decompress(pathlib.Path(args[0]).read_bytes()))
tables = backup['tables']
unknown = set(tables) - set(ORDER)
if unknown:
    sys.exit(f'backup has tables this script does not know: {sorted(unknown)}; add them to ORDER')

PSQL = ['psql', os.environ['DATABASE_URL'], '-v', 'ON_ERROR_STOP=1', '-q']
count = lambda t: int(subprocess.run(PSQL + ['-Atc', f'select count(*) from public.{t}'],
                                     text=True, capture_output=True, check=True).stdout)

if not replace:
    full = [t for t in ORDER if count(t)]
    if full:
        sys.exit(f'these tables already hold rows: {full}. Pass --replace to empty them first.')

print(f"backup from {backup['created_at']}")
failed = False
for t in ORDER:
    rows = tables.get(t)
    if rows is None:
        print(f'{t}: not in this backup, left as is'); continue
    payload = json.dumps(rows)
    assert '$json$' not in payload, f'{t}: payload contains the dollar-quote tag'
    sql = ("SET session_replication_role = replica;\n"
           f"TRUNCATE public.{t} CASCADE;\n"
           f"INSERT INTO public.{t} SELECT * FROM json_populate_recordset(NULL::public.{t}, $json${payload}$json$::json);\n")
    subprocess.run(PSQL, input=sql, text=True, check=True)
    n = count(t)
    print(f'{t}: backed up {len(rows)}, loaded {n}' + ('' if n == len(rows) else '  <-- MISMATCH'))
    failed |= n != len(rows)
sys.exit(1 if failed else 0)
