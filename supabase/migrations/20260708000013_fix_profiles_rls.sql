-- Migration 13: Fix profiles RLS — add INSERT and DELETE policies
-- The handle_new_user() trigger needs INSERT access to profiles table

CREATE POLICY "Service role and authenticated users can insert profiles"
  ON profiles FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can delete own profile"
  ON profiles FOR DELETE
  USING (auth.uid() = id);

CREATE POLICY "Admins can delete any profile"
  ON profiles FOR DELETE
  USING (public.is_admin());