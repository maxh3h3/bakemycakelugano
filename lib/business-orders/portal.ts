import { randomBytes } from 'crypto';
import { desc, eq, sql } from 'drizzle-orm';
import { db, clients, orders } from '@/lib/db';
import type { PriceListItem } from '@/lib/clients/price-list';
import { deliveryWindow, isWeekend } from './dates';

// Business order page /b/<token> (migration 049).
// The token is the only key, so everything here is looked up from it on the
// server: the browser never sends a client id or a price.

const TOKEN_RE = /^[A-Za-z0-9_-]{24}$/;
const HISTORY_LIMIT = 30;

export function newOrderToken(): string {
  return randomBytes(18).toString('base64url'); // 24 chars, 144 bits
}

export interface Business {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  priceList: PriceListItem[];
}

export async function findBusinessByToken(token: string): Promise<Business | null> {
  if (!TOKEN_RE.test(token)) return null;
  const [data] = await db
    .select({ id: clients.id, name: clients.name, email: clients.email, phone: clients.phone, price_list: clients.price_list })
    .from(clients)
    .where(eq(clients.order_token, token))
    .limit(1);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    email: data.email,
    phone: data.phone,
    priceList: data.price_list ?? [],
  };
}

// ---- History ----

export interface HistoryOrder {
  orderNumber: string | null;
  deliveryDate: string | null;
  deliveryType: string | null;
  total: number;
  items: { name: string; quantity: number; unitPrice: number }[];
}

export async function orderHistory(clientId: string): Promise<HistoryOrder[]> {
  let data;
  try {
    data = await db.query.orders.findMany({
      columns: { order_number: true, delivery_date: true, delivery_type: true, total_amount: true, created_at: true },
      with: { order_items: { columns: { product_name: true, quantity: true, unit_price: true } } },
      where: eq(orders.client_id, clientId),
      orderBy: [sql`${orders.delivery_date} desc nulls last`, desc(orders.created_at)],
      limit: HISTORY_LIMIT,
    });
  } catch (error) {
    console.error('Business history query failed:', error);
    return [];
  }
  return data.map((o) => ({
    orderNumber: o.order_number,
    deliveryDate: o.delivery_date,
    deliveryType: o.delivery_type,
    total: Number(o.total_amount),
    items: o.order_items.map((i) => ({
      name: i.product_name,
      quantity: i.quantity,
      unitPrice: Number(i.unit_price),
    })),
  }));
}

// ---- Validating an order from the page ----

const MAX_QUANTITY = 500;
const MAX_NOTES = 1000;

export interface ValidOrder {
  items: { product_name: string; quantity: number; unit_price: number; subtotal: number }[];
  total: number;
  deliveryDate: string;
  notes: string | null;
}

/**
 * Rebuild the order from the business's price list. Positions are matched by
 * name; prices always come from the list, never from the request.
 */
export function validateOrder(
  body: any,
  priceList: PriceListItem[],
  now = new Date()
): ValidOrder | { error: string } {
  const byName = new Map(priceList.map((p) => [p.name, p]));
  const quantities = new Map<string, number>();
  for (const row of Array.isArray(body?.items) ? body.items : []) {
    const position = byName.get(String(row?.name ?? ''));
    if (!position) return { error: 'unknown_position' };
    const quantity = Number(row?.quantity);
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
      return { error: 'invalid_quantity' };
    }
    if (quantity > 0) {
      quantities.set(position.name, (quantities.get(position.name) ?? 0) + quantity);
    }
  }
  if (quantities.size === 0) return { error: 'empty_order' };

  const items = [...quantities].map(([name, quantity]) => {
    const unit = byName.get(name)!.price;
    return {
      product_name: name,
      quantity,
      unit_price: unit,
      subtotal: Math.round(unit * quantity * 100) / 100,
    };
  });
  const total = Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;

  const deliveryDate = String(body?.deliveryDate ?? '');
  const { earliest, latest } = deliveryWindow(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) || deliveryDate < earliest || deliveryDate > latest) {
    return { error: 'invalid_date' };
  }
  if (isWeekend(deliveryDate)) return { error: 'weekend' };

  const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  const notes = clean(body?.notes, MAX_NOTES);

  return {
    items,
    total,
    deliveryDate,
    notes: notes || null,
  };
}
