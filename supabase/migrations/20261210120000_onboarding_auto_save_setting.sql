-- Onboarding Settings has a switch "Auto-save forms to Documents", stored as the form_type
-- 'auto_save_forms_to_documents'. The database rule did not allow that value, so the switch could never be saved.
-- This only adds the value; no existing row changes.
ALTER TABLE public.onboarding_form_settings DROP CONSTRAINT IF EXISTS onboarding_form_settings_form_type_check;
ALTER TABLE public.onboarding_form_settings ADD CONSTRAINT onboarding_form_settings_form_type_check
  CHECK (form_type IN ('application_form', 'starter_checklist', 'bank_details', 'custom_pages', 'auto_save_forms_to_documents'));
