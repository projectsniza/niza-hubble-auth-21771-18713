import { ShieldX } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import AppWorkflowsGuide from '@/features/app-workflows/AppWorkflowsGuide';

/** App Workflows: interactive guide to every role, module, screen and workflow. Super Admin only. */
export default function AppWorkflows() {
  const { user } = useAuth();
  if (user?.role !== 'super_admin') {
    return (
      <div className="p-8">
        <Alert variant="destructive">
          <ShieldX className="h-4 w-4" />
          <AlertDescription>App Workflows is only available to a Super Admin.</AlertDescription>
        </Alert>
      </div>
    );
  }
  return <AppWorkflowsGuide />;
}
