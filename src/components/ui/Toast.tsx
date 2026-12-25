import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle, type LucideIcon } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../lib/utils';

const toastStyles = {
  success: { icon: CheckCircle2, color: 'bg-success-soft text-success' },
  danger: { icon: XCircle, color: 'bg-danger-soft text-danger' },
  info: { icon: Info, color: 'bg-info-soft text-info' },
};

interface ToastNotice {
  tone: keyof typeof toastStyles;
  message: string;
  title?: string;
  details?: string[];
  icon?: LucideIcon;
  action?: { label: string; run: () => void | Promise<void> };
}

interface ToastItem extends ToastNotice {
  id: number;
  closing?: boolean;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  notify: (notice: ToastNotice) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export const TOAST_DURATION_MS = 5000;
export const TOAST_EXIT_MS = 160;

/** Provedor global de notificações em fila FIFO, exibindo uma mensagem por vez. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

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

  const notify = useCallback((notice: ToastNotice) => {
    const id = nextId.current++;
    setQueue((prev) => [...prev, { id, ...notice }]);
  }, []);

  useEffect(() => {
    if (activeId === null) return;

    if (activeClosing) {
      const exitTimer = window.setTimeout(() => {
        setHovered(false);
        setFocused(false);
        setQueue((prev) => prev.filter((t) => t.id !== activeId));
      }, TOAST_EXIT_MS);
      return () => window.clearTimeout(exitTimer);
    }

    if (hovered || focused) return;

    const autoDismissTimer = window.setTimeout(() => {
      dismiss(activeId);
    }, TOAST_DURATION_MS);
    return () => window.clearTimeout(autoDismissTimer);
  }, [activeId, activeClosing, dismiss, hovered, focused]);

  const api = useMemo<ToastApi>(
    () => ({ success: message => notify({ tone: 'success', message }), error: message => notify({ tone: 'danger', message }), notify }),
    [notify],
  );

  const style = activeToast ? toastStyles[activeToast.tone] : null;
  const Icon = activeToast?.icon ?? style?.icon;

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 max-lg:top-[calc(4rem+env(safe-area-inset-top))] max-lg:bottom-auto max-lg:inset-x-3 max-lg:mx-auto max-lg:w-auto max-lg:max-w-md z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
        aria-live="polite"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
      >
        {activeToast && style && Icon && (
          <div
            key={activeToast.id}
            role={activeToast.tone === 'danger' ? 'alert' : 'status'}
            aria-atomic="true"
            className={cn(
              activeToast.closing ? 'animate-toast-out' : 'animate-toast-in',
              'pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-surface-elevated p-3 text-sm text-fg shadow-lg',
            )}
          >
            <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', style.color)}>
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 self-center wrap-anywhere">
              {activeToast.title && <p className="font-semibold">{activeToast.title}</p>}
              <p className={cn('leading-relaxed', activeToast.title ? 'text-fg-muted' : 'font-medium')}>{activeToast.message}</p>
              {!!activeToast.details?.length && (
                <ul className="mt-2 flex flex-wrap gap-1" aria-label="Detalhes da notificação">
                  {activeToast.details.map(detail => (
                    <li key={detail} className="rounded-md bg-surface-muted px-2 py-1 text-xs text-fg-muted">{detail}</li>
                  ))}
                </ul>
              )}
              {activeToast.action && (
                <Button size="sm" variant="subtle" className="mt-2" disabled={activeClosing} onClick={() => {
                  dismiss(activeToast.id);
                  void activeToast.action?.run();
                }}>{activeToast.action.label}</Button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(activeToast.id)}
              aria-label="Fechar notificação"
              className="inline-flex size-7 max-lg:size-11 max-lg:-my-1 max-lg:-mr-2 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-muted hover:text-fg"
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
