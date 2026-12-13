import { and, eq, lt, sql } from 'drizzle-orm';
import { db, order_items } from '@/lib/db';

/**
 * Nightly: order items still 'new' a day after they were created move to
 * 'in_progress'. Was the pg_cron job advance-new-to-in-progress on Supabase.
 * Safe to run twice.
 */
export async function advanceNewToInProgress(): Promise<number> {
  const rows = await db.update(order_items)
    .set({ production_status: 'in_progress', updated_at: sql`now()` })
    .where(and(eq(order_items.production_status, 'new'), lt(order_items.created_at, sql`now() - interval '24 hours'`)))
    .returning({ id: order_items.id });
  console.log(`[advance-status] ${rows.length} order items advanced from new to in_progress`);
  return rows.length;
}
