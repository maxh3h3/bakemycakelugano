import type { PriceListItem } from './price-list';

/**
 * A client as the admin API sends it to the client screens (camelCase view of
 * a clients row, mapped in app/api/admin/clients).
 */
export interface Client {
  id: string;
  name: string;
  clientType: string | null;
  priceList: PriceListItem[] | null;
  orderToken: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  instagramHandle: string | null;
  preferredContact: string | null;
  firstOrderDate: string | null;
  lastOrderDate: string | null;
  totalOrders: number | null;
  totalSpent: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** camelCase view of a clients row for the admin client screens. */
export function toClientView(row: {
  id: string; name: string; client_type: string | null; price_list: PriceListItem[] | null;
  order_token: string | null; email: string | null; phone: string | null; whatsapp: string | null;
  instagram_handle: string | null; preferred_contact: string | null; first_order_date: string | null;
  last_order_date: string | null; total_orders: number | null; total_spent: number | null;
  notes: string | null; created_at: string; updated_at: string;
}): Client {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    whatsapp: row.whatsapp,
    instagramHandle: row.instagram_handle,
    preferredContact: row.preferred_contact,
    firstOrderDate: row.first_order_date,
    lastOrderDate: row.last_order_date,
    totalOrders: row.total_orders,
    totalSpent: row.total_spent == null ? null : String(row.total_spent),
    notes: row.notes,
    clientType: row.client_type || 'individual',
    priceList: row.price_list ?? [],
    orderToken: row.order_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
