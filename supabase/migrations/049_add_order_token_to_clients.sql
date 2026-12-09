-- ============================================
-- ADD ORDER TOKEN TO CLIENTS
-- ============================================
-- Business clients order from a private page: /b/<order_token>.
-- The page shows their price list (clients.price_list) and their past orders,
-- and creates unpaid delivery orders straight into production.
--
-- The token is the only key: random, 24 url-safe characters (144 bits), made
-- from the client card. Replacing it kills the old link. NULL = no link.

ALTER TABLE clients
ADD COLUMN IF NOT EXISTS order_token TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS clients_order_token_key
  ON clients (order_token)
  WHERE order_token IS NOT NULL;

COMMENT ON COLUMN clients.order_token IS
  'Secret for the business order page /b/<order_token>. NULL = no link. Replaced from the client card.';

-- Orders placed from that page carry channel 'business_link'.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_channel_check;
ALTER TABLE orders ADD CONSTRAINT orders_channel_check
  CHECK (channel IN ('website', 'whatsapp', 'phone', 'walk_in', 'instagram', 'email', 'business_link'));

-- ============================================
-- MIGRATION COMPLETE ✅
-- ============================================
