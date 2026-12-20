-- Permissions for the new Edit / Withdraw buttons.
-- Adds access only: no existing rule is changed or removed, and no data is touched.
-- Safe to run more than once.

-- 1. Correct a recorded customer payment: Super Admin, and HR for the stores they look after.
DROP POLICY IF EXISTS "Admins and HR can correct payments" ON public.customer_payments;
CREATE POLICY "Admins and HR can correct payments" ON public.customer_payments
FOR UPDATE TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR EXISTS (
    SELECT 1 FROM public.customer_monthly_accounts m
    WHERE m.id = customer_payments.monthly_account_id
      AND public.hr_scope_for_branch(m.organization_id, m.branch_id)
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR EXISTS (
    SELECT 1 FROM public.customer_monthly_accounts m
    WHERE m.id = customer_payments.monthly_account_id
      AND public.hr_scope_for_branch(m.organization_id, m.branch_id)
  )
);

-- 2. A store changes its own payment request while nobody has reviewed it.
--    It must stay pending, so a store can never approve its own request.
DROP POLICY IF EXISTS "Managers can edit their pending requests" ON public.payment_approval_requests;
CREATE POLICY "Managers can edit their pending requests" ON public.payment_approval_requests
FOR UPDATE TO authenticated
USING (
  public.has_role(auth.uid(), 'manager'::public.app_role)
  AND requested_by = auth.uid()
  AND status = 'pending'
)
WITH CHECK (
  public.has_role(auth.uid(), 'manager'::public.app_role)
  AND requested_by = auth.uid()
  AND status = 'pending'
  AND approved_amount IS NULL
  AND reviewed_by IS NULL
  AND branch_id IN (SELECT p.branch_id FROM public.profiles p WHERE p.id = auth.uid())
);

-- 3. A submitter changes or withdraws their own document while it waits for review.
DROP POLICY IF EXISTS "Submitters can edit their pending submissions" ON public.document_submissions;
CREATE POLICY "Submitters can edit their pending submissions" ON public.document_submissions
FOR UPDATE TO authenticated
USING (submitted_by = auth.uid() AND status = 'pending')
WITH CHECK (
  submitted_by = auth.uid()
  AND status = 'pending'
  AND reviewed_by IS NULL
  AND (
    NOT public.has_role(auth.uid(), 'manager'::public.app_role)
    OR branch_id IN (SELECT p.branch_id FROM public.profiles p WHERE p.id = auth.uid())
  )
);

DROP POLICY IF EXISTS "Submitters can withdraw their pending submissions" ON public.document_submissions;
CREATE POLICY "Submitters can withdraw their pending submissions" ON public.document_submissions
FOR DELETE TO authenticated
USING (submitted_by = auth.uid() AND status = 'pending');

-- 4. The person who made a group chat can remove members from it.
DROP POLICY IF EXISTS "Group creators can remove members" ON public.conversation_participants;
CREATE POLICY "Group creators can remove members" ON public.conversation_participants
FOR DELETE TO authenticated
USING (
  conversation_id IN (
    SELECT c.id FROM public.conversations c
    WHERE c.created_by = auth.uid() AND c.is_group
  )
);
