-- One-off data fix (run once in the Supabase SQL editor; this is not a migration).
--
-- On 10 Dec 2026 (12:38-12:52) six Welcome Shepherds Bush staff who had resigned were opened from
-- Approved Contracts and their onboarding steps were completed, which set them back to 'active'.
-- Their "resigned" reason was kept. None has had a shift since 20 Nov 2026.
-- This puts them back to 'inactive', as they were. Nothing else changes: reason, documents, contracts,
-- timesheets and history stay as they are. None of them has a login, so no account is affected.
--
-- It only touches a row that is still active with the reason 'resigned', so running it twice is harmless.

UPDATE public.employees
   SET status = 'inactive', updated_at = now()
 WHERE status = 'active'
   AND deactivation_reason = 'resigned'
   AND id IN (
     '2aabc9c8-4c89-46b3-890b-d52000570308',  -- MITHESH PONNUDURAI PANDIAN
     'ca285284-8b1b-47f1-8473-e57870f2d26b',  -- JENITH SELVAM
     '56533341-0b8f-4acd-8038-a45390813847',  -- BHARATHVAJ BASKARAN
     'ef48c224-5f06-4abd-a3a0-5422bbe85938',  -- THANUSHAN LOGANATHAN
     '61a8dbe9-94fc-449e-b86a-697d9e73c179',  -- NIHIL KANDASAMY VASUDEVAN
     '8621c4e3-080c-44f2-b458-8e4ea6d00689'   -- Sushmitha Murugesan
   )
RETURNING first_name, last_name, status;
-- Expect 6 rows.
