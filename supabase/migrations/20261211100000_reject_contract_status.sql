-- Rejecting a contract put the employee's status to 'in_progress', which the employees status rule does not allow.
-- Since 'awaiting_approval' became a valid status (20261210100000), rejecting such a contract would fail completely.
-- Same function as before; the only change is that the employee goes back to 'onboarding' so the store can fix and resend.
CREATE OR REPLACE FUNCTION public.reject_contract(p_approval_id uuid, p_reason text)
RETURNS public.contract_approvals
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _row public.contract_approvals;
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only a Super Admin can reject contracts' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(NULLIF(trim(p_reason), ''), '') = '' THEN RAISE EXCEPTION 'A rejection reason is required'; END IF;
  SELECT * INTO _row FROM public.contract_approvals WHERE id = p_approval_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Contract not found'; END IF;
  IF _row.status <> 'pending' THEN RAISE EXCEPTION 'Only a submitted contract can be rejected (current status: %)', _row.status; END IF;

  UPDATE public.contract_approvals SET
    status = 'rejected', approved_by = auth.uid(), approved_at = now(),
    rejection_reason = p_reason, updated_at = now()
  WHERE id = p_approval_id RETURNING * INTO _row;

  -- Put the employee back where HR can fix and resubmit (they must not vanish from the lists).
  UPDATE public.employee_onboarding SET contract_submitted_for_approval = false, contract_approved = false
   WHERE employee_id = _row.employee_id;
  UPDATE public.employees SET status = 'onboarding', updated_at = now()
   WHERE id = _row.employee_id AND status IN ('waiting_approval', 'awaiting_approval');

  PERFORM public._contract_log(_row.id, _row.employee_id, 'reject', NULL, NULL, NULL, p_reason);
  RETURN _row;
END;
$$;
