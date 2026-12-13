import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { asc, eq } from 'drizzle-orm';
import { db, orders, order_items } from '@/lib/db';
import { recalcOrderTotal } from '@/lib/orders/totals';
import { emitItemAddedEvent } from '@/lib/events/production-events';

// Get all items for an order
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id: orderId } = await params;

    // Fetch all items for the order
    const items = await db.select().from(order_items)
      .where(eq(order_items.order_id, orderId))
      .orderBy(asc(order_items.created_at));

    return NextResponse.json({
      success: true,
      items,
    });
  } catch (error) {
    console.error('Error in order items fetch:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Add a new item to an order
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id: orderId } = await params;
    const body = await request.json();
    const {
      product_name,
      product_image_urls,
      quantity,
      unit_price,
      subtotal,
      selected_flavour,
      flavour_name,
      writing_on_cake,
      internal_decoration_notes,
      staff_notes,
      weight_kg,
      diameter_cm,
      delivery_date,
    } = body;

    // Validate required fields
    if (!product_name || !quantity || !unit_price) {
      return NextResponse.json(
        { success: false, error: 'Product name, quantity, and unit price are required' },
        { status: 400 }
      );
    }

    // Fetch order to get order_number, delivery_date, delivery_type, and delivery_time
    const [order] = await db.select({
      order_number: orders.order_number, delivery_date: orders.delivery_date, delivery_type: orders.delivery_type,
      delivery_time: orders.delivery_time, customer_notes: orders.customer_notes,
    }).from(orders).where(eq(orders.id, orderId)).limit(1);

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    // Add the item and bring the order total up to date (items + delivery fee)
    const item = await db.transaction(async (tx) => {
      const [created] = await tx.insert(order_items).values({
        order_id: orderId,
        order_number: order.order_number, // Denormalized for production view
        delivery_type: order.delivery_type, // Denormalized for filtering immediate sales
        delivery_date: delivery_date || order.delivery_date, // Use provided or inherit from order
        delivery_time: order.delivery_time, // Denormalized for decoration view
        product_id: null, // Manual items don't have product_id
        product_name,
        product_image_urls: product_image_urls?.length ? product_image_urls : null,
        quantity,
        unit_price,
        subtotal: subtotal || quantity * unit_price,
        selected_flavour: selected_flavour || null,
        flavour_name: flavour_name || null,
        writing_on_cake,
        internal_decoration_notes,
        staff_notes,
        customer_notes: order.customer_notes || null,
        weight_kg,
        diameter_cm,
        production_status: 'new',
      }).returning();
      await recalcOrderTotal(orderId, tx);
      return created;
    });

    // Emit SSE event for real-time updates to production view
    try {
      emitItemAddedEvent({
        itemId: item.id,
        orderId: orderId,
        orderNumber: order.order_number || '',
        productName: product_name,
        deliveryDate: delivery_date || order.delivery_date || undefined,
      });
      console.log('[SSE] Item added event emitted for order:', order.order_number);
    } catch (sseError) {
      console.error('Failed to emit SSE event:', sseError);
      // Don't fail the request if SSE broadcast fails
    }

    return NextResponse.json({
      success: true,
      message: 'Order item added successfully',
      item,
    });
  } catch (error) {
    console.error('Error in order item creation:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
