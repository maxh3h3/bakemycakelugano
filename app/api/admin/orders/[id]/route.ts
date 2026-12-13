import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { eq } from 'drizzle-orm';
import { db, orders, order_items } from '@/lib/db';
import { deleteOrderWithRevenue } from '@/lib/orders/totals';
import { updateClientStats } from '@/lib/clients/utils';

// Update an order
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const body = await request.json();

    // Define allowed fields for update
    const allowedFields = [
      'delivery_type',
      'delivery_date',
      'delivery_time',
      'delivery_address',
      'delivery_fee',
      'paid',
      'payment_method',
      'customer_notes',
      'channel',
      'client_id',
    ];

    // Build update object with only allowed fields
    const updateData: any = {};
    
    for (const field of allowedFields) {
      if (field in body) {
        updateData[field] = body[field];
      }
    }

    // Special handling: if delivery_type changes to 'pickup', clear delivery_address
    if (updateData.delivery_type === 'pickup') {
      updateData.delivery_address = null;
      // Also zero out delivery fee and adjust total_amount when switching to pickup
      updateData.delivery_fee = 0;
    }

    // Validate delivery_date format if provided
    if (updateData.delivery_date) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(updateData.delivery_date)) {
        return NextResponse.json(
          { success: false, error: 'Invalid date format. Use YYYY-MM-DD' },
          { status: 400 }
        );
      }
    }

    // Add updated_at timestamp
    updateData.updated_at = new Date().toISOString();

    // Check if order exists and get current order_number
    const [existingOrder] = await db
      .select({ id: orders.id, client_id: orders.client_id, order_number: orders.order_number, total_amount: orders.total_amount, delivery_fee: orders.delivery_fee })
      .from(orders).where(eq(orders.id, id)).limit(1);

    if (!existingOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    // If delivery_fee is changing, recalculate total_amount to keep it consistent
    if ('delivery_fee' in updateData && existingOrder) {
      const rawFee = typeof updateData.delivery_fee === 'number'
        ? updateData.delivery_fee
        : parseFloat(updateData.delivery_fee) || 0;
      const currentTotal = existingOrder.total_amount || 0;
      const currentFee = existingOrder.delivery_fee || 0;
      const newFee = Math.max(0, Math.round(rawFee * 100) / 100);
      const newTotal = Math.round((currentTotal - currentFee + newFee) * 100) / 100;
      updateData.delivery_fee = newFee;
      updateData.total_amount = newTotal;
    }

    // If delivery_date is being updated, update order number date part while preserving counter
    let newOrderNumber: string | null = null;
    if (updateData.delivery_date && existingOrder.order_number) {
      try {
        // Extract the sequential counter from the existing order number
        // Format: DD-MM-XXX
        const orderNumberParts = existingOrder.order_number.split('-');
        
        if (orderNumberParts.length === 3) {
          const sequentialCounter = orderNumberParts[2]; // Keep the XXX part
          
          // Extract day and month from new delivery date (YYYY-MM-DD)
          const [year, month, day] = updateData.delivery_date.split('-');
          
          // Build new order number with new date but same counter
          newOrderNumber = `${day}-${month}-${sequentialCounter}`;
          updateData.order_number = newOrderNumber;
          
          console.log(`Updated order number: ${existingOrder.order_number} → ${newOrderNumber} (preserved counter: ${sequentialCounter})`);
        } else {
          console.warn(`Invalid order number format: ${existingOrder.order_number}. Skipping order number update.`);
        }
      } catch (orderNumberError) {
        console.error('Error updating order number:', orderNumberError);
        return NextResponse.json(
          { success: false, error: 'Failed to update order number' },
          { status: 500 }
        );
      }
    }

    // The denormalized copies on order_items (production view filters on them)
    const orderItemsUpdate: Partial<typeof order_items.$inferInsert> = {};
    if (updateData.delivery_date) orderItemsUpdate.delivery_date = updateData.delivery_date;
    if (updateData.delivery_type) orderItemsUpdate.delivery_type = updateData.delivery_type;
    if (updateData.delivery_time !== undefined) orderItemsUpdate.delivery_time = updateData.delivery_time;
    if (newOrderNumber) orderItemsUpdate.order_number = newOrderNumber;

    // Order and its items together, so they can't drift apart
    const updatedOrder = await db.transaction(async (tx) => {
      const [order] = await tx.update(orders).set(updateData).where(eq(orders.id, id)).returning();
      if (Object.keys(orderItemsUpdate).length) {
        await tx.update(order_items)
          .set({ ...orderItemsUpdate, updated_at: new Date().toISOString() })
          .where(eq(order_items.order_id, id));
        console.log(`Updated ${Object.keys(orderItemsUpdate).join(', ')} for all order items in order ${id}`);
      }
      return order;
    });

    // If paid status changed, update client stats
    if ('paid' in body && existingOrder.client_id) {
      try {
        await updateClientStats(existingOrder.client_id);
        console.log('Client stats updated after order update');
      } catch (statsError) {
        console.error('Failed to update client stats:', statsError);
        // Non-critical error, don't fail the update
      }
    }

    // If client_id changed, update stats on both old and new client
    if ('client_id' in updateData && updateData.client_id !== existingOrder.client_id) {
      const clientsToUpdate = [existingOrder.client_id, updateData.client_id].filter(Boolean);
      for (const clientId of clientsToUpdate) {
        try {
          await updateClientStats(clientId);
          console.log(`Client stats updated for client ${clientId} after reassignment`);
        } catch (statsError) {
          console.error(`Failed to update client stats for ${clientId}:`, statsError);
        }
      }
    }

    return NextResponse.json({
      success: true,
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Error in order update:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Delete an order
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;

    // Get the order first to check if it exists and get client_id
    const [order] = await db.select({ id: orders.id, client_id: orders.client_id }).from(orders)
      .where(eq(orders.id, id)).limit(1);

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    const clientId = order.client_id;

    await deleteOrderWithRevenue(id);

    // Update client stats if this order was linked to a client
    if (clientId) {
      try {
        await updateClientStats(clientId);
        console.log('Client stats updated after order deletion');
      } catch (statsError) {
        console.error('Failed to update client stats:', statsError);
        // Non-critical error, don't fail the deletion
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Order deleted successfully',
    });
  } catch (error) {
    console.error('Error in order deletion:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
