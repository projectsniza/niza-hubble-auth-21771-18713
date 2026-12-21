import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shown instead of an empty list when the data could not be loaded, so a failure never looks like "no data". */
export default function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 py-10 px-4 text-center text-sm text-muted-foreground">
      <AlertTriangle className="h-6 w-6 text-destructive" />
      <p>Could not load {what}. Nothing has been lost. Check the internet connection and try again.</p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RefreshCw className="h-4 w-4 mr-2" />Retry
      </Button>
    </div>
  );
}
