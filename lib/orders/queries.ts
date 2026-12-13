import type { SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import type { ClientRow, OrderItemRow, OrderRow } from '@/lib/db/rows';

/** An order with all its items and its client, as the admin screens use it. */
export interface OrderWithItems extends OrderRow {
  order_items: OrderItemRow[];
  client: ClientRow | null;
}

/** Orders with items and client (`client`, as the old `client:clients(*)` select named it). */
export async function loadOrdersWithItems(opts: { where?: SQL; orderBy: SQL[] }): Promise<OrderWithItems[]> {
  const rows = await db.query.orders.findMany({
    where: opts.where,
    orderBy: opts.orderBy,
    with: { order_items: true, clients: true },
  });
  return rows.map(({ clients, ...order }) => ({ ...order, client: clients }));
}
