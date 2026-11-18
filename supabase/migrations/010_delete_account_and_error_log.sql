-- PhysIQx AI — Migration 010: delete account + crash log for the beta
-- Run after 009_gender_options.sql
-- (Dashboard → SQL Editor → New Query, paste, Run). Safe to run twice.

-- 1. Delete account (Profile › Settings › Privacy).
--    The app first removes the athlete's photos from Storage (Supabase
--    blocks deleting storage rows from SQL), then calls this. Every table
--    holding athlete data references auth.users ON DELETE CASCADE
--    (profiles, sessions → exercises → sets, xp_transactions,
--    hydration_logs, cardio_logs, weigh_ins, plans, media_items,
--    client_errors), so removing the auth user removes all of it.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- 2. Crash log. The app's error screens report what broke, so beta
--    crashes reach the owner without a tester having to describe them.
--    Write-only from the app: there is no SELECT policy, so only the
--    dashboard (Table Editor → client_errors) can read it. Sizes are
--    capped so a runaway client can't store anything large.
CREATE TABLE IF NOT EXISTS public.client_errors (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(message) <= 1000),
  stack TEXT CHECK (char_length(stack) <= 4000),
  source TEXT CHECK (char_length(source) <= 60),
  path TEXT CHECK (char_length(path) <= 300),
  digest TEXT CHECK (char_length(digest) <= 100),
  user_agent TEXT CHECK (char_length(user_agent) <= 300),
  release TEXT CHECK (char_length(release) <= 64)
);

CREATE INDEX IF NOT EXISTS client_errors_created_at_idx ON public.client_errors (created_at DESC);

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can report a crash" ON public.client_errors;
CREATE POLICY "Anyone can report a crash" ON public.client_errors
  FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());
