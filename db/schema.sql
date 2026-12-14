-- The whole database schema (Railway Postgres). Run once on an empty database.
-- Keep it in step with lib/db/schema.ts: every schema change goes in both (see db/README.md).

-- extensions

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- types

-- sequences

-- functions

CREATE OR REPLACE FUNCTION public.advance_new_to_in_progress()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE order_items
  SET production_status = 'in_progress', updated_at = NOW()
  WHERE production_status = 'new'
    AND created_at < NOW() - INTERVAL '24 hours';

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RAISE NOTICE 'advance_new_to_in_progress: % order items advanced from new to in_progress', updated_count;
  RETURN updated_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.recalculate_client_stats(p_client_id uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_total_orders INTEGER;
  v_total_spent NUMERIC(10, 2);
  v_first_order_date DATE;
  v_last_order_date DATE;
BEGIN
  -- Calculate stats from orders
  SELECT 
    COUNT(*)::INTEGER,
    COALESCE(SUM(total_amount), 0),
    MIN(created_at::DATE),
    MAX(created_at::DATE)
  INTO 
    v_total_orders,
    v_total_spent,
    v_first_order_date,
    v_last_order_date
  FROM orders
  WHERE client_id = p_client_id;
  
  -- Update client record
  UPDATE clients
  SET 
    total_orders = v_total_orders,
    total_spent = v_total_spent,
    first_order_date = v_first_order_date,
    last_order_date = v_last_order_date,
    updated_at = NOW()
  WHERE id = p_client_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_client_stats_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- Handle INSERT and UPDATE
  IF (TG_OP = 'INSERT' OR TG_OP = 'UPDATE') THEN
    IF NEW.client_id IS NOT NULL THEN
      PERFORM recalculate_client_stats(NEW.client_id);
    END IF;
    
    -- If client_id changed, update old client too
    IF (TG_OP = 'UPDATE' AND OLD.client_id IS NOT NULL AND OLD.client_id != NEW.client_id) THEN
      PERFORM recalculate_client_stats(OLD.client_id);
    END IF;
  END IF;
  
  -- Handle DELETE
  IF (TG_OP = 'DELETE') THEN
    IF OLD.client_id IS NOT NULL THEN
      PERFORM recalculate_client_stats(OLD.client_id);
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_clients_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_expenses_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_financial_transactions_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$
;

-- tables

CREATE TABLE public.b2b_prospects (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  address text,
  reviews_count integer,
  status text DEFAULT 'new'::text NOT NULL,
  category text,
  phone text,
  website text,
  rating numeric(2,1),
  lat double precision,
  lng double precision,
  place_id text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  opening_hours jsonb
);

CREATE TABLE public.cake_configurations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  status text DEFAULT 'pending'::text NOT NULL,
  configuration jsonb NOT NULL,
  thumbnail_url text,
  estimated_price numeric(10,2)
);

CREATE TABLE public.checkout_attempts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  stripe_session_id text NOT NULL,
  customer_email text NOT NULL,
  customer_name text NOT NULL,
  customer_phone text,
  cart_items jsonb NOT NULL,
  total_amount numeric(10,2) NOT NULL,
  currency text DEFAULT 'CHF'::text,
  delivery_type text,
  delivery_fee numeric(10,2) DEFAULT 0,
  special_instructions text,
  locale text DEFAULT 'it'::text,
  converted boolean DEFAULT false,
  order_id uuid,
  converted_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  delivery_address jsonb
);

CREATE TABLE public.clients (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  email text,
  phone text,
  whatsapp text,
  instagram_handle text,
  preferred_contact text,
  first_order_date date,
  last_order_date date,
  total_orders integer DEFAULT 0,
  total_spent numeric(10,2) DEFAULT 0,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  client_type text DEFAULT 'individual'::text,
  tax_id text,
  price_list jsonb DEFAULT '[]'::jsonb NOT NULL,
  order_token text
);

