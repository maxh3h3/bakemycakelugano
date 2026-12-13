import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, eq } from 'drizzle-orm';
import { db, orders, financial_transactions } from '@/lib/db';
import { createRevenueFromOrder } from '@/lib/accounting/transactions';

/**
 * POST /api/admin/orders/[id]/mark-paid
 * Mark an order as paid and create revenue transaction
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner', 'cook']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const body = await request.json();
    // Distinguish "not provided" (use existing/default) from an explicit
    // null (clear the cash flag) - `payment_method || fallback` can't tell those apart.
    const methodProvided = Object.prototype.hasOwnProperty.call(body, 'payment_method');
    const payment_method = body.payment_method as string | null | undefined;

    // Fetch the order with client info
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, id),
      with: { clients: { columns: { name: true } } },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Не удалось найти заказ' },
        { status: 404 }
      );
    }

    const method = methodProvided ? payment_method : (order.payment_method || 'cash');

    // Order already paid: only allow correcting the payment method,
    // keeping the existing revenue transaction in sync
    if (order.paid) {
      if (order.payment_method === method) {
        return NextResponse.json({ success: true, message: 'Способ оплаты не изменился' });
      }

      await db.update(orders)
        .set({ payment_method: method ?? null, updated_at: new Date().toISOString() })
        .where(eq(orders.id, id));

      await db.update(financial_transactions)
        .set({ payment_method: method ?? null })
        .where(and(eq(financial_transactions.source_type, 'order'), eq(financial_transactions.source_id, id)))
        .catch((txError) => console.error('Error syncing revenue transaction payment method:', txError));

      return NextResponse.json({ success: true, message: 'Способ оплаты обновлён' });
    }

    // Update order to paid
    await db.update(orders)
      .set({ paid: true, payment_method: method ?? null, updated_at: new Date().toISOString() })
      .where(eq(orders.id, id));

    // Create revenue transaction
    try {
      const customerName = order.clients?.name || 'Неизвестный клиент';
      // Use order date (delivery_date or created_at) for the transaction, not when it's marked paid
      const orderDate = order.delivery_date ?? order.created_at;
      const result = await createRevenueFromOrder({
        orderId: order.id,
        orderNumber: order.order_number,
        customerName: customerName,
        totalAmount: order.total_amount.toString(),
        currency: order.currency ?? 'CHF',
        clientId: order.client_id,
        paymentMethod: method ?? null,
        channel: order.channel || 'phone',
        createdAt: orderDate ?? new Date().toISOString(),
      });

      if (!result.success) {
        console.error('Failed to create revenue transaction:', result.error);
        // Don't fail the request - order is marked as paid
        // Admin can manually add revenue transaction if needed
      }
    } catch (revenueError) {
      console.error('Error creating revenue transaction:', revenueError);
      // Don't fail the request - order is marked as paid
    }

    // Update client stats if client exists
    if (order.client_id) {
      try {
        const { updateClientStats } = await import('@/lib/clients/utils');
        await updateClientStats(order.client_id);
        console.log('Client stats updated');
      } catch (statsError) {
        console.error('Failed to update client stats:', statsError);
        // Non-critical error, continue
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Заказ отмечен как оплаченный и создана транзакция дохода',
    });
  } catch (error) {
    console.error('Error in mark-paid:', error);
    return NextResponse.json(
      { success: false, error: 'Внутренняя ошибка сервера' },
      { status: 500 }
    );
  }
}
