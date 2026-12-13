'use client';

import { CircleCheck, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';

interface Removed {
  /** What "Undo" saves again, or `null` when it cannot be saved again. */
  target: Schemas['AddFavouriteDto'] | null;
  /** Someone who removed it with the keyboard goes on from "Undo". */
  focusUndo: boolean;
}

type ShowRemoved = (removed: Removed) => void;

/** The same time as the shared toast. */
const VISIBLE_MS = 6000;

const RemovedToastContext = createContext<ShowRemoved | null>(null);

export function useRemovedToast(): ShowRemoved {
  const show = useContext(RemovedToastContext);
  if (!show)
    throw new Error('useRemovedToast needs a RemovedToastProvider above it');
  return show;
}

/**
 * "Removed from favourites" with "Undo" (BON-02). It looks like the shared
 * toast, which shows text only and has no place for an action. Only the last
 * removal can be undone.
 */
export function RemovedToastProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<{ key: number; removed: Removed } | null>(
    null,
  );
  const nextKey = useRef(0);

  const show = useCallback<ShowRemoved>((removed) => {
    // A new key starts the time again and puts the focus on the new "Undo".
    setShown({ key: nextKey.current++, removed });
  }, []);
  const close = useCallback(() => setShown(null), []);

  return (
    <RemovedToastContext value={show}>
      {/* Always on the page: screen readers only announce changes inside it.
          Under the shared toasts, so an error is never covered. */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center p-4"
      >
        {shown && (
          <RemovedToast key={shown.key} {...shown.removed} onClose={close} />
        )}
      </div>
      {children}
    </RemovedToastContext>
  );
}

function RemovedToast({
  target,
  focusUndo,
  onClose,
}: Removed & { onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const undoButton = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (focusUndo) undoButton.current?.focus();
  }, [focusUndo]);

  // It waits while someone reads it or is about to press "Undo".
  useEffect(() => {
    if (paused || pending) return;
    const timer = setTimeout(onClose, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [onClose, paused, pending]);

  async function undo(body: Schemas['AddFavouriteDto']) {
    setPending(true);
    try {
      await api.post('/favourites', body);
      toast('Saved to favourites again');
      router.refresh();
    } catch (error) {
      toast(toApiError(error).message, 'error');
    }
    onClose();
  }

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-surface py-2 pr-2 pl-4 text-text shadow-3 transition-[opacity,translate] duration-300 starting:translate-y-2 starting:opacity-0"
    >
      <CircleCheck className="size-5 shrink-0 text-success" aria-hidden />
      <p className="flex-1">Removed from favourites</p>
      {target && (
        <Button
          ref={undoButton}
          variant="secondary"
          size="sm"
          loading={pending}
          onClick={() => void undo(target)}
        >
          Undo
        </Button>
      )}
      <IconButton label="Close message" onClick={onClose}>
        <X className="size-5" aria-hidden />
      </IconButton>
    </div>
  );
}