CREATE TABLE public.financial_transactions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  date date NOT NULL,
  type text NOT NULL,
  amount numeric(10,2) NOT NULL,
  currency text DEFAULT 'CHF'::text NOT NULL,
  description text NOT NULL,
  source_type text NOT NULL,
  source_id uuid,
  client_id uuid,
  payment_method text,
  channel text,
  expense_category text,
  receipt_url text,
  created_by_user_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  stripe_refund_id text
);

CREATE TABLE public.meetings (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  meeting_date date NOT NULL,
  meeting_time text NOT NULL,
  client_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  reminder_sent_at timestamp with time zone
);

CREATE TABLE public.order_emails (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  order_id uuid,
  direction text NOT NULL,
  from_email text NOT NULL,
  to_email text NOT NULL,
  subject text,
  body_text text,
  body_html text,
  message_id text,
  in_reply_to text,
  resend_id text,
  created_at timestamp with time zone DEFAULT now(),
  email_date timestamp with time zone,
  attachments jsonb DEFAULT '[]'::jsonb,
  hidden_at timestamp with time zone
);

CREATE TABLE public.order_items (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  order_id uuid,
  product_id text,
  product_name text NOT NULL,
  quantity integer NOT NULL,
  unit_price numeric(10,2) NOT NULL,
  subtotal numeric(10,2) NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  selected_flavour text,
  flavour_name text,
  production_status text DEFAULT 'new'::text,
  weight_kg text,
  diameter_cm text,
  product_category text,
  internal_decoration_notes text,
  staff_notes text,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  updated_at timestamp with time zone DEFAULT now(),
  delivery_date date,
  writing_on_cake text,
  order_number text,
  delivery_type text,
  product_image_urls jsonb,
  delivery_time text,
  customer_notes text
);

CREATE TABLE public.orders (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  stripe_session_id text,
  stripe_payment_intent_id text,
  total_amount numeric(10,2) NOT NULL,
  currency text DEFAULT 'CHF'::text,
  delivery_type text,
  customer_notes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  order_number text,
  paid boolean DEFAULT false,
  payment_method text,
  channel text DEFAULT 'website'::text,
  created_by_user_id uuid,
  delivery_date date,
  delivery_time text,
  delivery_address jsonb,
  client_id uuid,
  delivery_fee numeric(10,2) DEFAULT 0 NOT NULL,
  delivery_reminder_sent_at timestamp with time zone
);

