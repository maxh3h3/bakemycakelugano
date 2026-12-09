import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { supabaseAdmin } from '@/lib/supabase/server';
import { newOrderToken } from '@/lib/business-orders/portal';

// The business order link of a client: /b/<order_token> (migration 049).
// GET reads it, POST makes a new one (the old link stops working).

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Ctx) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const { data, error } = await (supabaseAdmin as any)
    .from('clients')
    .select('order_token')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: 'Клиент не найден' }, { status: 404 });
  return NextResponse.json({ token: data.order_token ?? null });
}

export async function POST(_request: NextRequest, { params }: Ctx) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const token = newOrderToken();
  const { data, error } = await (supabaseAdmin as any)
    .from('clients')
    .update({ order_token: token })
    .eq('id', id)
    .eq('client_type', 'business')
    .select('order_token')
    .maybeSingle();
  if (error || !data) {
    console.error('Failed to set order token:', error);
    return NextResponse.json({ error: 'Не удалось создать ссылку' }, { status: 500 });
  }
  return NextResponse.json({ token: data.order_token });
}
