import { and, eq, sql } from 'drizzle-orm';
import { db, orders, order_items, financial_transactions, type Executor } from '@/lib/db';

/**
 * orders.total_amount = sum of its items' subtotals + delivery fee, rounded to
 * cents. One statement, so a concurrent item edit can't leave a stale total.
 */
export async function recalcOrderTotal(orderId: string, ex: Executor = db): Promise<void> {
  await ex.update(orders)
    .set({
      total_amount: sql`round(coalesce((select sum(${order_items.subtotal}) from ${order_items} where ${order_items.order_id} = ${orderId}), 0) + coalesce(${orders.delivery_fee}, 0), 2)`,
      updated_at: new Date().toISOString(),
    })
    .where(eq(orders.id, orderId));
}

/** Delete an order and its revenue row together (items and refund rows go by cascade). */
export async function deleteOrderWithRevenue(orderId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(financial_transactions)
      .where(and(eq(financial_transactions.source_type, 'order'), eq(financial_transactions.source_id, orderId)));
    await tx.delete(orders).where(eq(orders.id, orderId));
  });
}