CREATE TABLE public.user_profiles (
  id uuid NOT NULL,
  role text DEFAULT 'STAFF'::text NOT NULL,
  full_name text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- constraints

ALTER TABLE public.b2b_prospects ADD CONSTRAINT b2b_prospects_pkey PRIMARY KEY (id);
ALTER TABLE public.cake_configurations ADD CONSTRAINT cake_configurations_pkey PRIMARY KEY (id);
ALTER TABLE public.checkout_attempts ADD CONSTRAINT checkout_attempts_pkey PRIMARY KEY (id);
ALTER TABLE public.clients ADD CONSTRAINT clients_pkey PRIMARY KEY (id);
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_pkey PRIMARY KEY (id);
ALTER TABLE public.meetings ADD CONSTRAINT meetings_pkey PRIMARY KEY (id);
ALTER TABLE public.order_emails ADD CONSTRAINT order_emails_pkey PRIMARY KEY (id);
ALTER TABLE public.order_items ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);
ALTER TABLE public.orders ADD CONSTRAINT orders_pkey PRIMARY KEY (id);
ALTER TABLE public.user_profiles ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.b2b_prospects ADD CONSTRAINT b2b_prospects_place_id_key UNIQUE (place_id);
ALTER TABLE public.checkout_attempts ADD CONSTRAINT checkout_attempts_stripe_session_id_key UNIQUE (stripe_session_id);
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_stripe_refund_id_key UNIQUE (stripe_refund_id);
ALTER TABLE public.order_emails ADD CONSTRAINT order_emails_message_id_key UNIQUE (message_id);
ALTER TABLE public.orders ADD CONSTRAINT orders_stripe_session_id_key UNIQUE (stripe_session_id);
ALTER TABLE public.b2b_prospects ADD CONSTRAINT b2b_prospects_status_check CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'negotiating'::text, 'won'::text, 'lost'::text])));
ALTER TABLE public.cake_configurations ADD CONSTRAINT cake_configurations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'reviewed'::text, 'ordered'::text, 'cancelled'::text])));
ALTER TABLE public.clients ADD CONSTRAINT clients_client_type_check CHECK ((client_type = ANY (ARRAY['individual'::text, 'business'::text])));
ALTER TABLE public.clients ADD CONSTRAINT clients_preferred_contact_check CHECK ((preferred_contact = ANY (ARRAY['email'::text, 'phone'::text, 'whatsapp'::text, 'instagram'::text])));
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_amount_check CHECK ((amount > (0)::numeric));
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_expense_category_check CHECK (((expense_category IS NULL) OR (expense_category = ANY (ARRAY['ingredients'::text, 'utilities'::text, 'labor'::text, 'supplies'::text, 'marketing'::text, 'rent'::text, 'consumables'::text, 'packaging'::text, 'delivery'::text, 'other'::text, 'refund'::text]))));
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_source_type_check CHECK ((source_type = ANY (ARRAY['order'::text, 'manual'::text, 'recurring'::text, 'refund'::text])));
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_type_check CHECK ((type = ANY (ARRAY['revenue'::text, 'expense'::text])));
ALTER TABLE public.order_emails ADD CONSTRAINT order_emails_direction_check CHECK ((direction = ANY (ARRAY['inbound'::text, 'outbound'::text])));
ALTER TABLE public.order_items ADD CONSTRAINT order_items_product_category_check CHECK ((product_category = ANY (ARRAY['CAKES'::text, 'PASTRIES'::text, 'BREAD'::text, 'COOKIES'::text, 'CUSTOM'::text, 'OTHER'::text])));
ALTER TABLE public.order_items ADD CONSTRAINT order_items_production_status_check CHECK ((production_status = ANY (ARRAY['new'::text, 'in_progress'::text, 'baked'::text, 'creamed'::text, 'assembled'::text, 'decorated'::text])));
ALTER TABLE public.order_items ADD CONSTRAINT order_items_quantity_check CHECK ((quantity > 0));
ALTER TABLE public.orders ADD CONSTRAINT orders_channel_check CHECK ((channel = ANY (ARRAY['website'::text, 'whatsapp'::text, 'phone'::text, 'walk_in'::text, 'instagram'::text, 'email'::text, 'business_link'::text])));
ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_type_check CHECK ((delivery_type = ANY (ARRAY['pickup'::text, 'delivery'::text, 'immediate'::text])));
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_method_check CHECK ((payment_method = ANY (ARRAY['cash'::text, 'stripe'::text, 'twint'::text])));
ALTER TABLE public.user_profiles ADD CONSTRAINT user_profiles_role_check CHECK ((role = ANY (ARRAY['OWNER'::text, 'STAFF'::text])));
ALTER TABLE public.checkout_attempts ADD CONSTRAINT checkout_attempts_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL;
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;
ALTER TABLE public.financial_transactions ADD CONSTRAINT financial_transactions_source_id_fkey FOREIGN KEY (source_id) REFERENCES orders(id) ON DELETE CASCADE;
ALTER TABLE public.meetings ADD CONSTRAINT meetings_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
ALTER TABLE public.order_emails ADD CONSTRAINT order_emails_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL;
ALTER TABLE public.order_items ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
ALTER TABLE public.orders ADD CONSTRAINT orders_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;

-- indexes

