'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from './icon-button';

interface DialogProps {
  open: boolean;
  /** Esc, the backdrop and the close button call it. Set `open` to false in it. */
  onClose: () => void;
  title: string;
  description?: string;
  /** False while an action runs: the dialog then stays until it ends. */
  dismissible?: boolean;
  /** `alertdialog` has no close button: the person must choose an answer. */
  role?: 'dialog' | 'alertdialog';
  /** The buttons, the most likely action last. */
  footer?: ReactNode;
  className?: string;
  children?: ReactNode;
}

/**
 * A short task on top of the page. It is the browser's own `<dialog>`: the
 * browser keeps the focus inside, blocks the page behind it, closes on Esc
 * and returns the focus to the button that opened it.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  dismissible = true,
  role = 'dialog',
  footer,
  className,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // Whether the press that ends in the next click started on the backdrop.
  const pressedBackdrop = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  // `showModal` has no attribute in HTML, so React cannot call it for us.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // While an action runs, Esc must not close the dialog. The document listens,
  // not the dialog: the button that was pressed is disabled now, so the focus
  // has left the dialog and its own key events would never fire.
  useEffect(() => {
    if (!open || dismissible) return;
    const blockEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', blockEscape);
    return () => document.removeEventListener('keydown', blockEscape);
  }, [open, dismissible]);

  return (
    <dialog
      ref={ref}
      role={role}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={() => {
        // Closed by the browser (Esc), not by `open`: tell the owner.
        if (open) onClose();
      }}
      // The panel covers the whole dialog, so a target that is the dialog itself
      // is the backdrop. A press in the panel that ends on the backdrop, such as
      // selecting text, also clicks the dialog: both ends must be on the backdrop.
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onPointerUp={(event) => {
        if (event.target !== event.currentTarget)
          pressedBackdrop.current = false;
      }}
      onClick={(event) => {
        const onBackdrop =
          pressedBackdrop.current && event.target === event.currentTarget;
        pressedBackdrop.current = false;
        if (onBackdrop && dismissible) onClose();
      }}
      className={cn(
        'm-auto w-[calc(100%-2*var(--gutter))] max-w-lg translate-y-2 overflow-visible rounded-card bg-surface text-text opacity-0 shadow-3 transition-[opacity,translate,display,overlay] transition-discrete duration-300 open:translate-y-0 open:opacity-100 starting:open:translate-y-2 starting:open:opacity-0',
        'backdrop:bg-overlay backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-300 open:backdrop:opacity-100 starting:open:backdrop:opacity-0',
        className,
      )}
    >
      <div className="relative flex max-h-[calc(100dvh-2*var(--gutter))] flex-col gap-4 overflow-y-auto rounded-card p-6">
        <div className="flex flex-col gap-2">
          <h2
            id={titleId}
            className={cn('text-section', role === 'dialog' && 'pr-10')}
          >
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="text-text-2">
              {description}
            </p>
          )}
        </div>
        {children}
        {footer && (
          <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            {footer}
          </div>
        )}
        {/* Last in the code, so the focus starts on the content. */}
        {role === 'dialog' && (
          <IconButton
            label="Close"
            onClick={onClose}
            disabled={!dismissible}
            className="absolute top-3 right-3"
          >
            <X className="size-5" aria-hidden />
          </IconButton>
        )}
      </div>
    </dialog>
  );
}
