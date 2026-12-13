// Row types for each table. Type-only: safe to import from client components.
import type * as tables from './schema';

export type ClientRow = typeof tables.clients.$inferSelect;
export type NewClientRow = typeof tables.clients.$inferInsert;
export type OrderRow = typeof tables.orders.$inferSelect;
export type NewOrderRow = typeof tables.orders.$inferInsert;
export type OrderItemRow = typeof tables.order_items.$inferSelect;
export type NewOrderItemRow = typeof tables.order_items.$inferInsert;
export type CheckoutAttemptRow = typeof tables.checkout_attempts.$inferSelect;
export type FinancialTransactionRow = typeof tables.financial_transactions.$inferSelect;
export type NewFinancialTransactionRow = typeof tables.financial_transactions.$inferInsert;
export type MeetingRow = typeof tables.meetings.$inferSelect;
export type OrderEmailRow = typeof tables.order_emails.$inferSelect;
export type B2bProspectRow = typeof tables.b2b_prospects.$inferSelect;
export type AcademyQuizResultRow = typeof tables.academy_quiz_results.$inferSelect;
