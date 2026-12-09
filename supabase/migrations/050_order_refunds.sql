-- ============================================
-- MIGRATION: Refunds in the ledger
-- ============================================
-- A refund is its own expense row (category 'refund', source_type 'refund',
-- source_id = the order). The order's revenue row stays as it was, so the
-- books read "sale + refund" instead of a silently changed sale.
-- stripe_refund_id dedups the admin button against the Stripe webhook
-- (charge.refunded), which may arrive first.

ALTER TABLE financial_transactions
  DROP CONSTRAINT IF EXISTS financial_transactions_source_type_check;
ALTER TABLE financial_transactions
  ADD CONSTRAINT financial_transactions_source_type_check
  CHECK (source_type IN ('order', 'manual', 'recurring', 'refund'));

ALTER TABLE financial_transactions
  DROP CONSTRAINT IF EXISTS financial_transactions_expense_category_check;
ALTER TABLE financial_transactions
  ADD CONSTRAINT financial_transactions_expense_category_check
  CHECK (
    expense_category IS NULL OR
    expense_category IN (
      'ingredients', 'utilities', 'labor', 'supplies',
      'marketing', 'rent', 'consumables', 'packaging', 'delivery', 'other',
      'refund'
    )
  );

ALTER TABLE financial_transactions
  ADD COLUMN IF NOT EXISTS stripe_refund_id TEXT UNIQUE;

COMMENT ON COLUMN financial_transactions.stripe_refund_id IS
  'Stripe refund id (re_...) for refund rows paid back through Stripe; null for cash/TWINT refunds';
