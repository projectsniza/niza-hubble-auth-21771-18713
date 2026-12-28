import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shown instead of a form until its saved answers are loaded, so a blank form can never overwrite them. */
export default function FormLoadNotice({ name, failed, onRetry, onBack }: {
  name: string;
  failed: boolean;
  onRetry: () => void;
  onBack?: () => void;
}) {
  if (!failed) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-3" />
        Loading the {name}...
      </div>
    );
  }
  return (
    <div className="py-12 text-center space-y-4" role="alert">
      <AlertCircle className="h-8 w-8 mx-auto text-destructive" />
      <div>
        <p className="font-semibold">The {name} could not be loaded</p>
        <p className="text-sm text-muted-foreground mt-1">Nothing has been lost. Check your connection and try again.</p>
      </div>
      <div className="flex justify-center gap-2">
        {onBack && <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1.5" />Go back</Button>}
        <Button size="sm" onClick={onRetry}><RefreshCw className="h-4 w-4 mr-1.5" />Try again</Button>
      </div>
    </div>
  );
}
