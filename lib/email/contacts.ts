import { inArray, isNotNull } from 'drizzle-orm';
import { db, clients as clientsTable, orders } from '@/lib/db';
import type { EmailOrder, EmailOrderState } from './types';

// Who is behind an email address: the client (by email) and that client's
// orders. Linked through the client at read time, so orders from the website,
// the phone or the orders page all show up without stamping emails.

export interface ContactInfo {
  name: string | null;
  orders: EmailOrder[];
}

/** Today's date in Lugano as YYYY-MM-DD (orders.delivery_date is a plain date). */
export function todayInLugano(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date());
}

/** Open until its date has passed; then closed when paid, otherwise done but unpaid. */
export function orderState(order: { delivery_date: string | null; paid: boolean }, today = todayInLugano()): EmailOrderState {
  if (!order.delivery_date || order.delivery_date >= today) return 'open';
  return order.paid ? 'closed' : 'unpaid';
}

const RANK: Record<EmailOrderState, number> = { open: 0, unpaid: 1, closed: 2 };

/** Open orders soonest first, then unpaid past ones, then closed, both newest first. */
function compareOrders(a: EmailOrder, b: EmailOrder): number {
  if (RANK[a.state] !== RANK[b.state]) return RANK[a.state] - RANK[b.state];
  const dateA = a.delivery_date ?? '9999-12-31';
  const dateB = b.delivery_date ?? '9999-12-31';
  return a.state === 'open' ? dateA.localeCompare(dateB) : dateB.localeCompare(dateA);
}

const ORDER_COLUMNS = {
  id: true, client_id: true, order_number: true, delivery_date: true, delivery_time: true, delivery_type: true,
  delivery_address: true, total_amount: true, currency: true, paid: true, customer_notes: true,
} as const;
const ITEM_COLUMNS = {
  id: true, product_name: true, quantity: true, subtotal: true, flavour_name: true,
  weight_kg: true, diameter_cm: true, writing_on_cake: true,
} as const;

/**
 * Client name and orders for each email address.
 * `linkedOrderIds` adds orders stamped on emails explicitly (an order created
 * from a thread), in case the client's saved email differs from the thread's.
 */
export async function contactInfo(
  contacts: string[],
  { linkedOrderIds = new Map<string, string[]>(), withItems = false } = {},
): Promise<Map<string, ContactInfo>> {
  const wanted = new Set(contacts.map(c => c.toLowerCase()));
  const result = new Map<string, ContactInfo>([...wanted].map(c => [c, { name: null, orders: [] }]));
  if (wanted.size === 0) return result;

  // clients.email is free text with mixed case and only a few hundred rows,
  // so match in memory rather than one case-insensitive query per address.
  const clients = await db.select({ id: clientsTable.id, name: clientsTable.name, email: clientsTable.email })
    .from(clientsTable)
    .where(isNotNull(clientsTable.email));

  const contactByClient = new Map<string, string>();
  for (const c of clients) {
    const email = String(c.email).trim().toLowerCase();
    if (!wanted.has(email)) continue;
    contactByClient.set(c.id, email);
    result.get(email)!.name ??= c.name || null;
  }

  const contactByOrder = new Map<string, string>();
  for (const [contact, ids] of linkedOrderIds) for (const id of ids) contactByOrder.set(id, contact.toLowerCase());

  const fetchOrders = (where: ReturnType<typeof inArray>) => db.query.orders.findMany({
    columns: ORDER_COLUMNS,
    with: { order_items: { columns: withItems ? ITEM_COLUMNS : { id: true } } },
    where,
  });
  const queries = [];
  if (contactByClient.size) queries.push(fetchOrders(inArray(orders.client_id, [...contactByClient.keys()])));
  if (contactByOrder.size) queries.push(fetchOrders(inArray(orders.id, [...contactByOrder.keys()])));

  const today = todayInLugano();
  const seen = new Set<string>();
  for (const data of await Promise.all(queries)) {
    for (const o of data) {
      const contact = (o.client_id && contactByClient.get(o.client_id)) || contactByOrder.get(o.id);
      if (!contact || seen.has(`${contact}:${o.id}`)) continue;
      seen.add(`${contact}:${o.id}`);
      const paid = Boolean(o.paid);
      result.get(contact)?.orders.push({
        id: o.id,
        order_number: o.order_number,
        delivery_date: o.delivery_date,
        delivery_time: o.delivery_time,
        delivery_type: o.delivery_type,
        delivery_address: o.delivery_address,
        total_amount: o.total_amount || 0,
        currency: o.currency || 'CHF',
        paid,
        customer_notes: o.customer_notes,
        state: orderState({ delivery_date: o.delivery_date, paid }, today),
        ...(withItems && {
          items: o.order_items as NonNullable<EmailOrder['items']>,
        }),
      });
    }
  }

  for (const info of result.values()) info.orders.sort(compareOrders);
  return result;
}
