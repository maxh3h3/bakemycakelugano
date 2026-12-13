#!/bin/zsh
# Export every public table from Supabase as JSON (read-only), plus the list of
# storage objects. Needs the supabase CLI linked to the project. Output: ./out
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE/../.."   # repo root: the supabase CLI is linked there
OUT="$HERE/out"
mkdir -p "$OUT/data"
TABLES=(clients orders order_items checkout_attempts financial_transactions meetings order_emails b2b_prospects cake_configurations user_profiles academy_quiz_results)
for t in $TABLES; do
  if supabase db query --linked "select to_regclass('public.$t') is not null as ok" | grep -q '"ok": true'; then
    supabase db query --linked "select coalesce(json_agg(t), '[]'::json)::text as j from public.$t t" > "$OUT/data/$t.raw"
    echo "exported $t"
  else
    echo "skipped $t (not on Supabase)"
  fi
done
supabase db query --linked "select coalesce(json_agg(json_build_object('bucket', bucket_id, 'name', name, 'type', metadata->>'mimetype')), '[]'::json)::text as j from storage.objects" > "$OUT/storage-objects.raw"
echo "exported storage object list"
