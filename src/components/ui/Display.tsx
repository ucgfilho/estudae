import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AnimatedBnbLogo } from './BnbLogo';

export type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

const toneClasses: Record<Tone, string> = {
  neutral: 'bg-surface-muted text-fg-muted',
  primary: 'bg-primary-soft text-primary',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
};

export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  const hasCustomDisplay = Boolean(className && /\b(hidden|flex|inline-flex|block|inline-block|grid|inline-grid)\b/.test(className));
  return (
    <span className={cn(!hasCustomDisplay && 'inline-flex', 'min-w-0 max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium leading-5 wrap-break-word', toneClasses[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

export function Card({
  title,
  description,
  actions,
  onClose,
  children,
  className,
  bodyClassName,
  as: Tag = 'section',
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: 'section' | 'div' | 'article';
}) {
  return (
    <Tag className={cn('relative min-w-0 rounded-xl bg-surface surface-card ring-1 ring-border in-data-[theme=dark]:ring-0', className)}>
      {(title || description || actions || onClose) && (
        <header className="flex items-start gap-3 rounded-t-xl border-b border-border in-data-[theme=dark]:border-b-0 bg-surface-header px-(--panel-padding) py-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 self-center">
            {(title || description) && (
              <div className="min-w-0 flex-1 basis-48">
                {title && <h2 className="section-title">{title}</h2>}
                {description && <p className="mt-1 max-w-prose text-sm leading-relaxed text-fg-muted">{description}</p>}
              </div>
            )}
            {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-8 max-lg:size-11 shrink-0 items-center justify-center rounded-lg text-fg-muted hover:text-fg hover:bg-surface-muted transition-colors"
              aria-label="Fechar"
              title="Fechar"
            >
              <X className="size-4" />
            </button>
          )}
        </header>
      )}
      <div className={cn('panel-padding min-w-0', bodyClassName)}>{children}</div>
    </Tag>
  );
}

interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
  className?: string;
  showOverflow?: boolean;
}

/** Barra de progresso acessível (role="progressbar"). */
export function ProgressBar({ value, max, label, tone = 'primary', className, showOverflow = false }: ProgressBarProps) {
  const ratio = max > 0 ? value / max : 0;
  const pct = Math.max(0, Math.min(100, ratio * 100));
  const bar = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' }[tone];
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(1, Math.round(max))}
      aria-valuenow={Math.round(Math.min(value, Math.max(max, value)))}
      aria-valuetext={`${Math.round(ratio * 100)}%`}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-surface-muted', className)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-240 ease-emphasized', bar, showOverflow && ratio > 1 && 'bg-success')} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col items-center justify-center gap-3 rounded-xl bg-surface px-5 py-10 text-center ring-1 ring-border in-data-[theme=dark]:ring-0', className)}>
      {icon && <div className="text-fg-subtle" aria-hidden>{icon}</div>}
      <p className="text-base font-semibold text-fg">{title}</p>
      {description && <div className="max-w-md text-sm leading-relaxed text-fg-muted">{description}</div>}
      {action && <div className="mt-1 max-w-full">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Carregando…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-label={label} className={cn('flex flex-col items-center justify-center gap-3 py-10 text-center text-sm text-fg-muted', className)}>
      <div className="estudae-loader-emblem relative grid place-items-center">
        <span aria-hidden="true" className="estudae-loader-halo pointer-events-none absolute -inset-3 rounded-2xl" />
        <AnimatedBnbLogo className="relative size-12 rounded-xl shadow-md" />
      </div>
      <span>{label}</span>
    </div>
  );
}