CREATE INDEX idx_b2b_prospects_category ON public.b2b_prospects USING btree (category);
CREATE INDEX idx_b2b_prospects_status ON public.b2b_prospects USING btree (status);
CREATE INDEX cake_configurations_configuration_gin ON public.cake_configurations USING gin (configuration);
CREATE INDEX cake_configurations_created_at_idx ON public.cake_configurations USING btree (created_at DESC);
CREATE INDEX idx_checkout_attempts_converted ON public.checkout_attempts USING btree (converted);
CREATE INDEX idx_checkout_attempts_created_at ON public.checkout_attempts USING btree (created_at DESC);
CREATE INDEX idx_checkout_attempts_customer_email ON public.checkout_attempts USING btree (customer_email);
CREATE INDEX idx_checkout_attempts_stripe_session ON public.checkout_attempts USING btree (stripe_session_id);
CREATE INDEX clients_client_type_idx ON public.clients USING btree (client_type);
CREATE INDEX clients_email_idx ON public.clients USING btree (email) WHERE (email IS NOT NULL);
CREATE UNIQUE INDEX clients_email_unique_idx ON public.clients USING btree (lower(email)) WHERE (email IS NOT NULL);
CREATE INDEX clients_last_order_date_idx ON public.clients USING btree (last_order_date DESC NULLS LAST);
CREATE INDEX clients_name_search_idx ON public.clients USING gin (to_tsvector('english'::regconfig, name));
CREATE UNIQUE INDEX clients_order_token_key ON public.clients USING btree (order_token) WHERE (order_token IS NOT NULL);
CREATE INDEX clients_phone_idx ON public.clients USING btree (phone) WHERE (phone IS NOT NULL);
CREATE UNIQUE INDEX clients_phone_unique_idx ON public.clients USING btree (phone) WHERE (phone IS NOT NULL);
CREATE INDEX clients_preferred_contact_idx ON public.clients USING btree (preferred_contact);
CREATE INDEX clients_total_orders_idx ON public.clients USING btree (total_orders DESC);
CREATE INDEX financial_transactions_channel_idx ON public.financial_transactions USING btree (channel) WHERE (type = 'revenue'::text);
CREATE INDEX financial_transactions_client_id_idx ON public.financial_transactions USING btree (client_id);
CREATE INDEX financial_transactions_date_idx ON public.financial_transactions USING btree (date DESC);
CREATE INDEX financial_transactions_date_type_idx ON public.financial_transactions USING btree (date DESC, type);
CREATE INDEX financial_transactions_expense_category_idx ON public.financial_transactions USING btree (expense_category) WHERE (type = 'expense'::text);
CREATE INDEX financial_transactions_source_idx ON public.financial_transactions USING btree (source_type, source_id);
CREATE INDEX financial_transactions_type_idx ON public.financial_transactions USING btree (type);
CREATE INDEX idx_financial_transactions_source ON public.financial_transactions USING btree (source_type, source_id);
CREATE INDEX idx_meetings_client ON public.meetings USING btree (client_id);
CREATE INDEX idx_meetings_date ON public.meetings USING btree (meeting_date);
CREATE INDEX idx_meetings_date_time ON public.meetings USING btree (meeting_date, meeting_time);
CREATE INDEX idx_order_emails_created_at ON public.order_emails USING btree (created_at DESC);
CREATE INDEX idx_order_emails_direction ON public.order_emails USING btree (direction);
CREATE INDEX idx_order_emails_email_date ON public.order_emails USING btree (email_date);
CREATE INDEX idx_order_emails_message_id ON public.order_emails USING btree (message_id);
CREATE INDEX idx_order_emails_order_id ON public.order_emails USING btree (order_id);
CREATE INDEX idx_order_items_category ON public.order_items USING btree (product_category);
CREATE INDEX idx_order_items_delivery_date ON public.order_items USING btree (delivery_date);
CREATE INDEX idx_order_items_delivery_order ON public.order_items USING btree (delivery_date, order_number);
CREATE INDEX idx_order_items_delivery_type ON public.order_items USING btree (delivery_type);
CREATE INDEX idx_order_items_flavour ON public.order_items USING btree (selected_flavour);
CREATE INDEX idx_order_items_order_id ON public.order_items USING btree (order_id);
CREATE INDEX idx_order_items_order_number ON public.order_items USING btree (order_number);
CREATE INDEX idx_order_items_product_id ON public.order_items USING btree (product_id);
CREATE INDEX idx_order_items_production_status ON public.order_items USING btree (production_status);
CREATE INDEX idx_orders_channel ON public.orders USING btree (channel);
CREATE INDEX idx_orders_client_id ON public.orders USING btree (client_id);
CREATE INDEX idx_orders_created_at ON public.orders USING btree (created_at DESC);
CREATE INDEX idx_orders_created_by ON public.orders USING btree (created_by_user_id);
CREATE INDEX idx_orders_delivery_date ON public.orders USING btree (delivery_date);
CREATE INDEX idx_orders_order_number ON public.orders USING btree (order_number);
CREATE INDEX idx_orders_paid ON public.orders USING btree (paid);
CREATE INDEX idx_orders_stripe_session ON public.orders USING btree (stripe_session_id);
CREATE INDEX orders_client_id_idx ON public.orders USING btree (client_id);
CREATE INDEX idx_user_profiles_role ON public.user_profiles USING btree (role);

