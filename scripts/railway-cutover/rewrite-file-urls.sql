-- Cutover: Supabase storage public URLs -> app file addresses (/api/files/<bucket>/<path>).
-- R2 keys keep the Supabase layout: <bucket>/<path>. Run once, inside one transaction.
BEGIN;
UPDATE order_items
SET product_image_urls = replace(product_image_urls::text,
      'https://xzbdbssysodzecebvtjv.supabase.co/storage/v1/object/public/', '/api/files/')::jsonb
WHERE product_image_urls::text LIKE '%supabase.co/storage/v1/object/public/%';

UPDATE order_emails
SET attachments = replace(attachments::text,
      'https://xzbdbssysodzecebvtjv.supabase.co/storage/v1/object/public/', '/api/files/')::jsonb
WHERE attachments::text LIKE '%supabase.co/storage/v1/object/public/%';

-- Nothing may point at Supabase afterwards
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM order_items WHERE product_image_urls::text LIKE '%supabase.co%')
     OR EXISTS (SELECT 1 FROM order_emails WHERE attachments::text LIKE '%supabase.co%')
     OR EXISTS (SELECT 1 FROM financial_transactions WHERE receipt_url LIKE '%supabase.co%')
     OR EXISTS (SELECT 1 FROM cake_configurations WHERE thumbnail_url LIKE '%supabase.co%') THEN
    RAISE EXCEPTION 'supabase.co links left after rewrite';
  END IF;
END $$;
COMMIT;
