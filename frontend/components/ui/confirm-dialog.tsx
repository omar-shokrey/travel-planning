'use client';

import { Button } from './button';
import { Dialog } from './dialog';
import { FieldError } from './field';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** A question, such as "Cancel this booking?". */
  title: string;
  /** What will happen, and whether it can be undone. */
  description: string;
  /** Names the action: "Cancel booking", never "OK" or "Yes". */
  confirmLabel: string;
  /** Change it when "Cancel" could mean the action itself: "Keep booking". */
  cancelLabel?: string;
  /** False for an action that destroys nothing: the button is then not red. */
  destructive?: boolean;
  /** The action is running. The dialog cannot be closed until it ends. */
  pending?: boolean;
  /** Why the action failed. The dialog stays open, so it can be tried again. */
  error?: string;
}

/**
 * Asks before an action that is hard to undo (GEN-03). The focus starts on
 * the safe answer, so pressing Enter by mistake changes nothing.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = true,
  pending = false,
  error,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      dismissible={!pending}
      role="alertdialog"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={pending}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {/* Always there, so a new error is announced. Empty, it takes no space. */}
      <div role="alert" className="empty:-mt-4">
        {error && <FieldError>{error}</FieldError>}
      </div>
    </Dialog>
  );
}
