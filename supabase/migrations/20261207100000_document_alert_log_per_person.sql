-- Document expiry / follow-up emails: remember what was sent PER PERSON.
-- Before, the log was per document: once any one person had been emailed about a step, nobody else ever was,
-- so a login given Documents access later (or added to a custom role later) never received those alerts.
--
-- Existing rows get the zero id, which the email job reads as "already sent to everyone", so nobody is sent a
-- second email for a step they were already told about.
ALTER TABLE public.document_alert_log
  ADD COLUMN IF NOT EXISTS recipient_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';

-- Drop the old one-row-per-document-step rule, whatever name Postgres gave it.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.document_alert_log'::regclass AND contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE public.document_alert_log DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

DROP INDEX IF EXISTS public.document_alert_log_step_per_person;
CREATE UNIQUE INDEX document_alert_log_step_per_person
  ON public.document_alert_log (document_id, kind, due_date, interval_days, recipient_id);
