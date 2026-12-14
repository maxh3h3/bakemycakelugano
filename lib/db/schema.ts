// Database schema (Railway Postgres). Keys are the column names (snake_case),
// so rows have exactly the shapes the UI expects.
// Generated from the live database with drizzle-kit introspect, then:
// numeric -> JS number, timestamptz -> ISO string "YYYY-MM-DDTHH:MM:SS.ffffff+00:00".
import { pgTable, index, uniqueIndex, check, uuid, text, date, integer, numeric, jsonb, unique, doublePrecision, foreignKey, boolean } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"
import { timestamptz } from "./types"
import type { DeliveryAddress, PriceListItem, StoredAttachment } from "./json-types"

export const clients = pgTable("clients", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	email: text(),
	phone: text(),
	whatsapp: text(),
	instagram_handle: text(),
	preferred_contact: text(),
	first_order_date: date(),
	last_order_date: date(),
	total_orders: integer().default(0),
	total_spent: numeric({ precision: 10, scale: 2, mode: 'number' }).default(0),
	notes: text(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	updated_at: timestamptz().default(sql`now()`).notNull(),
	client_type: text().default('individual'),
	tax_id: text(),
	price_list: jsonb().$type<PriceListItem[]>().default([]).notNull(),
	order_token: text(),
}, (table) => [
	index("clients_client_type_idx").using("btree", table.client_type.asc().nullsLast().op("text_ops")),
	index("clients_email_idx").using("btree", table.email.asc().nullsLast().op("text_ops")).where(sql`(email IS NOT NULL)`),
	uniqueIndex("clients_email_unique_idx").using("btree", sql`lower(email)`).where(sql`(email IS NOT NULL)`),
	index("clients_last_order_date_idx").using("btree", table.last_order_date.desc().nullsLast().op("date_ops")),
	index("clients_name_search_idx").using("gin", sql`to_tsvector('english'::regconfig, name)`),
	uniqueIndex("clients_order_token_key").using("btree", table.order_token.asc().nullsLast().op("text_ops")).where(sql`(order_token IS NOT NULL)`),
	index("clients_phone_idx").using("btree", table.phone.asc().nullsLast().op("text_ops")).where(sql`(phone IS NOT NULL)`),
	uniqueIndex("clients_phone_unique_idx").using("btree", table.phone.asc().nullsLast().op("text_ops")).where(sql`(phone IS NOT NULL)`),
	index("clients_preferred_contact_idx").using("btree", table.preferred_contact.asc().nullsLast().op("text_ops")),
	index("clients_total_orders_idx").using("btree", table.total_orders.desc().nullsFirst().op("int4_ops")),
	check("clients_client_type_check", sql`client_type = ANY (ARRAY['individual'::text, 'business'::text])`),
	check("clients_preferred_contact_check", sql`preferred_contact = ANY (ARRAY['email'::text, 'phone'::text, 'whatsapp'::text, 'instagram'::text])`),
]);

export const cake_configurations = pgTable("cake_configurations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	status: text().default('pending').notNull(),
	configuration: jsonb().notNull(),
	thumbnail_url: text(),
	estimated_price: numeric({ precision: 10, scale: 2, mode: 'number' }),
}, (table) => [
	index("cake_configurations_configuration_gin").using("gin", table.configuration.asc().nullsLast().op("jsonb_ops")),
	index("cake_configurations_created_at_idx").using("btree", table.created_at.desc().nullsFirst().op("timestamptz_ops")),
	check("cake_configurations_status_check", sql`status = ANY (ARRAY['pending'::text, 'reviewed'::text, 'ordered'::text, 'cancelled'::text])`),
]);

export const user_profiles = pgTable("user_profiles", {
	id: uuid().primaryKey().notNull(),
	role: text().default('STAFF').notNull(),
	full_name: text(),
	created_at: timestamptz().default(sql`now()`),
	updated_at: timestamptz().default(sql`now()`),
}, (table) => [
	index("idx_user_profiles_role").using("btree", table.role.asc().nullsLast().op("text_ops")),
	check("user_profiles_role_check", sql`role = ANY (ARRAY['OWNER'::text, 'STAFF'::text])`),
]);

