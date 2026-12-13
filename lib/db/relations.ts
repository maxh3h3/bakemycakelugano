// Relation names match the nested keys supabase-js returned (clients, orders, order_items).
import { relations } from "drizzle-orm/relations";
import { clients, meetings, orders, checkout_attempts, order_items, financial_transactions, order_emails } from "./schema";

export const meetingsRelations = relations(meetings, ({one}) => ({
	clients: one(clients, {
		fields: [meetings.client_id],
		references: [clients.id]
	}),
}));

export const clientsRelations = relations(clients, ({many}) => ({
	meetings: many(meetings),
	orders: many(orders),
	financial_transactions: many(financial_transactions),
}));

export const ordersRelations = relations(orders, ({one, many}) => ({
	clients: one(clients, {
		fields: [orders.client_id],
		references: [clients.id]
	}),
	checkout_attempts: many(checkout_attempts),
	order_items: many(order_items),
	financial_transactions: many(financial_transactions),
	order_emails: many(order_emails),
}));

export const checkout_attemptsRelations = relations(checkout_attempts, ({one}) => ({
	orders: one(orders, {
		fields: [checkout_attempts.order_id],
		references: [orders.id]
	}),
}));

export const order_itemsRelations = relations(order_items, ({one}) => ({
	orders: one(orders, {
		fields: [order_items.order_id],
		references: [orders.id]
	}),
}));

export const financial_transactionsRelations = relations(financial_transactions, ({one}) => ({
	clients: one(clients, {
		fields: [financial_transactions.client_id],
		references: [clients.id]
	}),
	orders: one(orders, {
		fields: [financial_transactions.source_id],
		references: [orders.id]
	}),
}));

export const order_emailsRelations = relations(order_emails, ({one}) => ({
	orders: one(orders, {
		fields: [order_emails.order_id],
		references: [orders.id]
	}),
}));
