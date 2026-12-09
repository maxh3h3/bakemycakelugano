import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { getRefundState, refundOrder, RefundError } from '@/lib/orders/refunds';

/**
 * GET /api/admin/orders/[id]/refund
 * Refunds already made on the order + what can still be refunded.
 * canRefund tells the order card whether to offer the button (owner only).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminRole(['owner', 'cook']);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const state = await getRefundState(id);
  if (!state) {
    return NextResponse.json({ error: 'Заказ не найден' }, { status: 404 });
  }
  return NextResponse.json({ ...state, canRefund: auth.role === 'owner' });
}

/**
 * POST /api/admin/orders/[id]/refund  { amount: number, reason?: string }
 * Stripe orders: refunds through Stripe. Others: records money returned by hand.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  let body: { amount?: unknown; reason?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Неверный запрос' }, { status: 400 });
  }

  const amount = Number(body.amount);
  const reason = typeof body.reason === 'string' ? body.reason.slice(0, 200) : null;

  try {
    const state = await refundOrder({ orderId: id, amount, reason });
    return NextResponse.json({ ...state, canRefund: true });
  } catch (err) {
    if (err instanceof RefundError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('Refund failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Не удалось сделать возврат' },
      { status: 500 }
    );
  }
}