export const b2b_prospects = pgTable("b2b_prospects", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	address: text(),
	reviews_count: integer(),
	status: text().default('new').notNull(),
	category: text(),
	phone: text(),
	website: text(),
	rating: numeric({ precision: 2, scale: 1, mode: 'number' }),
	lat: doublePrecision(),
	lng: doublePrecision(),
	place_id: text(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	updated_at: timestamptz().default(sql`now()`).notNull(),
	opening_hours: jsonb().$type<string[] | null>(),
}, (table) => [
	index("idx_b2b_prospects_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("idx_b2b_prospects_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	unique("b2b_prospects_place_id_key").on(table.place_id),
	check("b2b_prospects_status_check", sql`status = ANY (ARRAY['new'::text, 'contacted'::text, 'negotiating'::text, 'won'::text, 'lost'::text])`),
]);

export const meetings = pgTable("meetings", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	meeting_date: date().notNull(),
	meeting_time: text().notNull(),
	client_id: uuid(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	updated_at: timestamptz().default(sql`now()`).notNull(),
	reminder_sent_at: timestamptz(),
}, (table) => [
	index("idx_meetings_client").using("btree", table.client_id.asc().nullsLast().op("uuid_ops")),
	index("idx_meetings_date").using("btree", table.meeting_date.asc().nullsLast().op("date_ops")),
	index("idx_meetings_date_time").using("btree", table.meeting_date.asc().nullsLast().op("date_ops"), table.meeting_time.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.client_id],
			foreignColumns: [clients.id],
			name: "meetings_client_id_fkey"
		}).onDelete("cascade"),
]);

export const orders = pgTable("orders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	stripe_session_id: text(),
	stripe_payment_intent_id: text(),
	total_amount: numeric({ precision: 10, scale: 2, mode: 'number' }).notNull(),
	currency: text().default('CHF'),
	delivery_type: text(),
	customer_notes: text(),
	created_at: timestamptz().default(sql`now()`),
	updated_at: timestamptz().default(sql`now()`),
	order_number: text(),
	paid: boolean().default(false),
	payment_method: text(),
	channel: text().default('website'),
	created_by_user_id: uuid(),
	delivery_date: date(),
	delivery_time: text(),
	delivery_address: jsonb().$type<DeliveryAddress | null>(),
	client_id: uuid(),
	delivery_fee: numeric({ precision: 10, scale: 2, mode: 'number' }).default(0).notNull(),
	delivery_reminder_sent_at: timestamptz(),
}, (table) => [
	index("idx_orders_channel").using("btree", table.channel.asc().nullsLast().op("text_ops")),
	index("idx_orders_client_id").using("btree", table.client_id.asc().nullsLast().op("uuid_ops")),
	index("idx_orders_created_at").using("btree", table.created_at.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_orders_created_by").using("btree", table.created_by_user_id.asc().nullsLast().op("uuid_ops")),
	index("idx_orders_delivery_date").using("btree", table.delivery_date.asc().nullsLast().op("date_ops")),
	index("idx_orders_order_number").using("btree", table.order_number.asc().nullsLast().op("text_ops")),
	index("idx_orders_paid").using("btree", table.paid.asc().nullsLast().op("bool_ops")),
	index("idx_orders_stripe_session").using("btree", table.stripe_session_id.asc().nullsLast().op("text_ops")),
	index("orders_client_id_idx").using("btree", table.client_id.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.client_id],
			foreignColumns: [clients.id],
			name: "orders_client_id_fkey"
		}).onDelete("set null"),
	unique("orders_stripe_session_id_key").on(table.stripe_session_id),
	check("orders_channel_check", sql`channel = ANY (ARRAY['website'::text, 'whatsapp'::text, 'phone'::text, 'walk_in'::text, 'instagram'::text, 'email'::text, 'business_link'::text])`),
	check("orders_delivery_type_check", sql`delivery_type = ANY (ARRAY['pickup'::text, 'delivery'::text, 'immediate'::text])`),
	check("orders_payment_method_check", sql`payment_method = ANY (ARRAY['cash'::text, 'stripe'::text, 'twint'::text])`),
]);

export const checkout_attempts = pgTable("checkout_attempts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	stripe_session_id: text().notNull(),
	customer_email: text().notNull(),
	customer_name: text().notNull(),
	customer_phone: text(),
	cart_items: jsonb().notNull(),
	total_amount: numeric({ precision: 10, scale: 2, mode: 'number' }).notNull(),
	currency: text().default('CHF'),
	delivery_type: text(),
	delivery_fee: numeric({ precision: 10, scale: 2, mode: 'number' }).default(0),
	special_instructions: text(),
	locale: text().default('it'),
	converted: boolean().default(false),
	order_id: uuid(),
	converted_at: timestamptz(),
	created_at: timestamptz().default(sql`now()`),
	updated_at: timestamptz().default(sql`now()`),
	delivery_address: jsonb().$type<DeliveryAddress | null>(),
}, (table) => [
	index("idx_checkout_attempts_converted").using("btree", table.converted.asc().nullsLast().op("bool_ops")),
	index("idx_checkout_attempts_created_at").using("btree", table.created_at.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_checkout_attempts_customer_email").using("btree", table.customer_email.asc().nullsLast().op("text_ops")),
	index("idx_checkout_attempts_stripe_session").using("btree", table.stripe_session_id.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.order_id],
			foreignColumns: [orders.id],
			name: "checkout_attempts_order_id_fkey"
		}).onDelete("set null"),
	unique("checkout_attempts_stripe_session_id_key").on(table.stripe_session_id),
]);

