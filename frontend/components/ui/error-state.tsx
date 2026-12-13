import { CircleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './button';

interface ErrorStateProps {
  /** What went wrong, in plain words. */
  title?: string;
  /** How to fix it. */
  description?: string;
  /** Runs the failed action again. Without it there is no button. */
  onRetry?: () => void;
  /** `h1` when the error is the whole page. */
  titleAs?: 'p' | 'h1';
  className?: string;
}

/** Shown in place of content that could not load (GEN-16). */
export function ErrorState({
  title = 'This could not be loaded',
  description = 'Check your connection, then try again.',
  onRetry,
  titleAs: Title = 'p',
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-2 px-4 py-12 text-center',
        className,
      )}
    >
      <CircleAlert className="size-6 text-danger" aria-hidden />
      <Title className="text-section">{title}</Title>
      <p className="max-w-prose text-text-2">{description}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
