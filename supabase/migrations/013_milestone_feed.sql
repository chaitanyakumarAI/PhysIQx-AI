-- PhysIQx AI — Migration 013: milestone feed and Cheer
-- Run after 012_friends_fixes.sql
-- (Dashboard → SQL Editor → New Query, paste, Run). Safe to run twice.
--
-- "Live from your circle": milestones post themselves, worked out on the
-- server from the workout ledger (so they can't be faked):
--   pr        a session beat an earlier best e1RM on a lift (Epley, reps
--             capped at 10, like the app's PR engine; a first log is a
--             baseline, not a record). Lift names only, never weights.
--   workouts  the 1st, 5th, 10th, 25th, then every 50th workout.
--   week      the day an athlete hit their weekly target.
-- Only you and friends who share their training appear. One reaction:
-- Cheer. No comments, no view counts.

-- 1. Cheers ----------------------------------------------------------------------

-- milestone_key: "<kind>:<owner uuid>:<ref>" (see get_circle_feed).
CREATE TABLE IF NOT EXISTS public.cheers (
  milestone_key TEXT NOT NULL CHECK (char_length(milestone_key) <= 120),
  from_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  seen_at TIMESTAMPTZ,
  PRIMARY KEY (milestone_key, from_user),
  CHECK (from_user <> to_user)
);
CREATE INDEX IF NOT EXISTS cheers_to_idx ON public.cheers (to_user, created_at DESC);
CREATE INDEX IF NOT EXISTS cheers_from_idx ON public.cheers (from_user, created_at DESC);

ALTER TABLE public.cheers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own cheers" ON public.cheers;
CREATE POLICY "Read own cheers" ON public.cheers
  FOR SELECT TO authenticated USING (auth.uid() IN (from_user, to_user));
-- No write policies: only toggle_cheer and mark_cheers_seen write.

-- 2. The feed ----------------------------------------------------------------------

-- The 30 newest milestones from the last 7 days, yours and your sharing friends'.
CREATE OR REPLACE FUNCTION public.get_circle_feed(p_tz TEXT)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  tz TEXT := public.friends_safe_tz(p_tz);
  window_start TIMESTAMPTZ := now() - INTERVAL '7 days';
  result JSONB;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;

  WITH members AS (
    SELECT uid AS id
    UNION
    SELECT CASE WHEN f.user_a = uid THEN f.user_b ELSE f.user_a END
    FROM public.friendships f WHERE uid IN (f.user_a, f.user_b)
  ),
  visible AS (
    SELECT m.id, public.friends_tz_of(m.id, tz) AS mtz
    FROM members m
    WHERE m.id = uid OR public.friends_shares_days(m.id)
  ),
  -- Workouts that count (the streak's rule): at least one logged set.
  workouts AS (
    SELECT s.id, s.user_id, COALESCE(s.completed_at, s.started_at) AS ts
    FROM public.sessions s
    JOIN visible v ON v.id = s.user_id
    WHERE s.status IN ('completed', 'abandoned')
      AND EXISTS (
        SELECT 1 FROM public.session_exercises se
        JOIN public.exercise_sets es ON es.session_exercise_id = se.id
        WHERE se.session_id = s.id AND es.is_completed IS NOT FALSE
      )
  ),
  numbered AS (
    SELECT w.id, w.user_id, w.ts,
           row_number() OVER (PARTITION BY w.user_id ORDER BY w.ts, w.id) AS n
    FROM workouts w
  ),
  count_posts AS (
    SELECT 'workouts:' || nb.user_id::TEXT || ':' || nb.n::TEXT AS key, nb.user_id, 'workouts'::TEXT AS kind,
           jsonb_build_object('count', nb.n) AS detail, nb.ts
    FROM numbered nb
    WHERE nb.ts > window_start AND (nb.n IN (1, 5, 10, 25) OR nb.n % 50 = 0)
  ),
  -- Each session's best e1RM per lift.
  lift_bests AS (
    SELECT w.id AS session_id, w.user_id, w.ts, se.exercise_id, MAX(se.exercise_name) AS lift,
           MAX(es.weight_kg * (1 + LEAST(es.reps, 10) / 30.0)) AS e1
    FROM workouts w
    JOIN public.session_exercises se ON se.session_id = w.id
    JOIN public.exercise_sets es ON es.session_exercise_id = se.id
    WHERE es.is_completed IS NOT FALSE AND es.weight_kg > 0 AND es.reps > 0
    GROUP BY w.id, w.user_id, w.ts, se.exercise_id
  ),
  records AS (
    SELECT r.session_id, r.user_id, r.ts, r.lift
    FROM lift_bests r
    WHERE r.ts > window_start
      AND r.e1 > (SELECT MAX(p.e1) FROM lift_bests p
                  WHERE p.user_id = r.user_id AND p.exercise_id = r.exercise_id AND p.ts < r.ts)
  ),
  pr_posts AS (
    SELECT 'pr:' || rc.user_id::TEXT || ':' || rc.session_id::TEXT AS key, rc.user_id, 'pr'::TEXT AS kind,
           jsonb_build_object('lifts', jsonb_agg(rc.lift ORDER BY rc.lift)) AS detail, rc.ts
    FROM records rc
    GROUP BY rc.session_id, rc.user_id, rc.ts
  ),
  -- Active days (workout, or 20+ min cardio) in each athlete's own zone.
  activity AS (
    SELECT w.user_id, w.ts FROM workouts w WHERE w.ts > now() - INTERVAL '21 days'
    UNION ALL
    SELECT c.user_id, c.started_at FROM public.cardio_logs c
    JOIN visible v ON v.id = c.user_id
    WHERE c.duration_minutes >= 20 AND c.deleted_at IS NULL AND c.started_at > now() - INTERVAL '21 days'
  ),
  active_days AS (
    SELECT a.user_id, (a.ts AT TIME ZONE v.mtz)::DATE AS d, MIN(a.ts) AS first_ts
    FROM activity a JOIN visible v ON v.id = a.user_id
    GROUP BY a.user_id, (a.ts AT TIME ZONE v.mtz)::DATE
  ),
  week_days AS (
    SELECT ad.user_id, ad.d, ad.first_ts, date_trunc('week', ad.d)::DATE AS week_start,
           row_number() OVER (PARTITION BY ad.user_id, date_trunc('week', ad.d) ORDER BY ad.d) AS k
    FROM active_days ad
  ),
  week_posts AS (
    SELECT 'week:' || wd.user_id::TEXT || ':' || wd.week_start::TEXT AS key, wd.user_id, 'week'::TEXT AS kind,
           jsonb_build_object('target', wd.k) AS detail, wd.first_ts AS ts
    FROM week_days wd
    LEFT JOIN public.profiles p ON p.id = wd.user_id
    WHERE wd.k = GREATEST(1, LEAST(7, COALESCE(p.training_days_per_week, 3)))
      AND wd.first_ts > window_start
  ),
  posts AS (
    SELECT * FROM count_posts
    UNION ALL SELECT * FROM pr_posts
    UNION ALL SELECT * FROM week_posts
  ),
  latest AS (
    SELECT * FROM posts ORDER BY ts DESC LIMIT 30
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'key', l.key,
      'user_id', l.user_id,
      'is_me', l.user_id = uid,
      'name', COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'),
      'avatar_preset', p.settings->>'avatarPresetId',
      'kind', l.kind,
      'detail', l.detail,
      'happened_at', l.ts,
      'cheers', (SELECT COUNT(*) FROM public.cheers c WHERE c.milestone_key = l.key),
      'cheered_by_me', EXISTS (SELECT 1 FROM public.cheers c WHERE c.milestone_key = l.key AND c.from_user = uid),
      -- Names only on your own posts (everyone who cheered you is your friend).
      'cheer_names', CASE WHEN l.user_id = uid THEN COALESCE((
        SELECT jsonb_agg(cn.name) FROM (
          SELECT COALESCE(NULLIF(btrim(cp.name), ''), 'Athlete') AS name
          FROM public.cheers c LEFT JOIN public.profiles cp ON cp.id = c.from_user
          WHERE c.milestone_key = l.key ORDER BY c.created_at DESC LIMIT 3
        ) cn), '[]'::JSONB) ELSE '[]'::JSONB END
    ) ORDER BY l.ts DESC), '[]'::JSONB)
  INTO result
  FROM latest l
  LEFT JOIN public.profiles p ON p.id = l.user_id;

  RETURN result;
