-- 015: Phone (lock-screen) notifications through Web Push.
--
-- What's sent:
--   * Friends, right away: a nudge, a cheer on your milestone, a shared plan.
--   * One evening reminder at 6 pm in the athlete's own time zone, only if
--     they haven't trained today and the weekly goal isn't met yet.
-- Records, quests and stamps are not pushed: they happen in the app.
--
-- How: each phone's push address lives in push_subscriptions (written only
-- through the functions below). Database hooks and a cron job call the
-- send-push Edge Function through pg_net. The calls carry no secret: the
-- function checks every request against the database itself (the row must
-- exist, be recent and not yet pushed; reminders are claimed once a day),
-- so a stray call can't send anything that wasn't due anyway.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

-- 1. Push addresses ----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  endpoint TEXT PRIMARY KEY CHECK (endpoint LIKE 'https://%' AND char_length(endpoint) <= 1000),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL CHECK (char_length(p256dh) <= 200),
  auth TEXT NOT NULL CHECK (char_length(auth) <= 100),
  tz TEXT NOT NULL DEFAULT 'UTC' CHECK (char_length(tz) <= 64),
  -- Settings › Notifications: "Workout reminders" and "Friends".
  reminders BOOLEAN NOT NULL DEFAULT TRUE,
  friends BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON public.push_subscriptions (user_id);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
-- No policies: only the functions below and the Edge Function (service role) touch it.

