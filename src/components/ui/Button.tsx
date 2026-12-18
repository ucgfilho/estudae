import { forwardRef, useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'btn-anticipate bg-brand text-primary-fg hover:bg-primary-hover active:brightness-95 shadow-sm hover:shadow-md',
  secondary: 'bg-field text-fg ring-1 ring-inset ring-border-strong/75 in-data-[theme=dark]:ring-0 hover:bg-surface-muted active:bg-surface-muted/80',
  ghost: 'bg-transparent text-fg-muted hover:bg-surface-muted hover:text-fg active:bg-surface-muted/80',
  danger: 'btn-anticipate bg-danger text-status-fg hover:opacity-90 active:opacity-85 shadow-sm',
  subtle: 'bg-primary-soft text-primary hover:brightness-95 active:brightness-90',
};

// A mesma escala de altura é usada por campos, selects e botões.
const sizes: Record<Size, string> = {
  sm: 'control-height-sm px-3 text-sm gap-1.5',
  md: 'control-height px-4 text-sm gap-2',
  lg: 'control-height-lg px-5 text-sm gap-2',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, loading = false, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'action-button inline-flex min-w-0 max-w-full shrink-0 items-center justify-center rounded-lg py-1.5 text-center leading-5 font-medium wrap-anywhere transition-[color,background-color,border-color,box-shadow,transform,opacity]',
        'disabled:cursor-not-allowed disabled:opacity-55',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {(loading || icon) && (
        <span className="btn-anticipate-icon inline-flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
          {loading ? (
            <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            icon
          )}
        </span>
      )}
      {children}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: ReactNode;
  variant?: Variant;
  size?: 'xs' | Size;
}

const iconSizes: Record<'xs' | Size, string> = {
  xs: 'size-6 max-lg:size-11',
  sm: 'size-8 max-lg:size-11',
  md: 'size-10 max-lg:size-11',
  lg: 'size-11 max-lg:size-12',
};

/** Botão somente com ícone; `label` é obrigatório para leitores de tela. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, variant = 'ghost', size = 'md', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'action-button inline-flex shrink-0 items-center justify-center rounded-lg transition-[color,background-color,box-shadow,transform,opacity] disabled:cursor-not-allowed disabled:opacity-45',
        variants[variant],
        iconSizes[size],
        className,
      )}
      {...rest}
    >
      <span className="inline-flex" aria-hidden="true">{icon}</span>
    </button>
  );
});

/**
 * Gerencia um micro-feedback temporário (Ação Secundária) que surge em arco
 * acima de um botão após copiar, exportar ou concluir uma ação rápida.
 */
export function useFloatingBadge(durationMs = 1700) {
  const [badge, setBadge] = useState<{ key: number; label: string } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const trigger = useCallback((label = 'Copiado!') => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setBadge({ key: Date.now(), label });
    timerRef.current = window.setTimeout(() => setBadge(null), durationMs);
  }, [durationMs]);

  return { badge, trigger };
}

export function FloatingActionBadge({ badge }: { badge: { key: number; label: string } | null }) {
  if (!badge) return null;
  return (
    <span
      key={badge.key}
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute -top-8 left-1/2 z-30 -translate-x-1/2 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-fg px-2.5 py-1 text-[11px] font-semibold text-surface surface-popover animate-micro-badge"
    >
      <Check className="size-3 text-success" aria-hidden="true" />
      {badge.label}
    </span>
  );
}
