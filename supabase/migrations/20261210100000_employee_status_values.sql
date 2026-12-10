-- The app uses these employee statuses (badges, labels and lists for them already exist):
--   'awaiting_approval'  contract sent for approval      'awaiting_signature'  waiting for the employee to sign
--   'on_leave'           chosen in Edit Employee
-- The database rule only allowed pending / onboarding / active / inactive / terminated, so saving any of the three
-- failed with: new row for relation "employees" violates check constraint "employees_status_check".
-- This only widens what is allowed; no employee record is changed.
ALTER TABLE public.employees DROP CONSTRAINT IF EXISTS employees_status_check;
ALTER TABLE public.employees ADD CONSTRAINT employees_status_check
  CHECK (status IN ('pending', 'onboarding', 'awaiting_approval', 'awaiting_signature', 'active', 'on_leave', 'inactive', 'terminated'));
