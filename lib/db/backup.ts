// Nightly database backup to R2 (Railway's own backups need a Pro workspace).
// One gzipped JSON file per day: backups/db/YYYY-MM-DD.json.gz = { created_at, tables: { name: rows[] } }.
// Restore: scripts/railway-cutover/load.py --from-backup <file> (same loader the Supabase move used).
// /api/files only serves order-items/ and email-attachments/, so backups are never reachable from the site.
import { gzipSync } from 'node:zlib';
import { sql } from 'drizzle-orm';
import { db } from './index';
import { putObject, deleteObject } from '../storage/r2';

// Parent tables first, the order load.py inserts them in.
export const BACKUP_TABLES = [
  'clients', 'orders', 'order_items', 'checkout_attempts', 'financial_transactions', 'meetings',
  'order_emails', 'b2b_prospects', 'cake_configurations', 'user_profiles', 'academy_quiz_results',
] as const;

const KEEP_DAYS = 30;
const keyFor = (d: Date) => `backups/db/${d.toISOString().slice(0, 10)}.json.gz`;

export async function backupDatabase(now = new Date()) {
  const tables: Record<string, unknown[]> = {};
  // One transaction, repeatable read: every table comes from the same moment.
  await db.transaction(async (tx) => {
    for (const t of BACKUP_TABLES) {
      const rows = await tx.execute<{ j: string }>(
        sql.raw(`select coalesce(json_agg(t), '[]'::json)::text as j from public.${t} t`),
      );
      tables[t] = JSON.parse(rows[0].j);
    }
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' });

  const body = gzipSync(JSON.stringify({ created_at: now.toISOString(), tables }));
  const key = await putObject(keyFor(now), body, 'application/gzip');

  // Drop the file from KEEP_DAYS ago; missing keys are fine on R2.
  await deleteObject(keyFor(new Date(now.getTime() - KEEP_DAYS * 86_400_000)));

  const counts = Object.fromEntries(Object.entries(tables).map(([t, r]) => [t, r.length]));
  return { key, bytes: body.length, counts };
}
