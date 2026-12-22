-- PhysIQx AI — milestone feed and Cheer check (migration 013)
--
-- Paste into Dashboard → SQL Editor → New Query and Run. It changes
-- nothing: throwaway users and their workouts are created inside a
-- transaction that is rolled back at the end.
--
-- Pass: the run finishes with "Feed check passed" in the messages.
-- Fail: it stops with an error naming the check that failed.
--
-- Cast: A (viewer), B (A's friend, weekly target 1), C (A's friend who
-- keeps training private). B benches 60 (8 days ago, a baseline), then 70
-- (a PR, with a first-ever squat that is only a baseline), then 65 (no PR).

BEGIN;

INSERT INTO auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('aaaaaaaa-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'feed-check-a@example.invalid', '{}', '{"name":"Feed A"}', NOW(), NOW()),
  ('bbbbbbbb-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'feed-check-b@example.invalid', '{}', '{"name":"Feed B"}', NOW(), NOW()),
  ('cccccccc-0000-4000-8000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'feed-check-c@example.invalid', '{}', '{"name":"Feed C"}', NOW(), NOW());
UPDATE profiles SET training_days_per_week = 1 WHERE id = 'bbbbbbbb-0000-4000-8000-00000000000b';
UPDATE profiles SET settings = COALESCE(settings, '{}'::JSONB) || '{"privacyPreferences":{"circle-activity-sharing":false}}'::JSONB
WHERE id = 'cccccccc-0000-4000-8000-00000000000c';
INSERT INTO friendships (user_a, user_b) VALUES
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-00000000000b'),
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'cccccccc-0000-4000-8000-00000000000c');

INSERT INTO sessions (id, user_id, client_ref, template_name, status, started_at, completed_at) VALUES
  ('5e550000-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-00000000000b', 'feed-b1', 'Push', 'completed', NOW() - INTERVAL '8 days', NOW() - INTERVAL '8 days'),
  ('5e550000-0000-4000-8000-0000000000b2', 'bbbbbbbb-0000-4000-8000-00000000000b', 'feed-b2', 'Push', 'completed', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
  ('5e550000-0000-4000-8000-0000000000b3', 'bbbbbbbb-0000-4000-8000-00000000000b', 'feed-b3', 'Push', 'completed', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
  ('5e550000-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-00000000000a', 'feed-a1', 'Legs', 'completed', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '30 minutes'),
  ('5e550000-0000-4000-8000-0000000000c1', 'cccccccc-0000-4000-8000-00000000000c', 'feed-c1', 'Pull', 'completed', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour');

WITH ex AS (
  INSERT INTO session_exercises (session_id, exercise_id, exercise_name, order_index) VALUES
    ('5e550000-0000-4000-8000-0000000000b1', 'bench', 'Bench Press', 0),
    ('5e550000-0000-4000-8000-0000000000b2', 'bench', 'Bench Press', 0),
    ('5e550000-0000-4000-8000-0000000000b2', 'squat', 'Back Squat', 1),
    ('5e550000-0000-4000-8000-0000000000b3', 'bench', 'Bench Press', 0),
    ('5e550000-0000-4000-8000-0000000000a1', 'squat', 'Back Squat', 0),
    ('5e550000-0000-4000-8000-0000000000c1', 'row', 'Barbell Row', 0)
  RETURNING id, session_id, exercise_id
)
INSERT INTO exercise_sets (session_exercise_id, set_number, weight_kg, reps, is_completed, is_pr)
SELECT ex.id, 1,
       CASE ex.session_id::TEXT || ex.exercise_id
         WHEN '5e550000-0000-4000-8000-0000000000b1bench' THEN 60
         WHEN '5e550000-0000-4000-8000-0000000000b2bench' THEN 70
         WHEN '5e550000-0000-4000-8000-0000000000b3bench' THEN 65
         ELSE 100 END,
       5, TRUE, FALSE
FROM ex;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', TRUE);

DO $$
DECLARE
  feed JSONB := get_circle_feed('UTC');
  pr_key CONSTANT TEXT := 'pr:bbbbbbbb-0000-4000-8000-00000000000b:5e550000-0000-4000-8000-0000000000b2';
  post JSONB;
BEGIN
  -- What posted itself.
  SELECT e INTO post FROM jsonb_array_elements(feed) e WHERE e->>'key' = pr_key;
  ASSERT post IS NOT NULL, 'feed: B''s bench PR is missing';
  ASSERT post->'detail'->'lifts' = '["Bench Press"]'::JSONB, 'feed: a first squat counted as a PR, or bench is missing';
  ASSERT post->>'is_me' = 'false', 'feed: B''s PR marked as A''s';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e WHERE e->>'key' LIKE 'pr:%:5e550000-0000-4000-8000-0000000000b3'),
    'feed: 65 kg after 70 kg counted as a PR';
  ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e
                 WHERE e->>'kind' = 'week' AND e->>'user_id' = 'bbbbbbbb-0000-4000-8000-00000000000b'
                   AND (e->'detail'->>'target')::INT = 1),
    'feed: B''s full week is missing';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e WHERE e->>'key' LIKE 'workouts:bbbbbbbb%'),
    'feed: B''s first workout (8 days ago) is outside the window but posted';
  ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e
                 WHERE e->>'key' = 'workouts:aaaaaaaa-0000-4000-8000-00000000000a:1' AND e->>'is_me' = 'true'),
    'feed: A''s first workout is missing';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(feed) e WHERE e->>'user_id' = 'cccccccc-0000-4000-8000-00000000000c'),
    'feed: C keeps training private but shows up';
  ASSERT feed::TEXT NOT LIKE '%"70%' AND feed::TEXT NOT LIKE '%weight%', 'feed: weights leaked';

  -- Cheer toggles, and only on friends' posts.
  ASSERT toggle_cheer(pr_key) = TRUE, 'toggle_cheer: first cheer didn''t stick';
  SELECT e INTO post FROM jsonb_array_elements(get_circle_feed('UTC')) e WHERE e->>'key' = pr_key;
  ASSERT (post->>'cheers')::INT = 1 AND post->>'cheered_by_me' = 'true', 'feed: the cheer isn''t counted';
  ASSERT toggle_cheer(pr_key) = FALSE, 'toggle_cheer: taking it back failed';
  ASSERT toggle_cheer(pr_key) = TRUE, 'toggle_cheer: cheering again failed';
  BEGIN
    PERFORM toggle_cheer('workouts:aaaaaaaa-0000-4000-8000-00000000000a:1');
    RAISE EXCEPTION 'toggle_cheer: A could cheer itself';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM toggle_cheer('nonsense');
    RAISE EXCEPTION 'toggle_cheer: a malformed key was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
END $$;

-- B sees who cheered.
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', TRUE);

DO $$
DECLARE
  post JSONB;
BEGIN
  ASSERT jsonb_array_length(get_friends_inbox()->'cheers') = 1, 'inbox: B wasn''t told about the cheer';
  SELECT e INTO post FROM jsonb_array_elements(get_circle_feed('UTC')) e
  WHERE e->>'key' = 'pr:bbbbbbbb-0000-4000-8000-00000000000b:5e550000-0000-4000-8000-0000000000b2';
  ASSERT post->>'is_me' = 'true' AND jsonb_array_length(post->'cheer_names') = 1, 'feed: B can''t see who cheered';
  PERFORM mark_cheers_seen();
  ASSERT jsonb_array_length(get_friends_inbox()->'cheers') = 0, 'mark_cheers_seen: the cheer is still unread';
  RAISE NOTICE 'Feed check passed';
END $$;

ROLLBACK;
