"""After the switch: rows Supabase got after the export that Railway lacks (or has older).

usage: DATABASE_URL=<railway public url> python3 delta-check.py 2026-12-13T22:00:00Z
The time is when export.sh started. Reports only; changes nothing.
"""
import json, os, pathlib, subprocess, sys

REPO = pathlib.Path(__file__).resolve().parents[2]  # the supabase CLI is linked there

SINCE = sys.argv[1]
TABLES = {  # table: has updated_at
    'clients': True, 'orders': True, 'order_items': True, 'checkout_attempts': True,
    'financial_transactions': True, 'meetings': True, 'order_emails': False, 'b2b_prospects': True,
}

def supabase(sql):
    out = subprocess.run(['supabase', 'db', 'query', '--linked', sql], capture_output=True, text=True, check=True, cwd=REPO).stdout
    return json.loads(out[out.index('{'):])['rows']

def railway(sql):
    # Both sides print timestamps as Postgres text in UTC, so they compare as strings
    return subprocess.run(['psql', os.environ['DATABASE_URL'], '-Atc', sql], capture_output=True, text=True, check=True,
                          env=dict(os.environ, PGTZ='UTC')).stdout.split('\n')

total = 0
for table, has_updated in TABLES.items():
    stamp = "greatest(created_at, updated_at)" if has_updated else "created_at"
    rows = supabase(f"select id::text as id, {stamp}::text as ts from public.{table} where {stamp} >= '{SINCE}'")
    if not rows:
        print(f'{table}: nothing new'); continue
    ids = ','.join(f"'{r['id']}'" for r in rows)
    have = {l.split('|')[0]: l.split('|')[1] for l in railway(f"select id, {stamp} from public.{table} where id in ({ids})") if '|' in l}
    missing = [r['id'] for r in rows if r['id'] not in have]
    older = [r['id'] for r in rows if r['id'] in have and have[r['id']] < r['ts']]
    total += len(missing) + len(older)
    print(f'{table}: {len(rows)} touched on Supabase since {SINCE}; missing on Railway {missing or "-"}; older on Railway {older or "-"}')
sys.exit(1 if total else 0)
