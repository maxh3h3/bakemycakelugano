import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { count, eq } from 'drizzle-orm';
import { db, orders, order_items } from '@/lib/db';
import { deleteOrderWithRevenue, recalcOrderTotal } from '@/lib/orders/totals';
import { emitNotesUpdateEvent, emitItemDeletedEvent } from '@/lib/events/production-events';

// Update an order item
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const body = await request.json();
    const {
      product_name,
      quantity,
      unit_price,
      subtotal,
      writing_on_cake,
      internal_decoration_notes,
      staff_notes,
      weight_kg,
      diameter_cm,
      selected_flavour,
      flavour_name,
      product_image_urls,
    } = body;

    // Validate required fields
    if (!quantity || !unit_price) {
      return NextResponse.json(
        { success: false, error: 'Quantity and unit price are required' },
        { status: 400 }
      );
    }

    // Update the item and bring its order total up to date (items + delivery fee)
    const item = await db.transaction(async (tx) => {
      const [updated] = await tx.update(order_items).set({
        product_name,
        quantity,
        unit_price,
        subtotal,
        writing_on_cake,
        internal_decoration_notes,
        staff_notes,
        weight_kg,
        diameter_cm,
        selected_flavour: selected_flavour || null,
        flavour_name: flavour_name || null,
        product_image_urls: product_image_urls?.length ? product_image_urls : null,
        updated_at: new Date().toISOString(),
      }).where(eq(order_items.id, id)).returning();
      if (updated?.order_id) await recalcOrderTotal(updated.order_id, tx);
      return updated;
    });

    if (!item) {
      return NextResponse.json(
        { success: false, error: 'Order item not found' },
        { status: 404 }
      );
    }

    // Emit SSE event for real-time updates to production view
    try {
      emitNotesUpdateEvent({
        itemId: item.id,
        orderId: item.order_id ?? '',
        orderNumber: item.order_number || '',
      });
      console.log('[SSE] Item update event emitted for order item:', item.id);
    } catch (sseError) {
      console.error('Failed to emit SSE event:', sseError);
      // Don't fail the request if SSE broadcast fails
    }

    return NextResponse.json({
      success: true,
      message: 'Order item updated successfully',
      item,
    });
  } catch (error) {
    console.error('Error in order item update:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Delete an order item
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;

    // Get the item first to check order_id and order_number
    const [item] = await db.select({ order_id: order_items.order_id, order_number: order_items.order_number })
      .from(order_items).where(eq(order_items.id, id)).limit(1);

    if (!item) {
      return NextResponse.json(
        { success: false, error: 'Order item not found' },
        { status: 404 }
      );
    }

    const orderId = item.order_id;
    if (!orderId) {
      // Orphan item (no order): just remove it
      await db.delete(order_items).where(eq(order_items.id, id));
      return NextResponse.json({ success: true, message: 'Order item deleted successfully', orderDeleted: false });
    }

    // Check if this is the last item in the order
    const [{ itemCount }] = await db.select({ itemCount: count() }).from(order_items)
      .where(eq(order_items.order_id, orderId));

    if (itemCount === 1) {
      // This is the last item - delete the entire order instead
      console.log('[DELETE] Last item in order - deleting entire order:', orderId);
      
      // Get order details before deletion for client stats update
      const [order] = await db.select({ client_id: orders.client_id }).from(orders)
        .where(eq(orders.id, orderId)).limit(1);

      // The order with its revenue row (cascades to order_items via foreign key)
      await deleteOrderWithRevenue(orderId);

      // Update client stats if order had a client
      if (order?.client_id) {
        try {
          const { updateClientStats } = await import('@/lib/clients/utils');
          await updateClientStats(order.client_id);
          console.log('Client stats updated after order deletion');
        } catch (statsError) {
          console.error('Failed to update client stats:', statsError);
          // Non-critical error, continue
        }
      }

      // Emit SSE event for order deletion
      try {
        emitItemDeletedEvent({
          itemId: id,
          orderId: orderId,
          orderNumber: item.order_number || '',
        });
        console.log('[SSE] Order deleted event emitted (last item removed)');
      } catch (sseError) {
        console.error('Failed to emit SSE event:', sseError);
      }

      return NextResponse.json({
        success: true,
        message: 'Last item deleted - entire order removed',
        orderDeleted: true,
      });
    }

    // Not the last item: remove it and bring the order total up to date
    await db.transaction(async (tx) => {
      await tx.delete(order_items).where(eq(order_items.id, id));
      await recalcOrderTotal(orderId, tx);
    });

    // Emit SSE event for real-time updates to production view
    try {
      emitItemDeletedEvent({
        itemId: id,
        orderId: orderId,
        orderNumber: item.order_number || '',
      });
      console.log('[SSE] Item deleted event emitted for item:', id);
    } catch (sseError) {
      console.error('Failed to emit SSE event:', sseError);
      // Don't fail the request if SSE broadcast fails
    }

    return NextResponse.json({
      success: true,
      message: 'Order item deleted successfully',
      orderDeleted: false,
    });
  } catch (error) {
    console.error('Error in order item deletion:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
