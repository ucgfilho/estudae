import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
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

const DURATION_MS = 5000;

/** Provedor global de popups "fecháveis" de confirmação de ações. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, closing: true } : t)));
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 160);
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      setTimeout(() => dismiss(id), DURATION_MS);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({ success: (m) => push('success', m), error: (m) => push('danger', m) }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 max-lg:top-[calc(4rem+env(safe-area-inset-top))] max-lg:bottom-auto max-lg:inset-x-3 max-lg:mx-auto max-lg:w-auto max-lg:max-w-md z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col-reverse max-lg:flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'danger' ? 'alert' : 'status'}
            className={cn(
              t.closing ? 'animate-toast-out' : 'animate-toast-in',
              'pointer-events-auto flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm text-fg shadow-lg ring-1 ring-border/60 in-data-[theme=dark]:ring-border transition-all duration-300 ease-out',
              t.tone === 'success' ? 'bg-success-soft' : 'bg-danger-soft',
            )}
          >
            {t.tone === 'success' ? (
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
            ) : (
              <XCircle className="size-4 shrink-0 text-danger" aria-hidden />
            )}
            <p className="min-w-0 flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Fechar notificação"
              className="inline-flex size-7 max-lg:size-11 max-lg:-my-1.5 max-lg:-mr-2 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-black/5 hover:text-fg"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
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