/** Bloco skeleton com shimmer via transform (60fps) para feedback imediato < 400ms (Limiar de Doherty). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('skeleton-shimmer rounded-lg bg-surface-muted/80', className)}
    />
  );
}

/** Tela de carregamento centralizada com animação fluida dos elementos compostos da logo oficial estudaê. */
export function ScreenSkeleton({ label = 'Carregando painel de estudos…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      data-testid="platform-loading-screen"
      className="fixed inset-0 z-50 flex min-h-dvh w-full flex-col items-center justify-center bg-canvas px-6 text-center text-fg animate-fade-in"
    >
      <div className="estudae-loader-emblem relative grid place-items-center">
        <span aria-hidden="true" className="estudae-loader-halo pointer-events-none absolute -inset-6 rounded-3xl" />
        <AnimatedBnbLogo className="relative size-20 sm:size-24 rounded-[1.35rem] surface-modal" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

const alertIcons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
};

function getAlertStorageKey(dismissKey?: string, title?: string, tone?: string): string | null {
  if (dismissKey) return `alert_dismissed:${dismissKey}`;
  if (title) {
    const slug = title.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').slice(0, 60);
    return `alert_dismissed:${tone || 'info'}_${slug}`;
  }
  return null;
}

export function Alert({
  tone = 'info',
  title,
  children,
  className,
  action,
  onClose,
  dismissKey,
  once = false,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
  onClose?: () => void;
  dismissKey?: string;
  once?: boolean;
}) {
  const storageKey = getAlertStorageKey(dismissKey, title, tone);

  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !storageKey) return false;
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });

  const handleClose = useCallback(() => {
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, 'true');
      } catch {
        // ignore storage errors
      }
    }
    setDismissed(true);
    if (onClose) {
      onClose();
    }
  }, [storageKey, onClose]);

  // If once=true, mark as seen so it only displays once and never re-appears on reload or tab switch
  useEffect(() => {
    if (once && storageKey && !dismissed) {
      try {
        localStorage.setItem(storageKey, 'true');
      } catch {
        // ignore
      }
    }
  }, [once, storageKey, dismissed]);

  // Success messages auto-dismiss after 5 seconds
  useEffect(() => {
    if (tone === 'success' && !dismissed) {
      const timer = setTimeout(() => {
        handleClose();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [tone, dismissed, handleClose]);

  if (dismissed) return null;

  const Icon = alertIcons[tone];

  return (
    <div
      className={cn(
        'relative flex items-start gap-3 rounded-xl p-4 pr-14 text-sm leading-relaxed max-sm:flex-wrap surface-card',
        tone === 'danger' ? 'animate-feedback-shake' : 'animate-fade-in',
        toneClasses[tone],
        className,
      )}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <Icon className="mt-0.5 size-4 shrink-0 animate-pop" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title ? 'mt-0.5 opacity-90' : 'font-medium')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 max-sm:basis-full max-sm:pl-6.5">{action}</div>}
      <button
        type="button"
        onClick={handleClose}
        className="absolute top-2 right-2 inline-flex size-8 max-lg:size-11 shrink-0 items-center justify-center rounded-lg text-current/80 hover:text-current hover:bg-black/10 transition-colors"
        aria-label="Fechar mensagem"
        title="Fechar mensagem"
      >
        <X className="size-4" strokeWidth={2.5} />
      </button>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
      <div className="min-w-0 flex-1 basis-72 space-y-1.5 sm:space-y-2">
        <h1 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-fg leading-tight">{title}</h1>
        {description && <p className="max-w-prose text-sm text-fg-muted leading-relaxed">{description}</p>}
      </div>
      {actions && (
        <div className="page-actions flex max-w-full flex-wrap items-center gap-2 max-sm:w-full [&>*]:max-w-full">{actions}</div>
      )}
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  children,
  footer,
  alignRows = false,
  className,
  background,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  alignRows?: boolean;
  className?: string;
  background?: ReactNode;
}) {
  return (
    <div className={cn(
      'relative overflow-hidden panel-padding flex min-w-0 flex-col gap-3 rounded-xl bg-surface surface-card ring-1 ring-border in-data-[theme=dark]:ring-0',
      alignRows && 'min-[22rem]:row-span-5 min-[22rem]:grid min-[22rem]:grid-rows-subgrid',
      className,
    )}>
      {background}
      <div className="relative z-10 row-start-1 flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-fg-muted">{label}</p>
        {icon && <span className="shrink-0 text-fg-subtle" aria-hidden="true">{icon}</span>}
      </div>
      <p className="relative z-10 row-start-2 text-2xl font-bold tracking-tight text-fg tabular-nums leading-tight wrap-anywhere">{value}</p>
      {hint && <div className="relative z-10 row-start-3 text-xs leading-relaxed wrap-anywhere text-fg-muted">{hint}</div>}
      {children && <div className="relative z-10 row-start-4 mt-auto">{children}</div>}
      {footer && <div className="relative z-10 row-start-5 mt-auto">{footer}</div>}
    </div>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/** Grupo de opções exclusivas (botões com aria-pressed). */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: SegmentedOption<T>[]; label: string }) {
  const useCompactGrid = options.length >= 4;
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-surface-muted p-1 max-sm:w-full',
        useCompactGrid && 'max-[28rem]:grid max-[28rem]:grid-cols-2',
      )}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-9 max-lg:min-h-11 max-sm:min-w-0 max-sm:flex-1 max-sm:whitespace-normal rounded-lg px-3 py-1.5 whitespace-nowrap text-sm font-medium leading-tight transition-[color,background-color,box-shadow,transform] duration-160',
            value === o.value ? 'bg-surface text-fg shadow-sm font-semibold' : 'text-fg-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PanelProgressFill({
  percent,
  reached,
  testId,
}: {
  percent: number;
  reached: boolean;
  testId?: string;
}) {
  if (reached || percent <= 0) return null;
  return (
    <div
      aria-hidden="true"
      data-testid={testId}
      className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500/22 via-emerald-500/16 to-emerald-400/10 border-r border-emerald-500/35 transition-[width] duration-250 ease-emphasized in-data-[theme=dark]:from-emerald-500/28 in-data-[theme=dark]:via-emerald-500/20 in-data-[theme=dark]:to-emerald-400/12"
      style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
    />
  );
}

export function DisciplineDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn('inline-block size-2.5 shrink-0 rounded-full', className)} style={{ backgroundColor: color }} aria-hidden />;
}
