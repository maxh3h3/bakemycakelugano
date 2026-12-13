import { db, orders, order_items, type OrderRow } from '@/lib/db';
import { generateOrderNumber } from '@/lib/order-number-generator';
import { updateClientStats } from '@/lib/clients/utils';
import { emitNewOrderEvent } from '@/lib/events/production-events';
import type { DeliveryAddress } from '@/lib/schemas/delivery';

// One way to write an order + its items, shared by the admin "new order" /
// quick sale route and the business order page (/b/<token>).
// Callers validate their input first; this only writes.

export interface NewOrderItem {
  product_id?: string | null;
  product_name: string;
  product_image_urls?: string[] | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
  selected_flavour?: string | null;
  flavour_name?: string | null;
  weight_kg?: string | null;
  diameter_cm?: string | null;
  writing_on_cake?: string | null;
  internal_decoration_notes?: string | null;
  staff_notes?: string | null;
}

export interface NewOrder {
  clientId: string;
  deliveryDate: string; // YYYY-MM-DD
  deliveryTime?: string | null;
  deliveryType: string | null;
  deliveryAddress: DeliveryAddress | null;
  customerNotes?: string | null;
  paymentMethod?: string | null;
  paid: boolean;
  channel: string;
  totalAmount: number;
  deliveryFee: number;
  items: NewOrderItem[];
  isImmediate?: boolean; // shelf sale: no stats update, no production event
}

export async function createOrder(input: NewOrder): Promise<{ order: OrderRow; orderNumber: string }> {
  const orderNumber = await generateOrderNumber(input.deliveryDate);

  // Immediate sales are fulfilled from the shelf: items start complete.
  const itemValues = (orderId: string) => input.items.map((item) => ({
    order_id: orderId,
    order_number: orderNumber, // denormalized for the production view
    delivery_type: input.deliveryType,
    delivery_date: input.deliveryDate,
    delivery_time: input.deliveryTime || null,
    product_id: item.product_id || null,
    product_name: item.product_name,
    product_image_urls: item.product_image_urls?.length ? item.product_image_urls : null,
    quantity: item.quantity,
    unit_price: item.unit_price,
    subtotal: item.subtotal,
    selected_flavour: item.selected_flavour || null,
    flavour_name: item.flavour_name || null,
    weight_kg: item.weight_kg || null,
    diameter_cm: item.diameter_cm || null,
    writing_on_cake: item.writing_on_cake || null,
    internal_decoration_notes: item.internal_decoration_notes || null,
    staff_notes: item.staff_notes || null,
    customer_notes: input.customerNotes || null,
    production_status: input.isImmediate ? 'decorated' : 'new',
    completed_at: input.isImmediate ? new Date().toISOString() : null,
  }));

  // Order and items in one transaction: either both are written or neither.
  let order: OrderRow;
  try {
    order = await db.transaction(async (tx) => {
      const [created] = await tx.insert(orders).values({
        order_number: orderNumber,
        client_id: input.clientId,
        delivery_date: input.deliveryDate,
        delivery_time: input.deliveryTime || null,
        delivery_type: input.deliveryType,
        delivery_address: input.deliveryAddress,
        customer_notes: input.customerNotes || null,
        payment_method: input.paymentMethod || null,
        paid: input.paid,
        channel: input.channel,
        total_amount: input.totalAmount,
        delivery_fee: input.deliveryFee,
        currency: 'CHF',
      }).returning();
      if (input.items.length) await tx.insert(order_items).values(itemValues(created.id));
      return created;
    });
  } catch (error: any) {
    throw new Error(`Failed to create order: ${error?.cause?.message ?? error?.message}`);
  }
  const orderId = order.id;

  if (!input.isImmediate) {
    try {
      await updateClientStats(input.clientId);
    } catch (statsError) {
      console.error('Failed to update client stats:', statsError);
    }
  }

  if (!input.isImmediate) {
    try {
      emitNewOrderEvent({
        orderId,
        orderNumber,
        deliveryDate: input.deliveryDate,
        itemCount: input.items.length,
      });
    } catch (sseError) {
      console.error('Failed to emit SSE event:', sseError);
    }
  }

  return { order, orderNumber };
}
