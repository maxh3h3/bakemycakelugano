-- ============================================
-- MIGRATION: Bake My Cake Academy quiz results
-- ============================================
-- One row per completed quiz with an email (the page /[locale]/academy/quiz).
-- The score is recomputed on the server from the raw answers; report holds the
-- full report as shown and emailed. Only the server (service role) reads or writes.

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
  resend_message_id TEXT
);

CREATE INDEX IF NOT EXISTS academy_quiz_results_created_idx ON academy_quiz_results (created_at DESC);
CREATE INDEX IF NOT EXISTS academy_quiz_results_email_idx ON academy_quiz_results (lower(email));

-- No public access: the API route uses the service role.
ALTER TABLE academy_quiz_results ENABLE ROW LEVEL SECURITY;
