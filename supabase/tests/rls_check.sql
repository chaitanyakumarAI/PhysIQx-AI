-- PhysIQx AI — cross-account security check (row level security)
--
-- Paste into Dashboard → SQL Editor → New Query and Run. It changes
-- nothing: two throwaway users and their rows are created inside a
-- transaction that is rolled back at the end.
--
-- Pass: the run finishes with "RLS check passed" in the messages.
-- Fail: it stops with an error naming the check that leaked.
--
-- What it proves, acting as athlete A against athlete B's data:
--   A sees none of B's rows, can't write rows for B, can't change or
--   delete B's rows, and B's rows never appear in A's restore pages.
-- Covers profiles, sessions, cardio_logs, weigh_ins, plans,
-- xp_transactions, (after migration 008) media_items and the
-- athlete-media bucket, and (after migration 011) the friends tables:
-- strangers can't see each other, nudge or share; friends see only
-- each other's week; (after 012) the privacy switches hold; (after 013)
-- cheers can't be forged and the feed shows only you and your friends.

BEGIN;

-- Fixtures (as the dashboard's admin role) ---------------------------------
INSERT INTO auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('aaaaaaaa-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-check-a@example.invalid', '{}', '{"name":"RLS A"}', NOW(), NOW()),
  ('bbbbbbbb-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-check-b@example.invalid', '{}', '{"name":"RLS B"}', NOW(), NOW()),
  ('cccccccc-0000-4000-8000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-check-c@example.invalid', '{}', '{"name":"RLS C"}', NOW(), NOW()),
  ('dddddddd-0000-4000-8000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-check-d@example.invalid', '{}', '{"name":"RLS D"}', NOW(), NOW());
-- C keeps training days private; D has closed their invite link.
UPDATE profiles SET settings = COALESCE(settings, '{}'::JSONB) || '{"privacyPreferences":{"circle-activity-sharing":false}}'::JSONB
WHERE id = 'cccccccc-0000-4000-8000-00000000000c';
UPDATE profiles SET settings = COALESCE(settings, '{}'::JSONB) || '{"privacyPreferences":{"friend-requests":false}}'::JSONB
WHERE id = 'dddddddd-0000-4000-8000-00000000000d';
INSERT INTO cardio_logs (user_id, client_ref, source, activity_type, duration_minutes)
VALUES ('cccccccc-0000-4000-8000-00000000000c', 'gpx:rls-c', 'gpx', 'run', 30);

INSERT INTO sessions (user_id, client_ref, template_name, status, completed_at)
VALUES ('bbbbbbbb-0000-4000-8000-00000000000b', 'rls-b-workout', 'B workout', 'completed', NOW());
INSERT INTO cardio_logs (user_id, client_ref, source, activity_type, duration_minutes)
VALUES ('bbbbbbbb-0000-4000-8000-00000000000b', 'gpx:rls-b', 'gpx', 'run', 30);
INSERT INTO weigh_ins (user_id, date, weight_kg)
VALUES ('bbbbbbbb-0000-4000-8000-00000000000b', '2026-11-01', 80);
INSERT INTO plans (user_id, client_ref, payload)
VALUES ('bbbbbbbb-0000-4000-8000-00000000000b', 'plan-rls-b', '{"id":"plan-rls-b","name":"B","days":[]}');
INSERT INTO xp_transactions (user_id, amount, source_type, source_ref)
VALUES ('bbbbbbbb-0000-4000-8000-00000000000b', 100, 'workout_complete', 'rls-b');

DO $$
BEGIN
  IF to_regclass('public.media_items') IS NOT NULL THEN
    EXECUTE $sql$
      INSERT INTO media_items (user_id, client_ref, kind, storage_path)
      VALUES ('bbbbbbbb-0000-4000-8000-00000000000b', 'avatar-1-rlsb', 'avatar',
              'bbbbbbbb-0000-4000-8000-00000000000b/avatar-1-rlsb')
    $sql$;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.friend_invites') IS NOT NULL THEN
    EXECUTE $sql$
      INSERT INTO friend_invites (user_id, code)
      VALUES ('bbbbbbbb-0000-4000-8000-00000000000b', 'BBBBRLS2'),
             ('cccccccc-0000-4000-8000-00000000000c', 'CCCCRLS3'),
             ('dddddddd-0000-4000-8000-00000000000d', 'DDDDRLS4')
    $sql$;
  END IF;
END $$;

-- Become athlete A ---------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', TRUE);

DO $$
DECLARE
  b CONSTANT UUID := 'bbbbbbbb-0000-4000-8000-00000000000b';
  a CONSTANT UUID := 'aaaaaaaa-0000-4000-8000-00000000000a';
  n INTEGER;
  page JSONB;
BEGIN
  ASSERT auth.uid() = a, 'setup: not acting as athlete A';

  -- 1. Reads: none of B's rows are visible.
  ASSERT (SELECT count(*) FROM profiles WHERE id = b) = 0, 'profiles: A can read B';
  ASSERT (SELECT count(*) FROM sessions WHERE user_id = b) = 0, 'sessions: A can read B';
  ASSERT (SELECT count(*) FROM cardio_logs WHERE user_id = b) = 0, 'cardio_logs: A can read B';
  ASSERT (SELECT count(*) FROM weigh_ins WHERE user_id = b) = 0, 'weigh_ins: A can read B';
  ASSERT (SELECT count(*) FROM plans WHERE user_id = b) = 0, 'plans: A can read B';
  ASSERT (SELECT count(*) FROM xp_transactions WHERE user_id = b) = 0, 'xp_transactions: A can read B';

  -- 2. Writes for B are refused (RLS raises insufficient_privilege, 42501).
  BEGIN
    INSERT INTO weigh_ins (user_id, date, weight_kg) VALUES (b, '2026-11-02', 70);
    RAISE EXCEPTION 'weigh_ins: A could insert a row for B';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO plans (user_id, client_ref, payload) VALUES (b, 'plan-rls-a-for-b', '{}');
    RAISE EXCEPTION 'plans: A could insert a row for B';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO sessions (user_id, client_ref, template_name, status) VALUES (b, 'rls-a-for-b', 'x', 'completed');
    RAISE EXCEPTION 'sessions: A could insert a row for B';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO cardio_logs (user_id, client_ref, source, activity_type, duration_minutes) VALUES (b, 'gpx:rls-a-for-b', 'gpx', 'run', 10);
    RAISE EXCEPTION 'cardio_logs: A could insert a row for B';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  -- XP is append-only through save_workout_session; nobody inserts directly.
  BEGIN
    INSERT INTO xp_transactions (user_id, amount, source_type, source_ref) VALUES (a, 999, 'pr', 'rls-self-grant');
    RAISE EXCEPTION 'xp_transactions: A could grant itself XP';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 3. Updates and deletes of B's rows touch nothing.
  UPDATE weigh_ins SET weight_kg = 1 WHERE user_id = b;
  GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'weigh_ins: A updated B';
  UPDATE plans SET deleted_at = NOW() WHERE user_id = b;
  GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'plans: A tombstoned B';
  UPDATE sessions SET template_name = 'hacked' WHERE user_id = b;
  GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'sessions: A updated B';
  UPDATE profiles SET name = 'hacked' WHERE id = b;
  GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'profiles: A updated B';
  DELETE FROM cardio_logs WHERE user_id = b;
  GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'cardio_logs: A deleted B';

  -- 4. Restore pages carry only A's data.
  page := get_ledger_changes('{}'::JSONB, 500);
  ASSERT jsonb_array_length(page->'sessions') = 0, 'get_ledger_changes: B sessions in A''s page';
  ASSERT jsonb_array_length(page->'cardio') = 0, 'get_ledger_changes: B cardio in A''s page';
  ASSERT jsonb_array_length(page->'weigh_ins') = 0, 'get_ledger_changes: B weigh-ins in A''s page';
  ASSERT jsonb_array_length(page->'plans') = 0, 'get_ledger_changes: B plans in A''s page';

  -- 5. Media (migration 008), when it's applied.
  IF to_regclass('public.media_items') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM media_items WHERE user_id = $1' INTO n USING b;
    ASSERT n = 0, 'media_items: A can read B';
    page := get_media_changes('{}'::JSONB, 500);
    ASSERT jsonb_array_length(page->'media') = 0, 'get_media_changes: B media in A''s page';
    BEGIN
      EXECUTE 'INSERT INTO media_items (user_id, client_ref, kind, storage_path) VALUES ($1, $2, $3, $4)'
        USING b, 'avatar-2-rlsa', 'avatar', b::TEXT || '/avatar-2-rlsa';
      RAISE EXCEPTION 'media_items: A could insert a row for B';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      INSERT INTO storage.objects (bucket_id, name) VALUES ('athlete-media', b::TEXT || '/planted.jpg');
      RAISE EXCEPTION 'storage: A could write into B''s folder';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    ASSERT (SELECT count(*) FROM storage.objects WHERE bucket_id = 'athlete-media' AND name LIKE b::TEXT || '/%') = 0,
      'storage: A can list B''s folder';
  END IF;

  -- 6. Friends (migration 011), when it's applied.
  IF to_regclass('public.friendships') IS NOT NULL THEN
    ASSERT (SELECT count(*) FROM friend_invites WHERE user_id = b) = 0, 'friend_invites: A can read B''s code';
    ASSERT (SELECT count(*) FROM get_circle('UTC')) = 1, 'get_circle: a stranger is in A''s circle';
    ASSERT send_nudge(b, 'UTC') = 'not_friends', 'send_nudge: A could nudge a stranger';
    ASSERT share_plan(ARRAY[b], '{"id":"p","name":"P","days":[]}'::JSONB) = 0, 'share_plan: A could share with a stranger';
    BEGIN
      INSERT INTO friendships (user_a, user_b) VALUES (LEAST(a, b), GREATEST(a, b));
      RAISE EXCEPTION 'friendships: A could insert a friendship directly';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      INSERT INTO nudges (from_user, to_user) VALUES (b, a);
      RAISE EXCEPTION 'nudges: A could forge a nudge from B';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    ASSERT (SELECT status FROM accept_invite(my_invite_code())) = 'self', 'accept_invite: A could befriend itself';
    ASSERT (SELECT status FROM accept_invite('NOPE2345')) = 'not_found', 'accept_invite: unknown code accepted';
    -- With B's link, A and B become friends, and A sees B's week only.
    ASSERT (SELECT status FROM accept_invite('bbbb-rls2')) = 'added', 'accept_invite: B''s link didn''t work';
    ASSERT (SELECT count(*) FROM get_circle('UTC')) = 2, 'get_circle: B missing after accepting';
    ASSERT (SELECT days_this_week FROM get_circle('UTC') WHERE user_id = b) = 1, 'get_circle: B''s week is wrong';
    ASSERT send_nudge(b, 'UTC') = 'trained_today', 'send_nudge: A could nudge B, who trained today';
    ASSERT (SELECT count(*) FROM sessions WHERE user_id = b) = 0, 'sessions: friendship exposed B''s workouts';
    PERFORM remove_friend(b);
    ASSERT (SELECT count(*) FROM get_circle('UTC')) = 1, 'remove_friend: B still in A''s circle';
  END IF;

  -- 7. Privacy switches (migration 012), when it's applied.
  IF to_regclass('public.friend_timezones') IS NOT NULL THEN
    ASSERT (SELECT count(*) FROM friend_timezones) = 0, 'friend_timezones: A can read time zones';
    -- C keeps days private: friends see C, but not C's training.
    ASSERT (SELECT status FROM accept_invite('CCCCRLS3')) = 'added', 'accept_invite: C''s link didn''t work';
    ASSERT (SELECT shares_days IS FALSE AND days_this_week IS NULL AND trained_today IS NULL AND last_trained_on IS NULL
            FROM get_circle('UTC') WHERE user_id = 'cccccccc-0000-4000-8000-00000000000c'),
      'get_circle: C''s private days were shown';
    ASSERT send_nudge('cccccccc-0000-4000-8000-00000000000c', 'UTC') = 'sent', 'send_nudge: nudging C revealed C''s training';
    -- D closed their link: no preview, no adding.
    ASSERT (SELECT count(*) FROM invite_preview('DDDDRLS4')) = 0, 'invite_preview: D''s closed link still previews';
    ASSERT (SELECT status FROM accept_invite('DDDDRLS4')) = 'closed', 'accept_invite: D''s closed link still works';
  END IF;

  -- 7b. Milestone feed and Cheer (migration 013), when it's applied.
  IF to_regclass('public.cheers') IS NOT NULL THEN
    ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(get_circle_feed('UTC')) e WHERE e->>'user_id' = b::TEXT),
      'get_circle_feed: a stranger''s milestones are in A''s feed';
    BEGIN
      INSERT INTO cheers (milestone_key, from_user, to_user) VALUES ('workouts:' || b::TEXT || ':1', a, b);
      RAISE EXCEPTION 'cheers: A could insert a cheer directly';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM toggle_cheer('workouts:' || b::TEXT || ':1');
      RAISE EXCEPTION 'toggle_cheer: A could cheer a stranger';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM toggle_cheer('workouts:cccccccc-0000-4000-8000-00000000000c:1');
      RAISE EXCEPTION 'toggle_cheer: A could cheer C, who keeps training private';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END IF;

  -- 8. Sanity: A can still use its own data (the checks above aren't vacuous).
  INSERT INTO weigh_ins (user_id, date, weight_kg) VALUES (a, '2026-11-02', 75);
  ASSERT (SELECT count(*) FROM weigh_ins WHERE user_id = a) = 1, 'weigh_ins: A cannot write its own row';

  RAISE NOTICE 'RLS check passed';
END $$;

ROLLBACK;
