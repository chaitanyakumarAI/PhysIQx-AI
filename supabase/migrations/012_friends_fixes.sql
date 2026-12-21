-- PhysIQx AI — Migration 012: friends fixes from review
-- Run after 011_friends.sql
-- (Dashboard → SQL Editor → New Query, paste, Run). Safe to run twice.
--
-- 1. Training days count exactly like the app's streak: a workout with at
--    least one logged set (finished or ended early), or 20+ minutes of
--    cardio — and deleted cardio no longer counts.
-- 2. Each athlete's own time zone decides their "today" and their week
--    (remembered when they open their circle); the viewer's is the fallback.
-- 3. Privacy switches are enforced: "Share my training days with friends"
--    off hides your days (friends see you as private, and nudge results
--    never reveal whether you trained); "Let people add me with my link"
--    off closes your link.
-- 4. Invite preview works for athletes without a profile row.
-- 5. Inbox is capped at the 20 newest nudges and 20 newest plans.
-- 6. Limits can't be beaten by parallel calls (advisory locks).

-- 1. Time zones --------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.friend_timezones (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tz TEXT NOT NULL CHECK (char_length(tz) <= 64),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.friend_timezones ENABLE ROW LEVEL SECURITY;
-- No policies: only the functions below read or write it.

CREATE OR REPLACE FUNCTION public.friends_remember_tz(p_user UUID, p_tz TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.friend_timezones AS t (user_id, tz) VALUES (p_user, p_tz)
  ON CONFLICT (user_id) DO UPDATE SET tz = EXCLUDED.tz, updated_at = now()
  WHERE t.tz IS DISTINCT FROM EXCLUDED.tz;
$$;

-- An athlete's own zone if known, else the given fallback.
CREATE OR REPLACE FUNCTION public.friends_tz_of(p_user UUID, p_fallback TEXT)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((SELECT t.tz FROM public.friend_timezones t WHERE t.user_id = p_user), p_fallback);
$$;

-- 2. Privacy switches (Profile › Privacy, synced in profiles.settings) ---------

CREATE OR REPLACE FUNCTION public.friends_shares_days(p_user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((
    SELECT (p.settings->'privacyPreferences'->>'circle-activity-sharing') IS DISTINCT FROM 'false'
    FROM public.profiles p WHERE p.id = p_user
  ), TRUE);
$$;

CREATE OR REPLACE FUNCTION public.friends_link_open(p_user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((
    SELECT (p.settings->'privacyPreferences'->>'friend-requests') IS DISTINCT FROM 'false'
    FROM public.profiles p WHERE p.id = p_user
  ), TRUE);
$$;

-- 3. Training days, the streak's way -------------------------------------------

CREATE OR REPLACE FUNCTION public.friends_member_week(p_user UUID, p_tz TEXT)
RETURNS TABLE (days_this_week INTEGER, trained_today BOOLEAN, last_trained_on DATE)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH bounds AS (
    SELECT (now() AT TIME ZONE p_tz)::DATE AS today,
           date_trunc('week', now() AT TIME ZONE p_tz)::DATE AS week_start
  ),
  days AS (
    SELECT (COALESCE(s.completed_at, s.started_at) AT TIME ZONE p_tz)::DATE AS d
    FROM public.sessions s
    WHERE s.user_id = p_user AND s.status IN ('completed', 'abandoned')
      AND COALESCE(s.completed_at, s.started_at) >= now() - INTERVAL '90 days'
      AND EXISTS (
        SELECT 1 FROM public.session_exercises se
        JOIN public.exercise_sets es ON es.session_exercise_id = se.id
        WHERE se.session_id = s.id AND es.is_completed IS NOT FALSE
      )
    UNION
    SELECT (c.started_at AT TIME ZONE p_tz)::DATE
    FROM public.cardio_logs c
    WHERE c.user_id = p_user AND c.duration_minutes >= 20 AND c.deleted_at IS NULL
      AND c.started_at >= now() - INTERVAL '90 days'
  )
  SELECT
    (SELECT COUNT(*)::INTEGER FROM days, bounds WHERE d BETWEEN week_start AND today),
    (SELECT EXISTS (SELECT 1 FROM days, bounds WHERE d = today)),
    (SELECT MAX(d) FROM days, bounds WHERE d <= today);
$$;

REVOKE ALL ON FUNCTION public.friends_remember_tz(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_tz_of(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_shares_days(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_link_open(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friends_member_week(UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- 4. Invites ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.invite_preview(p_code TEXT)
RETURNS TABLE (name TEXT, avatar_preset TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(NULLIF(btrim(p.name), ''), 'A PhysIQx athlete'), p.settings->>'avatarPresetId'
  FROM public.friend_invites i
  LEFT JOIN public.profiles p ON p.id = i.user_id
  WHERE i.code = public.friends_normalize_code(p_code)
    AND public.friends_link_open(i.user_id);
$$;

-- status: added | already | self | not_found | full | closed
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
  -- One accept at a time, so the 30-person cap holds under parallel taps.
  PERFORM pg_advisory_xact_lock(hashtext('physiqx:accept_invite'));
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
  IF NOT public.friends_link_open(owner) THEN
    RETURN QUERY SELECT 'closed'::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT; RETURN;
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

-- 5. The circle (new column shares_days, so drop and recreate) -----------------

DROP FUNCTION IF EXISTS public.get_circle(TEXT);
CREATE FUNCTION public.get_circle(p_tz TEXT)
RETURNS TABLE (
  user_id UUID, name TEXT, avatar_preset TEXT, is_me BOOLEAN, weekly_target INTEGER,
  shares_days BOOLEAN, days_this_week INTEGER, trained_today BOOLEAN, last_trained_on DATE,
  nudged_by_me_at TIMESTAMPTZ, friends_since TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  tz TEXT := public.friends_safe_tz(p_tz);
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  -- Opening the circle tells friends' boards which "today" is yours.
  IF tz = p_tz THEN PERFORM public.friends_remember_tz(uid, tz); END IF;
  RETURN QUERY
  WITH members AS (
    SELECT uid AS id, TRUE AS me, NULL::TIMESTAMPTZ AS since
    UNION ALL
    SELECT CASE WHEN f.user_a = uid THEN f.user_b ELSE f.user_a END, FALSE, f.created_at
    FROM public.friendships f WHERE uid IN (f.user_a, f.user_b)
  ),
  shown AS (
    SELECT m.*, (m.me OR public.friends_shares_days(m.id)) AS visible
    FROM members m
  )
  SELECT
    m.id,
    COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'),
    p.settings->>'avatarPresetId',
    m.me,
    GREATEST(1, LEAST(7, COALESCE(p.training_days_per_week, 3))),
    m.visible,
    CASE WHEN m.visible THEN w.days_this_week END,
    CASE WHEN m.visible THEN w.trained_today END,
    CASE WHEN m.visible THEN w.last_trained_on END,
    (SELECT MAX(n.created_at) FROM public.nudges n
      WHERE n.from_user = uid AND n.to_user = m.id AND n.created_at > now() - INTERVAL '20 hours'),
    m.since
  FROM shown m
  LEFT JOIN public.profiles p ON p.id = m.id
  CROSS JOIN LATERAL public.friends_member_week(m.id, public.friends_tz_of(m.id, tz)) w;
END;
$$;

-- 6. Nudges ----------------------------------------------------------------------

-- status: sent | not_friends | too_soon | trained_today | week_done | limit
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
  PERFORM pg_advisory_xact_lock(hashtext('physiqx:nudge:' || uid::TEXT));
  IF EXISTS (SELECT 1 FROM public.nudges
             WHERE from_user = uid AND to_user = p_to AND created_at > now() - INTERVAL '20 hours') THEN
    RETURN 'too_soon';
  END IF;
  IF (SELECT COUNT(*) FROM public.nudges
      WHERE from_user = uid AND created_at > now() - INTERVAL '24 hours') >= 20 THEN
    RETURN 'limit';
  END IF;
  -- Someone keeping their days private can always be nudged: refusing
  -- would reveal whether they trained.
  IF public.friends_shares_days(p_to) THEN
    SELECT * INTO w FROM public.friends_member_week(p_to, public.friends_tz_of(p_to, tz));
    IF w.trained_today THEN RETURN 'trained_today'; END IF;
    SELECT GREATEST(1, LEAST(7, COALESCE(training_days_per_week, 3))) INTO target
    FROM public.profiles WHERE id = p_to;
    IF w.days_this_week >= COALESCE(target, 3) THEN RETURN 'week_done'; END IF;
  END IF;
  INSERT INTO public.nudges (from_user, to_user) VALUES (uid, p_to);
  RETURN 'sent';
END;
$$;

-- 7. Shared plans ----------------------------------------------------------------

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
  PERFORM pg_advisory_xact_lock(hashtext('physiqx:share:' || uid::TEXT));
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

-- 8. Inbox (20 newest of each) -----------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_friends_inbox()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'nudges', COALESCE((
      SELECT jsonb_agg(x.item ORDER BY x.created_at DESC) FROM (
        SELECT n.created_at, jsonb_build_object(
          'id', n.id, 'from_id', n.from_user, 'created_at', n.created_at,
          'name', COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'), 'avatar_preset', p.settings->>'avatarPresetId'
        ) AS item
        FROM public.nudges n LEFT JOIN public.profiles p ON p.id = n.from_user
        WHERE n.to_user = uid AND n.seen_at IS NULL AND n.created_at > now() - INTERVAL '3 days'
          AND public.friends_are_friends(uid, n.from_user)
        ORDER BY n.created_at DESC LIMIT 20
      ) x
    ), '[]'::JSONB),
    'shares', COALESCE((
      SELECT jsonb_agg(x.item ORDER BY x.created_at DESC) FROM (
        SELECT s.created_at, jsonb_build_object(
          'id', s.id, 'from_id', s.from_user, 'created_at', s.created_at, 'plan', s.plan,
          'name', COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'), 'avatar_preset', p.settings->>'avatarPresetId'
        ) AS item
        FROM public.plan_shares s LEFT JOIN public.profiles p ON p.id = s.from_user
        WHERE s.to_user = uid AND s.status = 'pending' AND s.created_at > now() - INTERVAL '30 days'
          AND public.friends_are_friends(uid, s.from_user)
        ORDER BY s.created_at DESC LIMIT 20
      ) x
    ), '[]'::JSONB)
  );
END;
$$;

-- 9. Who may call what (get_circle was recreated) ----------------------------------

REVOKE ALL ON FUNCTION public.get_circle(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle(TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.invite_preview(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.invite_preview(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_invite(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_invite(TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.send_nudge(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_nudge(UUID, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.share_plan(UUID[], JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.share_plan(UUID[], JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.get_friends_inbox() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_friends_inbox() TO authenticated;

-- Verify: SELECT count(*) FROM pg_proc WHERE proname = 'get_circle' AND NOT provolatile = 's';  -- expect 1 (volatile now)
