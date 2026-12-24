-- PhysIQx AI — Migration 014: Iron 12 in the circle feed
-- Run after 013_milestone_feed.sql
-- (Dashboard → SQL Editor → New Query, paste, Run). Safe to run twice.
--
-- Iron 12 (docs/FRIENDS_RECAP_PLAN.md, item 5) is joined on the device and
-- syncs as profiles.settings->'iron12Runs' (the Monday each run starts and
-- the day it was left). Weeks are worked out here from the ledger, never
-- stored: a week counts when the athlete hit their weekly goal (the streak's
-- active-day rule, in their own time zone); 10 of 12 finishes it.
-- New feed posts, kind "iron12": started, week N banked, finished. A banked
-- Iron 12 week replaces that week's plain "hit the weekly goal" post.

-- 1. A date from settings, or NULL (bad input never breaks a friend's feed) ----

CREATE OR REPLACE FUNCTION public.friends_safe_date(p_value TEXT)
RETURNS DATE LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
BEGIN
  IF p_value IS NULL OR p_value !~ '^\d{4}-\d{2}-\d{2}$' THEN RETURN NULL; END IF;
  RETURN p_value::DATE;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

-- 2. The feed, now with Iron 12 posts -----------------------------------------------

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
  -- Iron 12: each athlete's newest run, from their synced settings.
  iron_runs AS (
    SELECT v.id AS user_id, v.mtz,
           public.friends_safe_date(x.r->>'startedOn') AS started_on,
           public.friends_safe_date(x.r->>'leftOn') AS left_on
    FROM visible v
    JOIN public.profiles p ON p.id = v.id
    CROSS JOIN LATERAL (SELECT p.settings->'iron12Runs'->-1 AS r) x
    WHERE jsonb_typeof(p.settings->'iron12Runs') = 'array'
      AND jsonb_typeof(x.r) = 'object'
  ),
  iron_activity AS (
    SELECT w.user_id, w.ts FROM workouts w WHERE w.ts > now() - INTERVAL '92 days'
    UNION ALL
    SELECT c.user_id, c.started_at FROM public.cardio_logs c
    JOIN iron_runs ir ON ir.user_id = c.user_id
    WHERE c.duration_minutes >= 20 AND c.deleted_at IS NULL AND c.started_at > now() - INTERVAL '92 days'
  ),
  iron_days AS (
    SELECT ir.user_id, ir.started_on, ad.d, ad.first_ts, ((ad.d - ir.started_on) / 7) + 1 AS wk
    FROM iron_runs ir
    JOIN (
      SELECT a.user_id, (a.ts AT TIME ZONE r.mtz)::DATE AS d, MIN(a.ts) AS first_ts
      FROM iron_activity a JOIN iron_runs r ON r.user_id = a.user_id
      GROUP BY a.user_id, (a.ts AT TIME ZONE r.mtz)::DATE
    ) ad ON ad.user_id = ir.user_id
    WHERE ir.started_on IS NOT NULL
      AND ad.d >= ir.started_on AND ad.d < ir.started_on + 84
      AND (ir.left_on IS NULL OR ad.d <= ir.left_on)
  ),
  iron_ranked AS (
    SELECT idy.*, row_number() OVER (PARTITION BY idy.user_id, idy.wk ORDER BY idy.d) AS k
    FROM iron_days idy
  ),
  -- The day each Iron 12 week was banked (the athlete's goal reached), numbered.
  iron_weeks AS (
    SELECT irk.user_id, irk.started_on, irk.wk, irk.first_ts,
           row_number() OVER (PARTITION BY irk.user_id ORDER BY irk.wk) AS banked_n
    FROM iron_ranked irk
    LEFT JOIN public.profiles p ON p.id = irk.user_id
    WHERE irk.k = GREATEST(1, LEAST(7, COALESCE(p.training_days_per_week, 3)))
  ),
  iron_posts AS (
    SELECT 'iron12:' || ir.user_id::TEXT || ':' || ir.started_on::TEXT || '-start' AS key, ir.user_id, 'iron12'::TEXT AS kind,
           jsonb_build_object('event', 'start') AS detail,
           (ir.started_on::TIMESTAMP AT TIME ZONE ir.mtz) AS ts
    FROM iron_runs ir
    WHERE ir.started_on IS NOT NULL AND ir.left_on IS NULL
    UNION ALL
    SELECT 'iron12:' || iw.user_id::TEXT || ':' || iw.started_on::TEXT ||
             CASE WHEN iw.banked_n = 10 THEN '-done' ELSE '-w' || iw.wk::TEXT END,
           iw.user_id, 'iron12'::TEXT,
           jsonb_build_object('event', CASE WHEN iw.banked_n = 10 THEN 'finish' ELSE 'week' END,
                              'week', iw.wk, 'banked', iw.banked_n),
           iw.first_ts
    FROM iron_weeks iw
    WHERE iw.banked_n <= 10
  ),
  week_posts AS (
    SELECT 'week:' || wd.user_id::TEXT || ':' || wd.week_start::TEXT AS key, wd.user_id, 'week'::TEXT AS kind,
           jsonb_build_object('target', wd.k) AS detail, wd.first_ts AS ts
    FROM week_days wd
    LEFT JOIN public.profiles p ON p.id = wd.user_id
    WHERE wd.k = GREATEST(1, LEAST(7, COALESCE(p.training_days_per_week, 3)))
      AND wd.first_ts > window_start
      -- An Iron 12 week post says it already.
      AND NOT EXISTS (
        SELECT 1 FROM iron_weeks iw
        WHERE iw.user_id = wd.user_id AND iw.started_on + (iw.wk - 1) * 7 = wd.week_start
      )
  ),
  posts AS (
    SELECT * FROM count_posts
    UNION ALL SELECT * FROM pr_posts
    UNION ALL SELECT * FROM week_posts
    UNION ALL SELECT * FROM iron_posts WHERE ts > window_start AND ts <= now()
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

-- 3. Cheer: Iron 12 posts can be cheered too ----------------------------------------

CREATE OR REPLACE FUNCTION public.toggle_cheer(p_key TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
  owner UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501'; END IF;
  IF p_key IS NULL OR p_key !~ '^(pr|workouts|week|iron12):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[A-Za-z0-9-]{1,40}$' THEN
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

-- 4. Who may call what ----------------------------------------------------------------

REVOKE ALL ON FUNCTION public.friends_safe_date(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_circle_feed(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.toggle_cheer(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_feed(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_cheer(TEXT) TO authenticated;
