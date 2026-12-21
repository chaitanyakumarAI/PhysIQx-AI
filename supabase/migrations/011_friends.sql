-- PhysIQx AI — Migration 011: friends circle, nudges, shared plans
-- Run after 010_delete_account_and_error_log.sql
-- (Dashboard → SQL Editor → New Query, paste, Run). Safe to run twice.
--
-- Plan: docs/FRIENDS_RECAP_PLAN.md. Every table can only be read by the
-- people in its rows; every write goes through a SECURITY DEFINER function
-- below that checks auth.uid(). All tables cascade from auth.users, so
-- delete_my_account() (010) removes an athlete's friends data too.
-- Friends see each other's name, avatar preset, weekly target and which
-- days they trained — never weights, volume, body data or photos.

-- 1. Tables --------------------------------------------------------------

-- One personal invite code per athlete (8 characters, no 0/O/1/I).
CREATE TABLE IF NOT EXISTS public.friend_invites (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A friendship is one row, stored with the smaller id first.
CREATE TABLE IF NOT EXISTS public.friendships (
  user_a UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_b UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_a, user_b),
  CHECK (user_a < user_b)
);
CREATE INDEX IF NOT EXISTS friendships_user_b_idx ON public.friendships (user_b);

CREATE TABLE IF NOT EXISTS public.nudges (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  from_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  seen_at TIMESTAMPTZ,
  CHECK (from_user <> to_user)
);
CREATE INDEX IF NOT EXISTS nudges_to_idx ON public.nudges (to_user, created_at DESC);
CREATE INDEX IF NOT EXISTS nudges_from_idx ON public.nudges (from_user, created_at DESC);

-- A shared plan is a copy (a snapshot), not a live link.
CREATE TABLE IF NOT EXISTS public.plan_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan JSONB NOT NULL CHECK (octet_length(plan::TEXT) < 65536),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'saved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  CHECK (from_user <> to_user)
);
CREATE INDEX IF NOT EXISTS plan_shares_to_idx ON public.plan_shares (to_user, status, created_at DESC);
CREATE INDEX IF NOT EXISTS plan_shares_from_idx ON public.plan_shares (from_user, created_at DESC);

ALTER TABLE public.friend_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nudges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read own invite" ON public.friend_invites;
CREATE POLICY "Read own invite" ON public.friend_invites
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Read own friendships" ON public.friendships;
CREATE POLICY "Read own friendships" ON public.friendships
  FOR SELECT TO authenticated USING (auth.uid() IN (user_a, user_b));
DROP POLICY IF EXISTS "Read own nudges" ON public.nudges;
CREATE POLICY "Read own nudges" ON public.nudges
  FOR SELECT TO authenticated USING (auth.uid() IN (from_user, to_user));
DROP POLICY IF EXISTS "Read own plan shares" ON public.plan_shares;
CREATE POLICY "Read own plan shares" ON public.plan_shares
  FOR SELECT TO authenticated USING (auth.uid() IN (from_user, to_user));
-- No INSERT/UPDATE/DELETE policies: writes only through the functions below.

-- 2. Internal helpers (not callable from the app) -------------------------

CREATE OR REPLACE FUNCTION public.friends_are_friends(a UUID, b UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE user_a = LEAST(a, b) AND user_b = GREATEST(a, b)
  );
$$;

CREATE OR REPLACE FUNCTION public.friends_count(p_user UUID)
RETURNS INTEGER LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COUNT(*)::INTEGER FROM public.friendships WHERE p_user IN (user_a, user_b);
$$;

-- A valid IANA zone name, else UTC.
CREATE OR REPLACE FUNCTION public.friends_safe_tz(p_tz TEXT)
RETURNS TEXT LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = p_tz)
    THEN p_tz ELSE 'UTC' END;
$$;

-- An 8-character code from gen_random_uuid()'s fully random bytes
-- (256 is a multiple of 32, so every character is equally likely).
CREATE OR REPLACE FUNCTION public.friends_new_code()
RETURNS TEXT LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE
  alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes BYTEA := uuid_send(gen_random_uuid());
  picks CONSTANT INTEGER[] := ARRAY[0, 1, 2, 3, 4, 5, 10, 11];
  result TEXT := '';
  i INTEGER;
