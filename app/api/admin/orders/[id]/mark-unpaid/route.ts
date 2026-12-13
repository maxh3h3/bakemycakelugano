import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, count, eq } from 'drizzle-orm';
import { db, orders, financial_transactions } from '@/lib/db';

/**
 * POST /api/admin/orders/[id]/mark-unpaid
 * Mark an order as unpaid and delete associated revenue transaction
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner', 'cook']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;

    // Fetch the order to ensure it exists
    const [order] = await db.select({ id: orders.id, paid: orders.paid, client_id: orders.client_id })
      .from(orders).where(eq(orders.id, id)).limit(1);

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Не удалось найти заказ' },
        { status: 404 }
      );
    }

    // Check if already unpaid
    if (!order.paid) {
      return NextResponse.json(
        { success: false, error: 'Заказ уже не оплачен' },
        { status: 400 }
      );
    }

    // A refunded order keeps its sale: un-paying it would leave the refund
    // row in the books with no revenue against it.
    const [{ refundCount }] = await db.select({ refundCount: count() }).from(financial_transactions)
      .where(and(eq(financial_transactions.source_type, 'refund'), eq(financial_transactions.source_id, id)));
    if (refundCount && refundCount > 0) {
      return NextResponse.json(
        { success: false, error: 'По заказу был возврат — его нельзя сделать неоплаченным' },
        { status: 400 }
      );
    }

    // Delete associated revenue transaction (if exists)
    try {
      await db.delete(financial_transactions)
        .where(and(eq(financial_transactions.source_type, 'order'), eq(financial_transactions.source_id, id)));
      console.log(`✅ Revenue transaction deleted for order ${id}`);
    } catch (transactionError) {
      console.error('Failed to delete revenue transaction:', transactionError);
      // Continue with marking as unpaid
    }

    // Update order to unpaid
    await db.update(orders)
      .set({ paid: false, updated_at: new Date().toISOString() })
      .where(eq(orders.id, id));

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
      message: 'Заказ отмечен как неоплаченный и транзакция дохода удалена',
    });
  } catch (error) {
    console.error('Error in mark-unpaid:', error);
    return NextResponse.json(
      { success: false, error: 'Внутренняя ошибка сервера' },
      { status: 500 }
    );
  }
}