-- This phone, for the signed-in athlete. An address that belonged to
-- someone else (a shared phone, a new sign-in) moves to whoever saves it.
CREATE OR REPLACE FUNCTION public.save_push_subscription(
  p_endpoint TEXT, p_p256dh TEXT, p_auth TEXT, p_tz TEXT, p_reminders BOOLEAN, p_friends BOOLEAN
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  INSERT INTO public.push_subscriptions AS s (endpoint, user_id, p256dh, auth, tz, reminders, friends)
  VALUES (p_endpoint, uid, p_p256dh, p_auth, public.friends_safe_tz(p_tz), COALESCE(p_reminders, TRUE), COALESCE(p_friends, TRUE))
  ON CONFLICT (endpoint) DO UPDATE SET
    user_id = uid, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, tz = EXCLUDED.tz,
    reminders = EXCLUDED.reminders, friends = EXCLUDED.friends, updated_at = now();
  -- Ten phones is plenty; forget the oldest beyond that.
  DELETE FROM public.push_subscriptions
  WHERE user_id = uid AND endpoint IN (
    SELECT endpoint FROM public.push_subscriptions WHERE user_id = uid
    ORDER BY updated_at DESC OFFSET 10
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_push_subscription(p_endpoint TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.push_subscriptions WHERE endpoint = p_endpoint AND user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.save_push_subscription(TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_push_subscription(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_push_subscription(TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_push_subscription(TEXT) TO authenticated;

-- 2. Bookkeeping: what's been pushed ----------------------------------------------

ALTER TABLE public.nudges ADD COLUMN IF NOT EXISTS pushed_at TIMESTAMPTZ;
ALTER TABLE public.plan_shares ADD COLUMN IF NOT EXISTS pushed_at TIMESTAMPTZ;
ALTER TABLE public.cheers ADD COLUMN IF NOT EXISTS pushed_at TIMESTAMPTZ;

-- One evening reminder per athlete per local day.
CREATE TABLE IF NOT EXISTS public.push_log (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (char_length(kind) <= 40),
  day DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, day)
);
ALTER TABLE public.push_log ENABLE ROW LEVEL SECURITY;

-- 3. Calling the Edge Function --------------------------------------------------

CREATE OR REPLACE FUNCTION public.push_request(p_body JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM net.http_post(
    url := 'https://uwslzbfqwfqnawchtnkc.supabase.co/functions/v1/send-push',
    body := p_body,
    headers := '{"Content-Type": "application/json"}'::JSONB,
    timeout_milliseconds := 5000
  );
END;
$$;
REVOKE ALL ON FUNCTION public.push_request(JSONB) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.push_wanted(p_user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = p_user AND friends);
$$;
REVOKE ALL ON FUNCTION public.push_wanted(UUID) FROM PUBLIC, anon, authenticated;

-- Friends' actions: only when the recipient has a phone that wants them.
CREATE OR REPLACE FUNCTION public.push_on_friend_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.push_wanted(NEW.to_user) THEN
    PERFORM public.push_request(
      CASE TG_TABLE_NAME
        WHEN 'nudges' THEN jsonb_build_object('type', 'nudge', 'id', NEW.id::TEXT)
        WHEN 'plan_shares' THEN jsonb_build_object('type', 'share', 'id', NEW.id::TEXT)
        ELSE jsonb_build_object('type', 'cheer', 'key', NEW.milestone_key, 'from', NEW.from_user)
      END
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS push_on_nudge ON public.nudges;
CREATE TRIGGER push_on_nudge AFTER INSERT ON public.nudges
  FOR EACH ROW EXECUTE FUNCTION public.push_on_friend_event();
DROP TRIGGER IF EXISTS push_on_plan_share ON public.plan_shares;
CREATE TRIGGER push_on_plan_share AFTER INSERT ON public.plan_shares
  FOR EACH ROW EXECUTE FUNCTION public.push_on_friend_event();
DROP TRIGGER IF EXISTS push_on_cheer ON public.cheers;
CREATE TRIGGER push_on_cheer AFTER INSERT ON public.cheers
  FOR EACH ROW EXECUTE FUNCTION public.push_on_friend_event();

-- 4. The evening reminder ----------------------------------------------------------

-- Athletes for whom it's 6:00–6:29 pm now, who haven't trained today and
-- haven't met this week's goal, with reminders on and none sent today.
CREATE OR REPLACE FUNCTION public.due_evening_reminders()
RETURNS TABLE (user_id UUID, local_day DATE, days_this_week INTEGER, weekly_target INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH due AS (
    SELECT DISTINCT ON (s.user_id) s.user_id, s.tz
    FROM public.push_subscriptions s
    WHERE s.reminders
      AND EXTRACT(HOUR FROM now() AT TIME ZONE s.tz) = 18
      AND EXTRACT(MINUTE FROM now() AT TIME ZONE s.tz) < 30
    ORDER BY s.user_id, s.updated_at DESC
  )
  SELECT d.user_id, (now() AT TIME ZONE d.tz)::DATE, w.days_this_week,
         GREATEST(1, LEAST(7, COALESCE(p.training_days_per_week, 3)))
  FROM due d
  CROSS JOIN LATERAL public.friends_member_week(d.user_id, d.tz) w
  LEFT JOIN public.profiles p ON p.id = d.user_id
  WHERE NOT w.trained_today
    AND w.days_this_week < GREATEST(1, LEAST(7, COALESCE(p.training_days_per_week, 3)))
    AND NOT EXISTS (
      SELECT 1 FROM public.push_log l
      WHERE l.user_id = d.user_id AND l.kind = 'evening' AND l.day = (now() AT TIME ZONE d.tz)::DATE
    );
$$;

-- Claim a once-a-day push; true only for the first claim.
CREATE OR REPLACE FUNCTION public.claim_push(p_user UUID, p_kind TEXT, p_day DATE)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.push_log (user_id, kind, day) VALUES (p_user, p_kind, p_day);
  RETURN TRUE;
EXCEPTION WHEN unique_violation THEN
  RETURN FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.due_evening_reminders() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_push(UUID, TEXT, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.due_evening_reminders() TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_push(UUID, TEXT, DATE) TO service_role;

-- Every half hour, so half-hour time zones (India) get 6:00 pm too.
SELECT cron.unschedule('physiqx-evening-reminders')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'physiqx-evening-reminders');
SELECT cron.schedule(
  'physiqx-evening-reminders',
  '*/30 * * * *',
  $$SELECT public.push_request('{"type": "evening"}'::JSONB)$$
);
