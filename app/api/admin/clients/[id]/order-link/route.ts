import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, eq } from 'drizzle-orm';
import { db, clients } from '@/lib/db';
import { newOrderToken } from '@/lib/business-orders/portal';

// The business order link of a client: /b/<order_token> (migration 049).
// GET reads it, POST makes a new one (the old link stops working).

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Ctx) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const [data] = await db.select({ order_token: clients.order_token }).from(clients).where(eq(clients.id, id)).limit(1);
  if (!data) return NextResponse.json({ error: 'Клиент не найден' }, { status: 404 });
  return NextResponse.json({ token: data.order_token ?? null });
}

export async function POST(_request: NextRequest, { params }: Ctx) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const token = newOrderToken();
  const [data] = await db.update(clients)
    .set({ order_token: token })
    .where(and(eq(clients.id, id), eq(clients.client_type, 'business')))
    .returning({ order_token: clients.order_token });
  if (!data) {
    console.error('Failed to set order token: no business client', id);
    return NextResponse.json({ error: 'Не удалось создать ссылку' }, { status: 500 });
  }
  return NextResponse.json({ token: data.order_token });
}