BEGIN
  FOREACH i IN ARRAY picks LOOP
    result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  END LOOP;
  RETURN result;
END;
$$;

-- "ABCD-2345", " abcd2345 " → "ABCD2345".
CREATE OR REPLACE FUNCTION public.friends_normalize_code(p_code TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT upper(regexp_replace(COALESCE(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- This week's training for one athlete, in the viewer's time zone. A day
-- counts the way the app's streak counts it: a finished workout, or cardio
-- of 20 minutes or more. Looks back 90 days for "last trained".
CREATE OR REPLACE FUNCTION public.friends_member_week(p_user UUID, p_tz TEXT)
RETURNS TABLE (days_this_week INTEGER, trained_today BOOLEAN, last_trained_on DATE)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH bounds AS (
    SELECT (now() AT TIME ZONE p_tz)::DATE AS today,
           date_trunc('week', now() AT TIME ZONE p_tz)::DATE AS week_start
  ),
  days AS (
    SELECT (s.completed_at AT TIME ZONE p_tz)::DATE AS d
    FROM public.sessions s
    WHERE s.user_id = p_user AND s.status = 'completed'
      AND s.completed_at >= now() - INTERVAL '90 days'
    UNION
    SELECT (c.started_at AT TIME ZONE p_tz)::DATE
    FROM public.cardio_logs c
    WHERE c.user_id = p_user AND c.duration_minutes >= 20
      AND c.started_at >= now() - INTERVAL '90 days'
  )
  SELECT
    (SELECT COUNT(*)::INTEGER FROM days, bounds WHERE d BETWEEN week_start AND today),
    (SELECT EXISTS (SELECT 1 FROM days, bounds WHERE d = today)),
    (SELECT MAX(d) FROM days, bounds WHERE d <= today);
$$;

REVOKE ALL ON FUNCTION public.friends_are_friends(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_count(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_safe_tz(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_new_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_normalize_code(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_member_week(UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- 3. Invites --------------------------------------------------------------

-- Your code, created on first use.
CREATE OR REPLACE FUNCTION public.my_invite_code()
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  result TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  SELECT code INTO result FROM public.friend_invites WHERE user_id = uid;
  IF FOUND THEN RETURN result; END IF;
  LOOP
    BEGIN
      result := public.friends_new_code();
      INSERT INTO public.friend_invites (user_id, code) VALUES (uid, result);
      RETURN result;
    EXCEPTION WHEN unique_violation THEN
      -- Another request created ours first, or the code was taken: retry.
      SELECT code INTO result FROM public.friend_invites WHERE user_id = uid;
      IF FOUND THEN RETURN result; END IF;
    END;
  END LOOP;
END;
$$;

-- A new code; old links stop working. Friends stay friends.
CREATE OR REPLACE FUNCTION public.reset_invite_code()
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.friend_invites WHERE user_id = auth.uid();
  RETURN public.my_invite_code();
END;
$$;

-- Who a code belongs to, for the invite page (also for signed-out visitors:
-- the inviter chose to share the link).
CREATE OR REPLACE FUNCTION public.invite_preview(p_code TEXT)
RETURNS TABLE (name TEXT, avatar_preset TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(NULLIF(btrim(p.name), ''), 'A PhysIQx athlete'), p.settings->>'avatarPresetId'
  FROM public.friend_invites i
  JOIN public.profiles p ON p.id = i.user_id
  WHERE i.code = public.friends_normalize_code(p_code);
$$;

-- Opening someone's link and tapping Add: friends at once, both ways.
-- status: added | already | self | not_found | full
CREATE OR REPLACE FUNCTION public.accept_invite(p_code TEXT)
RETURNS TABLE (status TEXT, friend_id UUID, name TEXT, avatar_preset TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  owner UUID;
  owner_name TEXT;
  owner_avatar TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  SELECT i.user_id, COALESCE(NULLIF(btrim(p.name), ''), 'A PhysIQx athlete'), p.settings->>'avatarPresetId'
    INTO owner, owner_name, owner_avatar
  FROM public.friend_invites i
  LEFT JOIN public.profiles p ON p.id = i.user_id
  WHERE i.code = public.friends_normalize_code(p_code);
  IF owner IS NULL THEN
    RETURN QUERY SELECT 'not_found'::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT; RETURN;
  END IF;
  IF owner = uid THEN
    RETURN QUERY SELECT 'self'::TEXT, owner, owner_name, owner_avatar; RETURN;
  END IF;
  IF public.friends_are_friends(uid, owner) THEN
    RETURN QUERY SELECT 'already'::TEXT, owner, owner_name, owner_avatar; RETURN;
  END IF;
  IF public.friends_count(uid) >= 30 OR public.friends_count(owner) >= 30 THEN
    RETURN QUERY SELECT 'full'::TEXT, owner, owner_name, owner_avatar; RETURN;
  END IF;
  INSERT INTO public.friendships (user_a, user_b)
  VALUES (LEAST(uid, owner), GREATEST(uid, owner))
  ON CONFLICT DO NOTHING;
  RETURN QUERY SELECT 'added'::TEXT, owner, owner_name, owner_avatar;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_friend(p_friend UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.friendships
  WHERE user_a = LEAST(auth.uid(), p_friend) AND user_b = GREATEST(auth.uid(), p_friend);
END;
$$;

-- 4. The circle -----------------------------------------------------------

-- You and your friends, with this week's training (viewer's time zone).
CREATE OR REPLACE FUNCTION public.get_circle(p_tz TEXT)
RETURNS TABLE (
  user_id UUID, name TEXT, avatar_preset TEXT, is_me BOOLEAN, weekly_target INTEGER,
  days_this_week INTEGER, trained_today BOOLEAN, last_trained_on DATE,
  nudged_by_me_at TIMESTAMPTZ, friends_since TIMESTAMPTZ
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  tz TEXT := public.friends_safe_tz(p_tz);
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  WITH members AS (
    SELECT uid AS id, TRUE AS me, NULL::TIMESTAMPTZ AS since
    UNION ALL
    SELECT CASE WHEN f.user_a = uid THEN f.user_b ELSE f.user_a END, FALSE, f.created_at
    FROM public.friendships f WHERE uid IN (f.user_a, f.user_b)
  )
  SELECT
    m.id,
    COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'),
    p.settings->>'avatarPresetId',
    m.me,
    GREATEST(1, LEAST(7, COALESCE(p.training_days_per_week, 3))),
    w.days_this_week,
    w.trained_today,
    w.last_trained_on,
    (SELECT MAX(n.created_at) FROM public.nudges n
      WHERE n.from_user = uid AND n.to_user = m.id AND n.created_at > now() - INTERVAL '20 hours'),
    m.since
  FROM members m
  LEFT JOIN public.profiles p ON p.id = m.id
  CROSS JOIN LATERAL public.friends_member_week(m.id, tz) w;
END;
$$;

-- 5. Nudges ---------------------------------------------------------------

-- status: sent | not_friends | too_soon | trained_today | week_done | limit
-- Never nudge someone who trained today or has already met their week.
CREATE OR REPLACE FUNCTION public.send_nudge(p_to UUID, p_tz TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  tz TEXT := public.friends_safe_tz(p_tz);
  target INTEGER;
  w RECORD;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF p_to IS NULL OR p_to = uid OR NOT public.friends_are_friends(uid, p_to) THEN RETURN 'not_friends'; END IF;
  IF EXISTS (SELECT 1 FROM public.nudges
             WHERE from_user = uid AND to_user = p_to AND created_at > now() - INTERVAL '20 hours') THEN
    RETURN 'too_soon';
  END IF;
  IF (SELECT COUNT(*) FROM public.nudges
      WHERE from_user = uid AND created_at > now() - INTERVAL '24 hours') >= 20 THEN
    RETURN 'limit';
  END IF;
  SELECT * INTO w FROM public.friends_member_week(p_to, tz);
  IF w.trained_today THEN RETURN 'trained_today'; END IF;
  SELECT GREATEST(1, LEAST(7, COALESCE(training_days_per_week, 3))) INTO target
  FROM public.profiles WHERE id = p_to;
  IF w.days_this_week >= COALESCE(target, 3) THEN RETURN 'week_done'; END IF;
  INSERT INTO public.nudges (from_user, to_user) VALUES (uid, p_to);
  RETURN 'sent';
END;
$$;

-- 6. Shared plans ---------------------------------------------------------

-- Sends a copy of a plan to friends; returns how many received it.
-- The app validates the plan before sending and again before saving.
CREATE OR REPLACE FUNCTION public.share_plan(p_to UUID[], p_plan JSONB)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  sent INTEGER;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF jsonb_typeof(p_plan) <> 'object' OR jsonb_typeof(p_plan->'days') <> 'array'
     OR jsonb_typeof(p_plan->'name') <> 'string' THEN
    RAISE EXCEPTION 'Invalid plan' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(array_length(p_to, 1), 0) > 30 THEN RAISE EXCEPTION 'Too many recipients' USING ERRCODE = '22023'; END IF;
  IF (SELECT COUNT(*) FROM public.plan_shares
      WHERE from_user = uid AND created_at > now() - INTERVAL '24 hours') + COALESCE(array_length(p_to, 1), 0) > 40 THEN
    RAISE EXCEPTION 'share_limit' USING ERRCODE = '54000';
  END IF;
  INSERT INTO public.plan_shares (from_user, to_user, plan)
  SELECT uid, r, p_plan
  FROM (SELECT DISTINCT unnest(p_to) AS r) recipients
  WHERE r <> uid AND public.friends_are_friends(uid, r);
  GET DIAGNOSTICS sent = ROW_COUNT;
  RETURN sent;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_plan_share(p_id UUID, p_status TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF p_status NOT IN ('saved', 'dismissed') THEN RAISE EXCEPTION 'Invalid status' USING ERRCODE = '22023'; END IF;
  UPDATE public.plan_shares SET status = p_status, responded_at = now()
  WHERE id = p_id AND to_user = auth.uid() AND status = 'pending';
END;
$$;

-- 7. Inbox ----------------------------------------------------------------

-- Unseen nudges from the last 3 days and pending plans from the last 30,
-- from people who are still friends.
CREATE OR REPLACE FUNCTION public.get_friends_inbox()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'nudges', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', n.id, 'from_id', n.from_user, 'created_at', n.created_at,
        'name', COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'), 'avatar_preset', p.settings->>'avatarPresetId'
      ) ORDER BY n.created_at DESC)
      FROM public.nudges n LEFT JOIN public.profiles p ON p.id = n.from_user
      WHERE n.to_user = uid AND n.seen_at IS NULL AND n.created_at > now() - INTERVAL '3 days'
        AND public.friends_are_friends(uid, n.from_user)
    ), '[]'::JSONB),
    'shares', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'from_id', s.from_user, 'created_at', s.created_at, 'plan', s.plan,
        'name', COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'), 'avatar_preset', p.settings->>'avatarPresetId'
      ) ORDER BY s.created_at DESC)
      FROM public.plan_shares s LEFT JOIN public.profiles p ON p.id = s.from_user
      WHERE s.to_user = uid AND s.status = 'pending' AND s.created_at > now() - INTERVAL '30 days'
        AND public.friends_are_friends(uid, s.from_user)
    ), '[]'::JSONB)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_nudges_seen(p_ids BIGINT[])
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  UPDATE public.nudges SET seen_at = now()
  WHERE to_user = auth.uid() AND id = ANY(p_ids) AND seen_at IS NULL;
END;
$$;

-- 8. Who may call what ---------------------------------------------------

REVOKE ALL ON FUNCTION public.my_invite_code() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reset_invite_code() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.invite_preview(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_invite(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_friend(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_circle(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_nudge(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.share_plan(UUID[], JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_plan_share(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_friends_inbox() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_nudges_seen(BIGINT[]) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.my_invite_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_invite_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.invite_preview(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_invite(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_friend(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_circle(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_nudge(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.share_plan(UUID[], JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_plan_share(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_friends_inbox() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_nudges_seen(BIGINT[]) TO authenticated;

-- Verify (expect 4 tables with RLS on, and 11 callable functions):
-- SELECT relname, relrowsecurity FROM pg_class
--   WHERE relname IN ('friend_invites', 'friendships', 'nudges', 'plan_shares');
-- SELECT count(*) FROM pg_proc WHERE proname IN ('my_invite_code', 'reset_invite_code',
--   'invite_preview', 'accept_invite', 'remove_friend', 'get_circle', 'send_nudge',
--   'share_plan', 'respond_plan_share', 'get_friends_inbox', 'mark_nudges_seen');
