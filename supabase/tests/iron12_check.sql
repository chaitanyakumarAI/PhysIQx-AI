-- PhysIQx AI — Iron 12 feed check (migration 014)
--
-- Paste into Dashboard → SQL Editor → New Query and Run. It changes
-- nothing: throwaway users and their workouts are created inside a
-- transaction that is rolled back at the end.
--
-- Pass: the run finishes with "Iron 12 check passed" in the messages.
-- Fail: it stops with an error naming the check that failed.
--
-- Cast (all UTC): A (viewer) joined a run this week; B (A's friend, goal 1
-- day) is in week 2 and trained in weeks 1 and 2; D (A's friend, goal 1
-- day) trained every week and banks the 10th week today.

BEGIN;

-- Bad dates in synced settings never break the feed.
DO $$
BEGIN
  ASSERT public.friends_safe_date('2026-13-45') IS NULL, 'friends_safe_date: accepted a bad date';
  ASSERT public.friends_safe_date('nonsense') IS NULL, 'friends_safe_date: accepted text';
  ASSERT public.friends_safe_date('2026-12-28') = DATE '2026-12-28', 'friends_safe_date: rejected a good date';
END $$;

INSERT INTO auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('aaaaaaaa-0000-4000-8000-00000000001a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'iron-check-a@example.invalid', '{}', '{"name":"Iron A"}', NOW(), NOW()),
  ('bbbbbbbb-0000-4000-8000-00000000001b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'iron-check-b@example.invalid', '{}', '{"name":"Iron B"}', NOW(), NOW()),
  ('dddddddd-0000-4000-8000-00000000001d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'iron-check-d@example.invalid', '{}', '{"name":"Iron D"}', NOW(), NOW());
UPDATE profiles SET training_days_per_week = 1
WHERE id IN ('bbbbbbbb-0000-4000-8000-00000000001b', 'dddddddd-0000-4000-8000-00000000001d');
INSERT INTO friendships (user_a, user_b) VALUES
  ('aaaaaaaa-0000-4000-8000-00000000001a', 'bbbbbbbb-0000-4000-8000-00000000001b'),
  ('aaaaaaaa-0000-4000-8000-00000000001a', 'dddddddd-0000-4000-8000-00000000001d');

-- Runs start on the Monday of the week the newest workout falls in, minus N weeks.
UPDATE profiles SET settings = COALESCE(settings, '{}'::JSONB) || jsonb_build_object('iron12Runs', jsonb_build_array(
  jsonb_build_object('startedOn', (date_trunc('week', (NOW() - INTERVAL '10 minutes') AT TIME ZONE 'UTC'))::DATE::TEXT, 'leftOn', NULL)))
WHERE id = 'aaaaaaaa-0000-4000-8000-00000000001a';
UPDATE profiles SET settings = COALESCE(settings, '{}'::JSONB) || jsonb_build_object('iron12Runs', jsonb_build_array(
  jsonb_build_object('startedOn', ((date_trunc('week', (NOW() - INTERVAL '1 hour') AT TIME ZONE 'UTC'))::DATE - 7)::TEXT, 'leftOn', NULL)))
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000001b';
UPDATE profiles SET settings = COALESCE(settings, '{}'::JSONB) || jsonb_build_object('iron12Runs', jsonb_build_array(
  jsonb_build_object('startedOn', ((date_trunc('week', (NOW() - INTERVAL '1 hour') AT TIME ZONE 'UTC'))::DATE - 63)::TEXT, 'leftOn', NULL)))
WHERE id = 'dddddddd-0000-4000-8000-00000000001d';

-- B: one workout in week 1 (outside the 7-day window), one in week 2 (an hour ago).
-- A: one workout ten minutes ago. D: one in each of weeks 1–9, and one an hour ago (week 10).
INSERT INTO sessions (id, user_id, client_ref, template_name, status, started_at, completed_at) VALUES
  (gen_random_uuid(), 'bbbbbbbb-0000-4000-8000-00000000001b', 'iron-b1', 'Push', 'completed', NOW() - INTERVAL '7 days 1 hour', NOW() - INTERVAL '7 days 1 hour'),
  (gen_random_uuid(), 'bbbbbbbb-0000-4000-8000-00000000001b', 'iron-b2', 'Push', 'completed', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-00000000001a', 'iron-a1', 'Legs', 'completed', NOW() - INTERVAL '10 minutes', NOW() - INTERVAL '10 minutes'),
  (gen_random_uuid(), 'dddddddd-0000-4000-8000-00000000001d', 'iron-d10', 'Pull', 'completed', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour');
INSERT INTO sessions (id, user_id, client_ref, template_name, status, started_at, completed_at)
SELECT gen_random_uuid(), 'dddddddd-0000-4000-8000-00000000001d', 'iron-d' || k, 'Pull', 'completed', ts, ts
FROM generate_series(0, 8) AS k,
     LATERAL (SELECT (((date_trunc('week', (NOW() - INTERVAL '1 hour') AT TIME ZONE 'UTC'))::DATE - 63 + 7 * k + 2)::TIMESTAMP
                      + INTERVAL '12 hours') AT TIME ZONE 'UTC' AS ts) t;

WITH ex AS (
  INSERT INTO session_exercises (session_id, exercise_id, exercise_name, order_index)
  SELECT s.id, 'row', 'Barbell Row', 0 FROM sessions s WHERE s.client_ref LIKE 'iron-%'
  RETURNING id
)
INSERT INTO exercise_sets (session_exercise_id, set_number, weight_kg, reps, is_completed, is_pr)
SELECT ex.id, 1, 50, 5, TRUE, FALSE FROM ex;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000001a","role":"authenticated"}', TRUE);

DO $$
DECLARE
  feed JSONB := get_circle_feed('UTC');
  b_start TEXT := ((date_trunc('week', (NOW() - INTERVAL '1 hour') AT TIME ZONE 'UTC'))::DATE - 7)::TEXT;
  d_start TEXT := ((date_trunc('week', (NOW() - INTERVAL '1 hour') AT TIME ZONE 'UTC'))::DATE - 63)::TEXT;
  a_start TEXT := (date_trunc('week', (NOW() - INTERVAL '10 minutes') AT TIME ZONE 'UTC'))::DATE::TEXT;
  b_week2 TEXT := 'iron12:bbbbbbbb-0000-4000-8000-00000000001b:' || b_start || '-w2';
  post JSONB;
BEGIN
  SELECT e INTO post FROM jsonb_array_elements(feed) e WHERE e->>'key' = b_week2;
  ASSERT post IS NOT NULL, 'feed: B''s Iron 12 week 2 is missing';
  ASSERT post->'detail' = '{"event":"week","week":2,"banked":2}'::JSONB, 'feed: B''s week 2 has the wrong detail';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e WHERE e->>'key' LIKE 'iron12:bbbbbbbb%-w1'),
    'feed: B''s week 1 (8 days ago) is outside the window but posted';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e WHERE e->>'key' LIKE 'iron12:bbbbbbbb%-start'),
    'feed: B''s start (last week) is outside the window but posted';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e
                     WHERE e->>'kind' = 'week' AND e->>'user_id' = 'bbbbbbbb-0000-4000-8000-00000000001b'),
    'feed: B''s plain full-week post wasn''t replaced by the Iron 12 week';

  ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e
                 WHERE e->>'key' = 'iron12:aaaaaaaa-0000-4000-8000-00000000001a:' || a_start || '-start'
                   AND e->>'is_me' = 'true' AND e->'detail'->>'event' = 'start'),
    'feed: A''s Iron 12 start is missing';

  SELECT e INTO post FROM jsonb_array_elements(feed) e
  WHERE e->>'key' = 'iron12:dddddddd-0000-4000-8000-00000000001d:' || d_start || '-done';
  ASSERT post IS NOT NULL AND post->'detail'->>'event' = 'finish' AND (post->'detail'->>'week')::INT = 10,
    'feed: D''s Iron 12 finish (10th week banked today) is missing';

  ASSERT toggle_cheer(b_week2) = TRUE, 'toggle_cheer: an Iron 12 week can''t be cheered';
  RAISE NOTICE 'Iron 12 check passed';
END $$;

ROLLBACK;
