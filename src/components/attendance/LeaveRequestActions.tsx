import { useAuth } from '@/contexts/AuthContext';
import ConfirmDeleteButton from '@/components/shared/ConfirmDeleteButton';
import EditRecordButton from '@/components/shared/EditRecordButton';
import { validateLeaveRequest } from '@/lib/leaveValidation';
import { updateRecord } from '@/lib/recordChanges';

interface Props {
  request: {
    id: string;
    employee_id: string;
    leave_type_id: string;
    start_date: string;
    end_date: string;
    reason: string | null;
    status: string;
    supporting_document_path?: string | null;
  };
  currentTypeName?: string | null;
  leaveTypes: { id: string; name: string; requires_supporting_document?: boolean | null }[];
  onChanged: () => void;
}

/** Edit and cancel for a leave request that has not been decided yet. */
export default function LeaveRequestActions({ request, currentTypeName, leaveTypes, onChanged }: Props) {
  const { user } = useAuth();
  if (request.status !== 'pending') return null;

  const options = leaveTypes.map((t) => ({ value: t.id, label: t.name }));
  if (!options.some((o) => o.value === request.leave_type_id)) {
    options.unshift({ value: request.leave_type_id, label: currentTypeName || 'Current type' });
  }

  return (
    <div className="flex items-center gap-1">
      <EditRecordButton
        label="Edit leave request"
        title="Edit Leave Request"
        description="You can change the request until it is approved or rejected."
        fields={[
          { key: 'type', label: 'Leave Type', type: 'select', options, required: true },
          { key: 'start', label: 'Start Date', type: 'date', required: true },
          { key: 'end', label: 'End Date', type: 'date', required: true },
          { key: 'reason', label: 'Reason', type: 'textarea' },
        ]}
        initial={{
          type: request.leave_type_id,
          start: request.start_date,
          end: request.end_date,
          reason: request.reason || '',
        }}
        successMessage="Leave request updated"
        onSave={async (v) => {
          const type = leaveTypes.find((t) => t.id === v.type);
          if (v.type !== request.leave_type_id && type?.requires_supporting_document && !request.supporting_document_path) {
            throw new Error(`${type.name} needs a supporting document. Cancel this request and submit a new one with the document.`);
          }
          const problem = await validateLeaveRequest(request.employee_id, String(v.start), String(v.end), request.id);
          if (problem) throw new Error(problem);
          await updateRecord('leave_requests', request.id, {
            leave_type_id: v.type,
            start_date: v.start,
            end_date: v.end,
            reason: String(v.reason).trim() || null,
            last_modified_by: user?.id,
          }, { status: 'pending' });
          onChanged();
        }}
      />
      <ConfirmDeleteButton
        label="Cancel leave request"
        title="Cancel this leave request?"
        description="It will be marked as cancelled and will no longer wait for approval."
        confirmText="Cancel request"
        successMessage="Leave request cancelled"
        onConfirm={async () => {
          await updateRecord('leave_requests', request.id, { status: 'cancelled', last_modified_by: user?.id }, { status: 'pending' });
          onChanged();
        }}
      />
    </div>
  );
}
