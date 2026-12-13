import { NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, eq, sql } from 'drizzle-orm';
import { db, clients as clientsTable } from '@/lib/db';

/**
 * GET /api/admin/clients/quick-sale
 * Business clients that have a price list, for the quick sale modal.
 * Most active clients first.
 */
export async function GET() {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const data = await db
      .select({ id: clientsTable.id, name: clientsTable.name, price_list: clientsTable.price_list })
      .from(clientsTable)
      .where(and(eq(clientsTable.client_type, 'business'), sql`${clientsTable.price_list} <> '[]'::jsonb`))
      .orderBy(sql`${clientsTable.total_orders} desc nulls last`);

    const clients = data.map((c) => ({
      id: c.id,
      name: c.name,
      priceList: c.price_list ?? [],
    }));

    return NextResponse.json({ success: true, clients });
  } catch (error) {
    console.error('Error in GET /api/admin/clients/quick-sale:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
