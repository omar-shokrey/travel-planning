'use client';

import { CircleAlert, CircleCheck, X } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { IconButton } from './icon-button';

type ToastTone = 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

type ShowToast = (message: string, tone?: ToastTone) => void;

const VISIBLE_MS = 6000;
const MAX_TOASTS = 3;

const ToastContext = createContext<ShowToast | null>(null);

/** `const toast = useToast(); toast('Booking cancelled');` */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast needs a ToastProvider above it');
  return show;
}

/**
 * Short messages about an action that just ended (GEN-16). An error that needs
 * an answer belongs next to the field or in the dialog, not here.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const show = useCallback<ShowToast>((message, tone = 'success') => {
    const id = nextId.current++;
    setToasts((now) => [...now, { id, message, tone }].slice(-MAX_TOASTS));
  }, []);

  const remove = useCallback((id: number) => {
    setToasts((now) => now.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      {/* Always on the page: screen readers only announce changes inside it. */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} {...toast} onRemove={remove} />
        ))}
      </div>
    </ToastContext>
  );
}

function Toast({
  id,
  message,
  tone,
  onRemove,
}: ToastItem & { onRemove: (id: number) => void }) {
  const [paused, setPaused] = useState(false);

  // An error stays until it is closed. The others wait while someone reads them.
  useEffect(() => {
    if (tone === 'error' || paused) return;
    const timer = setTimeout(() => onRemove(id), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [id, onRemove, paused, tone]);

  const Icon = tone === 'error' ? CircleAlert : CircleCheck;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-surface py-2 pr-2 pl-4 text-text shadow-3 transition-[opacity,translate] duration-300 starting:translate-y-2 starting:opacity-0"
    >
      <Icon
        className={
          tone === 'error'
            ? 'size-5 shrink-0 text-danger'
            : 'size-5 shrink-0 text-success'
        }
        aria-hidden
      />
      <p className="flex-1">{message}</p>
      <IconButton label="Close message" onClick={() => onRemove(id)}>
        <X className="size-5" aria-hidden />
      </IconButton>
    </div>
  );
}
