"""Load the JSON exports (export.sh) into the Railway database, triggers off.

usage: DATABASE_URL=postgres://... python3 load.py
       DATABASE_URL=postgres://... python3 load.py --from-backup backups-db-YYYY-MM-DD.json.gz
         (restore a nightly R2 backup made by lib/db/backup.ts)
Every table is emptied first, so it can be re-run. Prints exported vs loaded counts.
"""
import gzip, json, os, pathlib, subprocess, sys

OUT = pathlib.Path(__file__).parent / 'out'
URL = os.environ['DATABASE_URL']
PSQL = ['psql', URL, '-v', 'ON_ERROR_STOP=1', '-q']
ORDER = ['clients', 'orders', 'order_items', 'checkout_attempts', 'financial_transactions', 'meetings',
         'order_emails', 'b2b_prospects', 'cake_configurations', 'user_profiles', 'academy_quiz_results']

BACKUP = None
if len(sys.argv) == 3 and sys.argv[1] == '--from-backup':
    BACKUP = json.loads(gzip.decompress(pathlib.Path(sys.argv[2]).read_bytes()))['tables']

def rows_of(table):
    if BACKUP is not None:
        return BACKUP.get(table)
    raw_file = OUT / 'data' / f'{table}.raw'
    if not raw_file.exists():
        return None
    raw = raw_file.read_text()
    return json.loads(json.loads(raw[raw.index('{'):])['rows'][0]['j'])

failed = False
for table in ORDER:
    rows = rows_of(table)
    if rows is None:
        print(f'{table}: no export, left as is'); continue
    payload = json.dumps(rows)
    assert '$json$' not in payload, f'{table}: payload contains the dollar-quote tag'
    sql = ("SET session_replication_role = replica;\n"
           f"TRUNCATE public.{table} CASCADE;\n"
           f"INSERT INTO public.{table} SELECT * FROM json_populate_recordset(NULL::public.{table}, $json${payload}$json$::json);\n")
    subprocess.run(PSQL, input=sql, text=True, check=True)
    count = int(subprocess.run(PSQL + ['-Atc', f'select count(*) from public.{table}'], text=True, capture_output=True, check=True).stdout)
    print(f'{table}: exported {len(rows)}, loaded {count}' + ('' if count == len(rows) else '  <-- MISMATCH'))
    failed |= count != len(rows)
sys.exit(1 if failed else 0)
