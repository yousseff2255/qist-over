-- Qest Awfar Migration 001: Auto-provision public.users & RLS policy for self role lookup
-- Run this script in the Supabase Dashboard -> SQL Editor.

-- 1. Trigger function to auto-create a public.users profile when a user registers via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, role)
  VALUES (NEW.id, 'seller')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Drop existing trigger if re-running migration
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 2. Backfill any existing auth.users not yet present in public.users
INSERT INTO public.users (id, role)
SELECT id, 'seller'
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 3. Enable RLS on public.users and allow authenticated users to read only their own row
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
CREATE POLICY "Users can view own profile"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);
