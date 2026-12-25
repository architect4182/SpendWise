-- SpendWise Supabase Schema & Row Level Security (RLS)
-- Run this SQL in your Supabase Dashboard -> SQL Editor.

-- Enable UUID generation if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
  color TEXT NOT NULL DEFAULT '#64748B',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (name, type)
);

-- 2. Transactions Table
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
  transaction_date DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions (transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON public.transactions (category_id);

-- 3. App Settings Table (single-row personal config)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  currency TEXT NOT NULL DEFAULT 'INR',
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  auto_salary_enabled BOOLEAN NOT NULL DEFAULT false,
  auto_salary_amount NUMERIC(12, 2) NOT NULL DEFAULT 35000 CHECK (auto_salary_amount >= 0),
  auto_salary_category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  credit_card_limit NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (credit_card_limit >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Calendar Events Table (recurring SIPs & deposits)
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  tag TEXT NOT NULL CHECK (char_length(trim(tag)) > 0),
  day INTEGER NOT NULL CHECK (day >= 1 AND day <= 31),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  color TEXT NOT NULL DEFAULT '#111827',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Table Privileges & Row Level Security (RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.categories, public.transactions, public.calendar_events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.app_settings TO anon, authenticated;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

-- Note: SpendWise is configured as a private personal tracker without user login.
-- For personal single-user projects using the anon/publishable key, these policies
-- allow CRUD operations while enforcing database-level CHECK constraints above.
-- If you later add Supabase Auth, replace `true` with `auth.uid() = user_id`.

DROP POLICY IF EXISTS "Allow read categories" ON public.categories;
CREATE POLICY "Allow read categories"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow insert categories" ON public.categories;
CREATE POLICY "Allow insert categories"
  ON public.categories FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(name)) > 0 AND type IN ('INCOME', 'EXPENSE'));

DROP POLICY IF EXISTS "Allow update categories" ON public.categories;
CREATE POLICY "Allow update categories"
  ON public.categories FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(name)) > 0 AND type IN ('INCOME', 'EXPENSE'));

DROP POLICY IF EXISTS "Allow delete categories" ON public.categories;
CREATE POLICY "Allow delete categories"
  ON public.categories FOR DELETE
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow read transactions" ON public.transactions;
CREATE POLICY "Allow read transactions"
  ON public.transactions FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow insert transactions" ON public.transactions;
CREATE POLICY "Allow insert transactions"
  ON public.transactions FOR INSERT
  TO anon, authenticated
  WITH CHECK (amount > 0 AND char_length(trim(title)) > 0 AND type IN ('INCOME', 'EXPENSE'));

DROP POLICY IF EXISTS "Allow update transactions" ON public.transactions;
CREATE POLICY "Allow update transactions"
  ON public.transactions FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (amount > 0 AND char_length(trim(title)) > 0 AND type IN ('INCOME', 'EXPENSE'));

DROP POLICY IF EXISTS "Allow delete transactions" ON public.transactions;
CREATE POLICY "Allow delete transactions"
  ON public.transactions FOR DELETE
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow read app_settings" ON public.app_settings;
CREATE POLICY "Allow read app_settings"
  ON public.app_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow insert app_settings" ON public.app_settings;
CREATE POLICY "Allow insert app_settings"
  ON public.app_settings FOR INSERT
  TO anon, authenticated
  WITH CHECK (id = 'default');

DROP POLICY IF EXISTS "Allow update app_settings" ON public.app_settings;
CREATE POLICY "Allow update app_settings"
  ON public.app_settings FOR UPDATE
  TO anon, authenticated
  USING (id = 'default')
  WITH CHECK (id = 'default');

INSERT INTO public.app_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Allow read calendar_events" ON public.calendar_events;
CREATE POLICY "Allow read calendar_events"
  ON public.calendar_events FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow insert calendar_events" ON public.calendar_events;
CREATE POLICY "Allow insert calendar_events"
  ON public.calendar_events FOR INSERT
  TO anon, authenticated
  WITH CHECK (amount > 0 AND day >= 1 AND day <= 31 AND char_length(trim(name)) > 0);

DROP POLICY IF EXISTS "Allow update calendar_events" ON public.calendar_events;
CREATE POLICY "Allow update calendar_events"
  ON public.calendar_events FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (amount > 0 AND day >= 1 AND day <= 31 AND char_length(trim(name)) > 0);

DROP POLICY IF EXISTS "Allow delete calendar_events" ON public.calendar_events;
CREATE POLICY "Allow delete calendar_events"
  ON public.calendar_events FOR DELETE
  TO anon, authenticated
  USING (true);

-- 4. Seed Default Categories (idempotent)
INSERT INTO public.categories (name, type, color) VALUES
  ('Food', 'EXPENSE', '#111827'),
  ('Transport', 'EXPENSE', '#334155'),
  ('Shopping', 'EXPENSE', '#475569'),
  ('Bills', 'EXPENSE', '#64748B'),
  ('Entertainment', 'EXPENSE', '#94A3B8'),
  ('Health', 'EXPENSE', '#0F172A'),
  ('Other', 'EXPENSE', '#CBD5E1'),
  ('Salary', 'INCOME', '#15803D'),
  ('Freelance', 'INCOME', '#16A34A'),
  ('Investment', 'INCOME', '#22C55E'),
  ('Other', 'INCOME', '#4ADE80')
ON CONFLICT (name, type) DO NOTHING;
