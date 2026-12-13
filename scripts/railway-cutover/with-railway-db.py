"""Run a command with DATABASE_URL set to the Railway Postgres public address.

usage: python3 with-railway-db.py <command...>
   e.g. python3 with-railway-db.py python3 load.py
        python3 with-railway-db.py sh -c 'psql "$DATABASE_URL" -f rewrite-file-urls.sql'
The URL is built from the Postgres service's variables (railway CLI, logged in)
and never printed; the password is masked in anything the command prints.
"""
import json, os, subprocess, sys
from urllib.parse import quote

PROJECT = '3a08c27c-2100-435c-b183-08182ab5482b'
out = subprocess.run(['railway', 'variables', '-p', PROJECT, '-e', 'production', '-s', 'Postgres', '--json'],
                     capture_output=True, text=True, check=True).stdout
v = json.loads(out)
password = v['PGPASSWORD']
url = (f"postgresql://{v['PGUSER']}:{quote(password, safe='')}@{v['RAILWAY_TCP_PROXY_DOMAIN']}:"
       f"{v['RAILWAY_TCP_PROXY_PORT']}/{v['PGDATABASE']}?sslmode=require")
env = dict(os.environ, DATABASE_URL=url, PGTZ='UTC')
env['PATH'] = '/opt/homebrew/opt/postgresql@17/bin:' + env['PATH']
proc = subprocess.run(sys.argv[1:], env=env, capture_output=True, text=True, cwd=os.path.dirname(os.path.abspath(__file__)))
mask = lambda s: s.replace(password, '***').replace(quote(password, safe=''), '***')
sys.stdout.write(mask(proc.stdout)); sys.stderr.write(mask(proc.stderr))
sys.exit(proc.returncode)
