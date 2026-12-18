import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

type ToastTone = 'success' | 'danger';

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
  closing?: boolean;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export const TOAST_DURATION_MS = 5000;
export const TOAST_EXIT_MS = 160;

/** Provedor global de notificações em fila FIFO, exibindo uma mensagem por vez. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const activeToast = queue[0] ?? null;
  const activeId = activeToast?.id ?? null;
  const activeClosing = Boolean(activeToast?.closing);

  const dismiss = useCallback((id: number) => {
    setQueue((prev) => {
      let changed = false;
      const next = prev.map((t) => {
        if (t.id !== id || t.closing) return t;
        changed = true;
        return { ...t, closing: true };
      });
      return changed ? next : prev;
    });
  }, []);

  const push = useCallback((tone: ToastTone, message: string) => {
    const id = nextId.current++;
    setQueue((prev) => [...prev, { id, tone, message }]);
  }, []);

  useEffect(() => {
    if (activeId === null) return;

    if (activeClosing) {
      const exitTimer = window.setTimeout(() => {
        setQueue((prev) => prev.filter((t) => t.id !== activeId));
      }, TOAST_EXIT_MS);
      return () => window.clearTimeout(exitTimer);
    }

    const autoDismissTimer = window.setTimeout(() => {
      dismiss(activeId);
    }, TOAST_DURATION_MS);
    return () => window.clearTimeout(autoDismissTimer);
  }, [activeId, activeClosing, dismiss]);

  const api = useMemo<ToastApi>(
    () => ({ success: (m) => push('success', m), error: (m) => push('danger', m) }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 max-lg:top-[calc(4rem+env(safe-area-inset-top))] max-lg:bottom-auto max-lg:inset-x-3 max-lg:mx-auto max-lg:w-auto max-lg:max-w-md z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
        aria-live="polite"
      >
        {activeToast && (
          <div
            key={activeToast.id}
            role={activeToast.tone === 'danger' ? 'alert' : 'status'}
            className={cn(
              activeToast.closing ? 'animate-toast-out' : 'animate-toast-in',
              'pointer-events-auto flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-fg surface-popover ring-1 ring-border/60 in-data-[theme=dark]:ring-border transition-[opacity,transform] duration-200 ease-emphasized',
              activeToast.tone === 'success' ? 'bg-success-soft' : 'bg-danger-soft',
            )}
          >
            {activeToast.tone === 'success' ? (
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-success/15 text-success animate-pop" aria-hidden>
                <CheckCircle2 className="size-4" />
              </span>
            ) : (
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-danger/15 text-danger animate-feedback-shake" aria-hidden>
                <XCircle className="size-4" />
              </span>
            )}
            <p className="min-w-0 flex-1 leading-relaxed">{activeToast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(activeToast.id)}
              aria-label="Fechar notificação"
              className="inline-flex size-8 max-lg:size-11 max-lg:-my-1.5 max-lg:-mr-2 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-black/5 hover:text-fg"
            >
              <X className="size-4" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast deve ser usado dentro de <ToastProvider>.');
  return ctx;
}

/** Substitui o antigo estado `actionSuccess`: chamar o setter com texto exibe o popup. */
export function useSuccessToast(): (message: string | null) => void {
  const { success } = useToast();
  return useCallback((message) => {
    if (message) success(message);
  }, [success]);
}
