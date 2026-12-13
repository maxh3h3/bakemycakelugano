import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { desc, eq } from 'drizzle-orm';
import { db, clients, orders as ordersTable } from '@/lib/db';
import { isUniqueViolation } from '@/lib/db/errors';
import { toClientView } from '@/lib/clients/types';
import { deleteClient } from '@/lib/clients/utils';
import { parsePriceList } from '@/lib/clients/price-list';

/**
 * GET /api/admin/clients/[id]
 * Get a single client with order history
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id: clientId } = await params;

    const [client] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
    if (!client) {
      return NextResponse.json(
        { success: false, error: 'Client not found' },
        { status: 404 }
      );
    }

    // Client's orders with their items; return the client without orders rather than failing
    const orders = await db.query.orders.findMany({
      columns: { id: true, order_number: true, total_amount: true, delivery_date: true, created_at: true, paid: true, channel: true },
      with: { order_items: { columns: { id: true, product_name: true, quantity: true, unit_price: true, subtotal: true } } },
      where: eq(ordersTable.client_id, clientId),
      orderBy: [desc(ordersTable.created_at)],
    }).catch((ordersError) => {
      console.error('Error fetching orders:', ordersError);
      return [];
    });

    const mappedClient = toClientView(client);

    return NextResponse.json({
      success: true,
      client: mappedClient,
      orders: orders || [],
    });
  } catch (error) {
    console.error('Error in GET /api/admin/clients/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/clients/[id]
 * Update client information
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id: clientId } = await params;
    const body = await request.json();
    const {
      name,
      email,
      phone,
      whatsapp,
      instagram_handle,
      preferred_contact,
      notes,
      client_type,
      price_list,
    } = body;

    // Validate at least name or one contact method is being updated
    if (!name && !email && !phone && !instagram_handle && !preferred_contact && notes === undefined && client_type === undefined && price_list === undefined) {
      return NextResponse.json(
        { success: false, error: 'No fields to update' },
        { status: 400 }
      );
    }

    // Build update object with only provided fields
    const updates: Partial<typeof clients.$inferInsert> = {};
    if (name !== undefined) updates.name = name.trim();
    if (email !== undefined) updates.email = email?.trim() || null;
    if (phone !== undefined) updates.phone = phone?.trim() || null;
    if (whatsapp !== undefined) updates.whatsapp = whatsapp?.trim() || null;
    if (instagram_handle !== undefined) updates.instagram_handle = instagram_handle?.trim() || null;
    if (preferred_contact !== undefined) updates.preferred_contact = preferred_contact || null;
    if (notes !== undefined) updates.notes = notes?.trim() || null;
    if (client_type !== undefined) updates.client_type = client_type;
    if (price_list !== undefined) {
      const parsed = parsePriceList(price_list);
      if ('error' in parsed) {
        return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
      }
      updates.price_list = parsed.items;
    }

    let client;
    try {
      [client] = await db.update(clients).set(updates).where(eq(clients.id, clientId)).returning();
    } catch (updateError) {
      if (isUniqueViolation(updateError)) {
        return NextResponse.json(
          { success: false, error: 'A client with this email or phone already exists' },
          { status: 409 }
        );
      }
      console.error('Error updating client:', updateError);
      return NextResponse.json(
        { success: false, error: 'Failed to update client' },
        { status: 500 }
      );
    }
    if (!client) {
      return NextResponse.json(
        { success: false, error: 'Client not found' },
        { status: 404 }
      );
    }
    const mappedClient = toClientView(client);

    return NextResponse.json({
      success: true,
      message: 'Client updated successfully',
      client: mappedClient,
    });
  } catch (error) {
    console.error('Error in PATCH /api/admin/clients/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/clients/[id]
 * Delete a client (only if no orders)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id: clientId } = await params;

    // Use utility function to delete client
    const result = await deleteClient(clientId);

    if (!result.success) {
      if (result.error?.includes('existing orders')) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to delete client' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Client deleted successfully',
    });
  } catch (error) {
    console.error('Error in DELETE /api/admin/clients/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
