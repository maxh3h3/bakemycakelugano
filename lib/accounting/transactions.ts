/**
 * Financial Transactions Helper Module
 * 
 * Centralized functions for creating revenue and expense transactions.
 * This ensures consistency across the application.
 */

import { and, eq } from 'drizzle-orm';
import { db, financial_transactions } from '@/lib/db';

type NewTransaction = typeof financial_transactions.$inferInsert;

const orderRevenueFilter = (orderId: string) =>
  and(eq(financial_transactions.source_type, 'order'), eq(financial_transactions.source_id, orderId));

/** Insert one ledger row; failures come back as { success: false, error } like before. */
async function insertTransaction(row: NewTransaction, label: string) {
  try {
    const [data] = await db.insert(financial_transactions).values(row).returning();
    return { success: true as const, data };
  } catch (error) {
    console.error(`Error creating ${label}:`, error);
    return { success: false as const, error };
  }
}

interface CreateRevenueFromOrderParams {
  orderId: string;
  orderNumber: string | null;
  customerName: string;
  totalAmount: string;
  currency: string;
  clientId: string | null;
  paymentMethod: string | null;
  channel: string | null;
  createdAt: string;
}

interface CreateManualRevenueParams {
  date: string;
  amount: number;
  description: string;
  clientId?: string | null;
  paymentMethod?: string | null;
  channel?: string;
  createdByUserId?: string | null;
}

interface CreateExpenseParams {
  date: string;
  amount: number;
  category: string;
  description: string;
  receiptUrl?: string | null;
  createdByUserId?: string | null;
}

/**
 * Create a revenue transaction from a paid order
 * Called when an order payment is completed (Stripe, manual, etc.)
 */
export async function createRevenueFromOrder(params: CreateRevenueFromOrderParams) {
  const {
    orderId,
    orderNumber,
    customerName,
    totalAmount,
    currency,
    clientId,
    paymentMethod,
    channel,
    createdAt,
  } = params;

  // Check if transaction already exists for this order
  const [existing] = await db.select({ id: financial_transactions.id }).from(financial_transactions)
    .where(orderRevenueFilter(orderId)).limit(1);

  if (existing) {
    console.log(`Revenue transaction already exists for order ${orderId}`);
    return { success: true as const, data: existing, alreadyExists: true };
  }

  // Create revenue transaction
  const transaction: NewTransaction = {
    type: 'revenue',
    date: new Date(createdAt).toISOString().split('T')[0], // Extract date portion
    amount: Math.round(parseFloat(totalAmount) * 100) / 100,
    currency: currency || 'CHF',
    description: orderNumber 
      ? `Order #${orderNumber} - ${customerName}`
      : `Order - ${customerName}`,
    source_type: 'order',
    source_id: orderId,
    client_id: clientId,
    payment_method: paymentMethod,
    channel: channel || 'website',
    expense_category: null,
    receipt_url: null,
  };

  const result = await insertTransaction(transaction, 'revenue transaction');
  if (result.success) console.log(`✅ Revenue transaction created for order ${orderId}: ${totalAmount} ${currency}`);
  return result;
}

/**
 * Create a manual revenue entry (for bulk entries like Divoraa monthly totals)
 * Does NOT create an order - pure accounting entry
 */
export async function createManualRevenue(params: CreateManualRevenueParams) {
  const {
    date,
    amount,
    description,
    clientId = null,
    paymentMethod = null,
    channel = 'other',
    createdByUserId = null,
  } = params;

  const transaction: NewTransaction = {
    type: 'revenue',
    date,
    amount: Math.round(Number(amount) * 100) / 100,
    currency: 'CHF',
    description: description.trim(),
    source_type: 'manual',
    source_id: null,
    client_id: clientId,
    payment_method: paymentMethod,
    channel,
    expense_category: null,
    receipt_url: null,
    created_by_user_id: createdByUserId,
  };

  const result = await insertTransaction(transaction, 'manual revenue');
  if (result.success) console.log(`✅ Manual revenue created: ${amount} CHF - ${description}`);
  return result;
}

/**
 * Create an expense transaction
 * Used by the expense API and other expense recording flows
 */
export async function createExpense(params: CreateExpenseParams) {
  const {
    date,
    amount,
    category,
    description,
    receiptUrl = null,
    createdByUserId = null,
  } = params;

  const transaction: NewTransaction = {
    type: 'expense',
    date,
    amount: Math.round(Number(amount) * 100) / 100,
    currency: 'CHF',
    description: description.trim(),
    source_type: 'manual',
    source_id: null,
    client_id: null,
    payment_method: null,
    channel: null,
    expense_category: category,
    receipt_url: receiptUrl,
    created_by_user_id: createdByUserId,
  };

  const result = await insertTransaction(transaction, 'expense');
  if (result.success) console.log(`✅ Expense created: ${amount} CHF - ${category} - ${description}`);
  return result;
}

/**
 * Helper to check if a revenue transaction exists for an order
 */
export async function revenueExistsForOrder(orderId: string): Promise<boolean> {
  const [data] = await db.select({ id: financial_transactions.id }).from(financial_transactions)
    .where(orderRevenueFilter(orderId)).limit(1);
  return !!data;
}
