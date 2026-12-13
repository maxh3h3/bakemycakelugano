import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, asc, count, desc, eq, getTableColumns, gte, lte, type SQL } from 'drizzle-orm';
import { db, financial_transactions } from '@/lib/db';

/**
 * GET /api/admin/transactions
 * List all financial transactions (both expenses and revenues)
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '500', 10);
    const type = searchParams.get('type') || ''; // 'revenue', 'expense', or '' for all
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const sortBy = searchParams.get('sortBy') || 'date';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    const offset = (page - 1) * limit;

    const filters: (SQL | undefined)[] = [
      type === 'revenue' || type === 'expense' ? eq(financial_transactions.type, type) : undefined,
      startDate ? gte(financial_transactions.date, startDate) : undefined,
      endDate ? lte(financial_transactions.date, endDate) : undefined,
    ];

    // Sort only by a real column
    const columns = getTableColumns(financial_transactions);
    const sortColumn = columns[sortBy as keyof typeof columns] ?? financial_transactions.date;
    const where = and(...filters);
    const [data, [{ total }]] = await Promise.all([
      db.select().from(financial_transactions).where(where)
        .orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn))
        .limit(limit).offset(offset),
      db.select({ total: count() }).from(financial_transactions).where(where),
    ]);

    return NextResponse.json({
      success: true,
      transactions: data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error in GET /api/admin/transactions:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