END;
$$;

-- 3. Cheer ---------------------------------------------------------------------------

-- Cheers a friend's milestone, or takes the cheer back. Returns whether it's cheered now.
CREATE OR REPLACE FUNCTION public.toggle_cheer(p_key TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  owner UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF p_key IS NULL OR p_key !~ '^(pr|workouts|week):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[A-Za-z0-9-]{1,40}$' THEN
    RAISE EXCEPTION 'Invalid milestone' USING ERRCODE = '22023';
  END IF;
  owner := split_part(p_key, ':', 2)::UUID;
  IF owner = uid OR NOT public.friends_are_friends(uid, owner) OR NOT public.friends_shares_days(owner) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('physiqx:cheer:' || uid::TEXT));
  DELETE FROM public.cheers WHERE milestone_key = p_key AND from_user = uid;
  IF FOUND THEN RETURN FALSE; END IF;
  IF (SELECT COUNT(*) FROM public.cheers
      WHERE from_user = uid AND created_at > now() - INTERVAL '24 hours') >= 200 THEN
    RAISE EXCEPTION 'cheer_limit' USING ERRCODE = '54000';
  END IF;
  INSERT INTO public.cheers (milestone_key, from_user, to_user) VALUES (p_key, uid, owner);
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_cheers_seen()
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  UPDATE public.cheers SET seen_at = now() WHERE to_user = auth.uid() AND seen_at IS NULL;
END;
$$;

-- 4. Inbox: now also "who cheered you" (unseen, last 7 days) -------------------------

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
    ), '[]'::JSONB),
    'cheers', COALESCE((
      SELECT jsonb_agg(x.item ORDER BY x.created_at DESC) FROM (
        SELECT c.created_at, jsonb_build_object(
          'key', c.milestone_key, 'from_id', c.from_user, 'created_at', c.created_at,
          'name', COALESCE(NULLIF(btrim(p.name), ''), 'Athlete'), 'avatar_preset', p.settings->>'avatarPresetId'
        ) AS item
        FROM public.cheers c LEFT JOIN public.profiles p ON p.id = c.from_user
        WHERE c.to_user = uid AND c.seen_at IS NULL AND c.created_at > now() - INTERVAL '7 days'
        ORDER BY c.created_at DESC LIMIT 20
      ) x
    ), '[]'::JSONB)
  );
END;
$$;

-- 5. Who may call what ----------------------------------------------------------------

REVOKE ALL ON FUNCTION public.get_circle_feed(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.toggle_cheer(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_cheers_seen() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_friends_inbox() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_feed(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_cheer(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_cheers_seen() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_friends_inbox() TO authenticated;