-- triggers

CREATE TRIGGER update_checkout_attempts_updated_at BEFORE UPDATE ON public.checkout_attempts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER clients_updated_at_trigger BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION update_clients_updated_at();
CREATE TRIGGER financial_transactions_updated_at_trigger BEFORE UPDATE ON public.financial_transactions FOR EACH ROW EXECUTE FUNCTION update_financial_transactions_updated_at();
CREATE TRIGGER orders_update_client_stats AFTER INSERT OR DELETE OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION update_client_stats_trigger();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- views

-- academy quiz
CREATE TABLE IF NOT EXISTS academy_quiz_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  email TEXT NOT NULL,
  marketing_consent BOOLEAN NOT NULL DEFAULT false,
  privacy_ack_at TIMESTAMPTZ NOT NULL,
  privacy_notice_version TEXT NOT NULL,
  quiz_version TEXT NOT NULL,
  answers JSONB NOT NULL,
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 10),
  level TEXT NOT NULL,
  profile TEXT NOT NULL,
  goal TEXT NOT NULL,
  country TEXT NOT NULL,
  weakest_area TEXT NOT NULL,
  lead_qualification TEXT NOT NULL CHECK (lead_qualification IN ('High', 'Medium', 'Low')),
  report JSONB NOT NULL,
  seconds_taken INTEGER,
  tracking JSONB NOT NULL DEFAULT '{}'::jsonb,
  locale TEXT,
  email_status TEXT NOT NULL DEFAULT 'pending' CHECK (email_status IN ('pending', 'sent', 'failed', 'skipped')),
  email_error TEXT,
  resend_message_id TEXT,
  visit_id UUID
);

CREATE INDEX IF NOT EXISTS academy_quiz_results_created_idx ON academy_quiz_results (created_at DESC);
CREATE INDEX IF NOT EXISTS academy_quiz_results_email_idx ON academy_quiz_results (lower(email));

-- Anonymous quiz funnel: one row per step a visit reaches. Read by /admin/academy.
CREATE TABLE IF NOT EXISTS academy_quiz_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  visit_id UUID NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('landing', 'start', 'question', 'email_view', 'submit')),
  step INTEGER,
  question_id TEXT,
  ms INTEGER,
  quiz_version TEXT NOT NULL,
  source TEXT,
  campaign TEXT
);

CREATE INDEX IF NOT EXISTS academy_quiz_events_created_idx ON academy_quiz_events (created_at DESC);
CREATE INDEX IF NOT EXISTS academy_quiz_events_visit_idx ON academy_quiz_events (visit_id);
