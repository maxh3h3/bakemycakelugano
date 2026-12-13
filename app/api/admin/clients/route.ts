import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { count, eq, getTableColumns, ilike, or, sql, type SQL } from 'drizzle-orm';
import { db, clients } from '@/lib/db';
import { isUniqueViolation } from '@/lib/db/errors';
import { toClientView } from '@/lib/clients/types';

/**
 * GET /api/admin/clients
 * List all clients with pagination, search, and sorting
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const search = searchParams.get('search') || '';
    const sortBy = searchParams.get('sortBy') || 'last_order_date';
    const sortOrder = searchParams.get('sortOrder') || 'desc';
    const preferredContact = searchParams.get('preferredContact') || '';

    const offset = (page - 1) * limit;

    const filters: SQL[] = [];
    if (search) {
      const pattern = `%${search.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
      filters.push(or(ilike(clients.name, pattern), ilike(clients.email, pattern), ilike(clients.phone, pattern))!);
    }
    if (preferredContact) filters.push(eq(clients.preferred_contact, preferredContact));
    const where = filters.length ? sql.join(filters, sql` and `) : undefined;

    // Sort only by a real column; nulls last either way (as before)
    const columns = getTableColumns(clients);
    const sortColumn = columns[sortBy as keyof typeof columns] ?? clients.last_order_date;
    const orderBy = sortOrder === 'asc' ? sql`${sortColumn} asc nulls last` : sql`${sortColumn} desc nulls last`;

    const [rows, [{ total }]] = await Promise.all([
      db.select().from(clients).where(where).orderBy(orderBy).limit(limit).offset(offset),
      db.select({ total: count() }).from(clients).where(where),
    ]);
    const mappedClients = rows.map(toClientView);

    return NextResponse.json({
      success: true,
      clients: mappedClients,
      pagination: {
        page,
        limit,
        total: total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error in GET /api/admin/clients:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/clients
 * Create a new client manually
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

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
    } = body;

    // Validate required fields
    if (!name || name.trim() === '') {
      return NextResponse.json(
        { success: false, error: 'Name is required' },
        { status: 400 }
      );
    }

    // Contact methods are now optional - no validation required

    const newClient: typeof clients.$inferInsert = {
      name: name.trim(),
      email: email?.trim() || null,
      phone: phone?.trim() || null,
      whatsapp: whatsapp?.trim() || phone?.trim() || null,
      instagram_handle: instagram_handle?.trim() || null,
      preferred_contact: preferred_contact || null,
      notes: notes?.trim() || null,
      client_type: client_type || 'individual',
      total_orders: 0,
      total_spent: 0,
      first_order_date: null,
      last_order_date: null,
    };

    let client;
    try {
      [client] = await db.insert(clients).values(newClient).returning();
    } catch (createError) {
      if (isUniqueViolation(createError)) {
        return NextResponse.json(
          { success: false, error: 'A client with this email or phone already exists' },
          { status: 409 }
        );
      }
      console.error('Error creating client:', createError);
      return NextResponse.json(
        { success: false, error: 'Failed to create client' },
        { status: 500 }
      );
    }
    const mappedClient = toClientView(client);

    return NextResponse.json(
      {
        success: true,
        message: 'Client created successfully',
        client: mappedClient,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error in POST /api/admin/clients:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
