-- Migration 14: Remove FK from profiles to auth.users and fix trigger
-- The FK causes issues with Supabase managed auth (separate connection/transaction)
-- The trigger already guarantees the relationship; FK is redundant and problematic

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

-- Make trigger more robust: use SECURITY DEFINER with explicit search_path
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  SET search_path = '';
  INSERT INTO profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'user')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';