export const order_items = pgTable("order_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	order_id: uuid(),
	product_id: text(),
	product_name: text().notNull(),
	quantity: integer().notNull(),
	unit_price: numeric({ precision: 10, scale: 2, mode: 'number' }).notNull(),
	subtotal: numeric({ precision: 10, scale: 2, mode: 'number' }).notNull(),
	created_at: timestamptz().default(sql`now()`),
	selected_flavour: text(),
	flavour_name: text(),
	production_status: text().default('new'),
	weight_kg: text(),
	diameter_cm: text(),
	product_category: text(),
	internal_decoration_notes: text(),
	staff_notes: text(),
	started_at: timestamptz(),
	completed_at: timestamptz(),
	updated_at: timestamptz().default(sql`now()`),
	delivery_date: date(),
	writing_on_cake: text(),
	order_number: text(),
	delivery_type: text(),
	product_image_urls: jsonb().$type<string[] | null>(),
	delivery_time: text(),
	customer_notes: text(),
}, (table) => [
	index("idx_order_items_category").using("btree", table.product_category.asc().nullsLast().op("text_ops")),
	index("idx_order_items_delivery_date").using("btree", table.delivery_date.asc().nullsLast().op("date_ops")),
	index("idx_order_items_delivery_order").using("btree", table.delivery_date.asc().nullsLast().op("date_ops"), table.order_number.asc().nullsLast().op("text_ops")),
	index("idx_order_items_delivery_type").using("btree", table.delivery_type.asc().nullsLast().op("text_ops")),
	index("idx_order_items_flavour").using("btree", table.selected_flavour.asc().nullsLast().op("text_ops")),
	index("idx_order_items_order_id").using("btree", table.order_id.asc().nullsLast().op("uuid_ops")),
	index("idx_order_items_order_number").using("btree", table.order_number.asc().nullsLast().op("text_ops")),
	index("idx_order_items_product_id").using("btree", table.product_id.asc().nullsLast().op("text_ops")),
	index("idx_order_items_production_status").using("btree", table.production_status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.order_id],
			foreignColumns: [orders.id],
			name: "order_items_order_id_fkey"
		}).onDelete("cascade"),
	check("order_items_product_category_check", sql`product_category = ANY (ARRAY['CAKES'::text, 'PASTRIES'::text, 'BREAD'::text, 'COOKIES'::text, 'CUSTOM'::text, 'OTHER'::text])`),
	check("order_items_production_status_check", sql`production_status = ANY (ARRAY['new'::text, 'in_progress'::text, 'baked'::text, 'creamed'::text, 'assembled'::text, 'decorated'::text])`),
	check("order_items_quantity_check", sql`quantity > 0`),
]);

export const financial_transactions = pgTable("financial_transactions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	date: date().notNull(),
	type: text().notNull(),
	amount: numeric({ precision: 10, scale: 2, mode: 'number' }).notNull(),
	currency: text().default('CHF').notNull(),
	description: text().notNull(),
	source_type: text().notNull(),
	source_id: uuid(),
	client_id: uuid(),
	payment_method: text(),
	channel: text(),
	expense_category: text(),
	receipt_url: text(),
	created_by_user_id: uuid(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	updated_at: timestamptz().default(sql`now()`).notNull(),
	stripe_refund_id: text(),
}, (table) => [
	index("financial_transactions_channel_idx").using("btree", table.channel.asc().nullsLast().op("text_ops")).where(sql`(type = 'revenue'::text)`),
	index("financial_transactions_client_id_idx").using("btree", table.client_id.asc().nullsLast().op("uuid_ops")),
	index("financial_transactions_date_idx").using("btree", table.date.desc().nullsFirst().op("date_ops")),
	index("financial_transactions_date_type_idx").using("btree", table.date.desc().nullsFirst().op("date_ops"), table.type.asc().nullsLast().op("date_ops")),
	index("financial_transactions_expense_category_idx").using("btree", table.expense_category.asc().nullsLast().op("text_ops")).where(sql`(type = 'expense'::text)`),
	index("financial_transactions_source_idx").using("btree", table.source_type.asc().nullsLast().op("text_ops"), table.source_id.asc().nullsLast().op("text_ops")),
	index("financial_transactions_type_idx").using("btree", table.type.asc().nullsLast().op("text_ops")),
	index("idx_financial_transactions_source").using("btree", table.source_type.asc().nullsLast().op("text_ops"), table.source_id.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.client_id],
			foreignColumns: [clients.id],
			name: "financial_transactions_client_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.source_id],
			foreignColumns: [orders.id],
			name: "financial_transactions_source_id_fkey"
		}).onDelete("cascade"),
	unique("financial_transactions_stripe_refund_id_key").on(table.stripe_refund_id),
	check("financial_transactions_amount_check", sql`amount > (0)::numeric`),
	check("financial_transactions_expense_category_check", sql`(expense_category IS NULL) OR (expense_category = ANY (ARRAY['ingredients'::text, 'utilities'::text, 'labor'::text, 'supplies'::text, 'marketing'::text, 'rent'::text, 'consumables'::text, 'packaging'::text, 'delivery'::text, 'other'::text, 'refund'::text]))`),
	check("financial_transactions_source_type_check", sql`source_type = ANY (ARRAY['order'::text, 'manual'::text, 'recurring'::text, 'refund'::text])`),
	check("financial_transactions_type_check", sql`type = ANY (ARRAY['revenue'::text, 'expense'::text])`),
]);

