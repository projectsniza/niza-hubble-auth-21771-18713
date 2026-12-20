-- =====================================================================
--  1. Documents: replace a document, switch its alerts off, shared snooze / acknowledge / complete
--  2. Scheduling "Mark as Left": also deactivate the employee and block their login (and undo it)
--  3. Messaging: the "Message Retention Period" setting really removes old messages
-- Run this BEFORE the new version of the app and the document-expiry-alerts function go live.
-- Safe to run more than once. Nothing is deleted by running it.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Documents
-- ---------------------------------------------------------------------
ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS alerts_enabled boolean NOT NULL DEFAULT true,
  -- "Mark complete" is remembered for that expiry date only, so a new expiry date brings the reminders back.
  ADD COLUMN IF NOT EXISTS alerts_completed_for date,
  ADD COLUMN IF NOT EXISTS alerts_snoozed_until timestamptz,
  ADD COLUMN IF NOT EXISTS alerts_acknowledged_at timestamptz,
  -- The newer document that took this one's place. If that one is deleted, this one is live again.
  ADD COLUMN IF NOT EXISTS replaced_by_id uuid REFERENCES public.documents(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_documents_replaced_by_id
  ON public.documents (replaced_by_id) WHERE replaced_by_id IS NOT NULL;

-- Snooze and acknowledge belong to the date they were pressed for.
CREATE OR REPLACE FUNCTION public.reset_document_alert_state()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.expiry_date IS DISTINCT FROM OLD.expiry_date
     OR NEW.follow_up_date IS DISTINCT FROM OLD.follow_up_date THEN
    NEW.alerts_snoozed_until := NULL;
    NEW.alerts_acknowledged_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reset_document_alert_state ON public.documents;
CREATE TRIGGER reset_document_alert_state
BEFORE UPDATE OF expiry_date, follow_up_date ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.reset_document_alert_state();

-- Documents already "marked complete" in the old way (verified_at with no name; signing always stores a name)
-- keep their state. Only when the expiry date was already close at that moment: otherwise the date was set later
-- and its reminders must still come.
UPDATE public.documents d
SET alerts_completed_for = d.expiry_date
WHERE d.alerts_completed_for IS NULL
  AND d.expiry_date IS NOT NULL
  AND d.verified_at IS NOT NULL
  AND d.verified_by_name IS NULL
  AND d.verified_by_signature IS NULL
  AND d.expiry_date <= d.verified_at::date + COALESCE(
        (SELECT max(i) FROM public.document_follow_up_settings s, unnest(s.follow_up_intervals) AS i), 30);

-- ---------------------------------------------------------------------
-- 2. Mark as Left
-- ---------------------------------------------------------------------
ALTER TABLE public.employee_separations
  ADD COLUMN IF NOT EXISTS previous_status text,
  ADD COLUMN IF NOT EXISTS previous_leaving_date date,
  ADD COLUMN IF NOT EXISTS blocked_login uuid;

-- 3 super admin, 2 HR, 1 store, 0 staff. A custom role counts as its base role.
CREATE OR REPLACE FUNCTION public.login_rank(_user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(max(CASE r WHEN 'super_admin' THEN 3 WHEN 'hr' THEN 2 WHEN 'manager' THEN 1 ELSE 0 END), 0)
  FROM (
    SELECT ur.role::text AS r FROM public.user_roles ur WHERE ur.user_id = _user_id
    UNION ALL
    SELECT c.base_role::text FROM public.profiles p JOIN public.custom_roles c ON c.id = p.custom_role_id WHERE p.id = _user_id
  ) roles
$$;
REVOKE ALL ON FUNCTION public.login_rank(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mark_employee_left(p_employee_id uuid, p_reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  e public.employees%ROWTYPE;
  s public.employee_separations%ROWTYPE;
  v_login uuid;
  v_blocked uuid;
  v_already_left boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You are not signed in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO e FROM public.employees WHERE id = p_employee_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee not found';
  END IF;

  IF (public.has_role(auth.uid(), 'super_admin'::public.app_role)
      OR public.hr_scope_for_branch(e.organization_id, e.branch_id)
      OR public.is_my_store_branch(e.branch_id)) IS NOT TRUE THEN
    RAISE EXCEPTION 'You do not have permission for this employee' USING ERRCODE = '42501';
  END IF;

  v_login := e.user_id;
  IF v_login IS NULL AND COALESCE(btrim(e.email), '') <> '' THEN
    SELECT p.id INTO v_login FROM public.profiles p WHERE lower(p.email) = lower(btrim(e.email)) LIMIT 1;
  END IF;

  IF v_login = auth.uid() THEN
    RAISE EXCEPTION 'You cannot mark yourself as left' USING ERRCODE = '42501';
  END IF;
  -- Nobody can lock out someone at or above their own level (a Super Admin can).
  IF v_login IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'super_admin'::public.app_role)
     AND public.login_rank(v_login) >= public.login_rank(auth.uid()) THEN
    RAISE EXCEPTION 'Ask a Super Admin to mark this person as left: they have an office or store login' USING ERRCODE = '42501';
  END IF;

  IF v_login IS NOT NULL THEN
    UPDATE public.profiles SET is_active = false
    WHERE id = v_login AND is_active IS DISTINCT FROM false
    RETURNING id INTO v_blocked;
  END IF;

  v_already_left := COALESCE(e.status, '') IN ('inactive', 'terminated', 'deleted');

  SELECT * INTO s FROM public.employee_separations
  WHERE employee_id = e.id ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO public.employee_separations (employee_id, branch_id, organization_id, reason, recorded_by)
    VALUES (e.id, e.branch_id, e.organization_id, NULLIF(btrim(p_reason), ''), auth.uid())
    RETURNING * INTO s;
  END IF;

  UPDATE public.employee_separations
  SET previous_status = CASE WHEN v_already_left THEN previous_status ELSE e.status END,
      previous_leaving_date = CASE WHEN v_already_left THEN previous_leaving_date ELSE e.leaving_date END,
      blocked_login = COALESCE(v_blocked, blocked_login)
  WHERE id = s.id;

  IF NOT v_already_left THEN
    UPDATE public.employees
    SET status = 'inactive',
        leaving_date = s.left_on,
        deactivation_reason = COALESCE(NULLIF(btrim(deactivation_reason), ''), 'left_the_job'),
        deactivation_notes = COALESCE(s.reason, deactivation_notes)
    WHERE id = e.id;
  END IF;

  RETURN jsonb_build_object('login_blocked', v_login IS NOT NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.undo_employee_left(p_separation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  s public.employee_separations%ROWTYPE;
BEGIN
  SELECT * INTO s FROM public.employee_separations WHERE id = p_separation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Leaving record not found';
  END IF;
  IF (public.has_role(auth.uid(), 'super_admin'::public.app_role)
      OR public.hr_scope_for_branch(s.organization_id, s.branch_id)) IS NOT TRUE THEN
    RAISE EXCEPTION 'You do not have permission for this employee' USING ERRCODE = '42501';
  END IF;

  -- Only put back what "Mark as Left" itself changed.
  IF s.previous_status IS NOT NULL THEN
    UPDATE public.employees
    SET status = s.previous_status,
        leaving_date = s.previous_leaving_date,
        deactivation_reason = CASE WHEN deactivation_reason = 'left_the_job' THEN NULL ELSE deactivation_reason END,
        deactivation_notes = CASE WHEN deactivation_notes IS NOT DISTINCT FROM s.reason THEN NULL ELSE deactivation_notes END
    WHERE id = s.employee_id AND status = 'inactive';
  END IF;
  IF s.blocked_login IS NOT NULL
     AND (public.has_role(auth.uid(), 'super_admin'::public.app_role)
          OR public.login_rank(s.blocked_login) < public.login_rank(auth.uid())) THEN
    UPDATE public.profiles SET is_active = true WHERE id = s.blocked_login;
  END IF;
  DELETE FROM public.employee_separations WHERE id = s.id;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_employee_left(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_employee_left(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.undo_employee_left(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.undo_employee_left(uuid) TO authenticated;

-- Correcting the "left on" date in Scheduling corrects the employee's leaving date too.
CREATE OR REPLACE FUNCTION public.sync_separation_leaving_date()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.left_on IS DISTINCT FROM OLD.left_on AND NEW.previous_status IS NOT NULL THEN
    UPDATE public.employees SET leaving_date = NEW.left_on
    WHERE id = NEW.employee_id AND leaving_date = OLD.left_on;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sync_separation_leaving_date ON public.employee_separations;
CREATE TRIGGER sync_separation_leaving_date
AFTER UPDATE OF left_on ON public.employee_separations
FOR EACH ROW EXECUTE FUNCTION public.sync_separation_leaving_date();

-- ---------------------------------------------------------------------
-- 3. Message retention
-- ---------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.apply_message_retention()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_text text;
  v_count integer;
BEGIN
  SELECT btrim(setting_value::text, '" ') INTO v_text
  FROM public.message_settings WHERE setting_key = 'message_retention_days';
  -- 0, empty or anything that is not a plain number: keep everything.
  IF v_text IS NULL OR v_text !~ '^[1-9][0-9]{0,4}$' THEN
    RETURN 0;
  END IF;
  DELETE FROM public.messages
  WHERE created_at < now() - make_interval(days => v_text::integer)
    AND is_pinned IS NOT TRUE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_message_retention() FROM PUBLIC, anon, authenticated;

-- The setting came filled in with 365 days but never did anything. Start from 0 (keep forever), so turning this on
-- deletes nothing until a Super Admin chooses a number of days. Only on the first run.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'message-retention') THEN
    UPDATE public.message_settings SET setting_value = to_jsonb('0'::text), updated_at = now()
    WHERE setting_key = 'message_retention_days';
    PERFORM cron.schedule('message-retention', '15 3 * * *', 'SELECT public.apply_message_retention()');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
