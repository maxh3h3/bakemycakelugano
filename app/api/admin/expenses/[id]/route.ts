import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, eq } from 'drizzle-orm';
import { db, financial_transactions } from '@/lib/db';

/**
 * PUT /api/admin/expenses/[id]
 * Update an existing expense
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const body = await request.json();
    const {
      date,
      category,
      amount,
      currency,
      description,
      receipt_url,
    } = body;

    // Validate required fields
    if (!date || !category || !amount || !description) {
      return NextResponse.json(
        { success: false, error: 'Date, category, amount, and description are required' },
        { status: 400 }
      );
    }

    // Validate amount is positive
    if (parseFloat(amount) <= 0) {
      return NextResponse.json(
        { success: false, error: 'Amount must be greater than 0' },
        { status: 400 }
      );
    }

    // Validate category
    const validCategories = ['ingredients', 'utilities', 'labor', 'supplies', 'marketing', 'rent', 'consumables', 'delivery', 'other'];
    if (!validCategories.includes(category)) {
      return NextResponse.json(
        { success: false, error: `Category must be one of: ${validCategories.join(', ')}` },
        { status: 400 }
      );
    }

    // Check if expense transaction exists
    const [existingTransaction] = await db.select({ id: financial_transactions.id }).from(financial_transactions)
      .where(and(eq(financial_transactions.id, id), eq(financial_transactions.type, 'expense')))
      .limit(1);

    if (!existingTransaction) {
      return NextResponse.json(
        { success: false, error: 'Expense not found' },
        { status: 404 }
      );
    }

    // Update expense transaction
    const updates: Partial<typeof financial_transactions.$inferInsert> = {
      date,
      amount: Math.round(parseFloat(amount) * 100) / 100,
      currency: currency || 'CHF',
      description: description.trim(),
      expense_category: category,
      receipt_url: receipt_url || null,
      updated_at: new Date().toISOString(),
    };

    const [transaction] = await db.update(financial_transactions).set(updates).where(eq(financial_transactions.id, id)).returning();

    // Transform back to Expense format for compatibility
    const expense = {
      id: transaction.id,
      date: transaction.date,
      category: transaction.expense_category,
      amount: transaction.amount,
      currency: transaction.currency,
      description: transaction.description,
      receiptUrl: transaction.receipt_url,
      createdByUserId: transaction.created_by_user_id,
      createdAt: transaction.created_at,
      updatedAt: transaction.updated_at,
    };

    return NextResponse.json({
      success: true,
      message: 'Expense updated successfully',
      expense,
    });
  } catch (error) {
    console.error('Error in PUT /api/admin/expenses/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/expenses/[id]
 * Delete an expense
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;

    // Check if expense transaction exists
    const [existingTransaction] = await db.select({ id: financial_transactions.id }).from(financial_transactions)
      .where(and(eq(financial_transactions.id, id), eq(financial_transactions.type, 'expense')))
      .limit(1);

    if (!existingTransaction) {
      return NextResponse.json(
        { success: false, error: 'Expense not found' },
        { status: 404 }
      );
    }

    // Delete expense transaction
    await db.delete(financial_transactions).where(eq(financial_transactions.id, id));

    return NextResponse.json({
      success: true,
      message: 'Expense deleted successfully',
    });
  } catch (error) {
    console.error('Error in DELETE /api/admin/expenses/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