export const order_emails = pgTable("order_emails", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	order_id: uuid(),
	direction: text().$type<'inbound' | 'outbound'>().notNull(),
	from_email: text().notNull(),
	to_email: text().notNull(),
	subject: text(),
	body_text: text(),
	body_html: text(),
	message_id: text(),
	in_reply_to: text(),
	resend_id: text(),
	created_at: timestamptz().default(sql`now()`),
	email_date: timestamptz(),
	attachments: jsonb().$type<StoredAttachment[] | null>().default([]),
	hidden_at: timestamptz(),
}, (table) => [
	index("idx_order_emails_created_at").using("btree", table.created_at.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_order_emails_direction").using("btree", table.direction.asc().nullsLast().op("text_ops")),
	index("idx_order_emails_email_date").using("btree", table.email_date.asc().nullsLast().op("timestamptz_ops")),
	index("idx_order_emails_message_id").using("btree", table.message_id.asc().nullsLast().op("text_ops")),
	index("idx_order_emails_order_id").using("btree", table.order_id.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.order_id],
			foreignColumns: [orders.id],
			name: "order_emails_order_id_fkey"
		}).onDelete("set null"),
	unique("order_emails_message_id_key").on(table.message_id),
	check("order_emails_direction_check", sql`direction = ANY (ARRAY['inbound'::text, 'outbound'::text])`),
]);

export const academy_quiz_results = pgTable("academy_quiz_results", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	email: text().notNull(),
	marketing_consent: boolean().default(false).notNull(),
	privacy_ack_at: timestamptz().notNull(),
	privacy_notice_version: text().notNull(),
	quiz_version: text().notNull(),
	answers: jsonb().notNull(),
	score: integer().notNull(),
	level: text().notNull(),
	profile: text().notNull(),
	goal: text().notNull(),
	country: text().notNull(),
	weakest_area: text().notNull(),
	lead_qualification: text().notNull(),
	report: jsonb().notNull(),
	seconds_taken: integer(),
	tracking: jsonb().default({}).notNull(),
	locale: text(),
	email_status: text().default('pending').notNull(),
	email_error: text(),
	resend_message_id: text(),
	visit_id: uuid(),
}, (table) => [
	index("academy_quiz_results_created_idx").using("btree", table.created_at.desc().nullsFirst().op("timestamptz_ops")),
	index("academy_quiz_results_email_idx").using("btree", sql`lower(email)`),
	check("academy_quiz_results_score_check", sql`score >= 0 AND score <= 10`),
	check("academy_quiz_results_lead_qualification_check", sql`lead_qualification = ANY (ARRAY['High'::text, 'Medium'::text, 'Low'::text])`),
	check("academy_quiz_results_email_status_check", sql`email_status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text, 'skipped'::text])`),
]);

// Anonymous quiz funnel: one row per step a visit reaches (no email, no cookie; the visit id is a
// random id kept on the device). Read by /admin/academy.
export const academy_quiz_events = pgTable("academy_quiz_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	created_at: timestamptz().default(sql`now()`).notNull(),
	visit_id: uuid().notNull(),
	event: text().notNull(),
	step: integer(),
	question_id: text(),
	ms: integer(),
	quiz_version: text().notNull(),
	source: text(),
	campaign: text(),
}, (table) => [
	index("academy_quiz_events_created_idx").using("btree", table.created_at.desc().nullsFirst().op("timestamptz_ops")),
	index("academy_quiz_events_visit_idx").using("btree", table.visit_id.asc().nullsLast().op("uuid_ops")),
	check("academy_quiz_events_event_check", sql`event = ANY (ARRAY['landing'::text, 'start'::text, 'question'::text, 'email_view'::text, 'submit'::text])`),
]);
