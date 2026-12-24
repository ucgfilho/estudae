import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { usePresence } from '../../lib/usePresence';
import { IconButton } from './Button';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const sizes = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' };

/**
 * Diálogo modal baseado no elemento nativo <dialog> (foco preso, Esc para
 * fechar e retorno de foco ao elemento de origem).
 */
export function Dialog({ open, onClose, title, description, children, footer, size = 'md' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  const { render, state } = usePresence(open, 180);

  // O <dialog> nativo só é fechado depois da animação de saída.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (render && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!render && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [render]);

  return (
    <dialog
      ref={ref}
      data-state={state}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className={cn(
        'm-auto w-[calc(100%-1.5rem)] rounded-xl bg-surface p-0 text-fg shadow-lg',
        'max-h-[calc(100dvh-2rem)] max-lg:w-[calc(100%-2*max(0.75rem,env(safe-area-inset-left),env(safe-area-inset-right)))] max-sm:w-[calc(100%-2*max(env(safe-area-inset-left),env(safe-area-inset-right)))] overflow-y-auto overscroll-contain',
        sizes[size],
        // Smartphones: folha inferior (bottom sheet) ocupando toda a largura.
        'max-sm:mb-0 max-sm:max-w-none max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:max-h-[92dvh] [@media(max-height:480px)]:max-h-[96dvh]',
      )}
    >
      {render && (
        <div className="flex max-h-[inherit] flex-col [@media(max-height:480px)]:block">
          <div className="shrink-0 rounded-t-xl max-sm:rounded-t-2xl border-b border-border in-data-[theme=dark]:border-b-0 bg-surface-header px-(--panel-padding) py-3 max-sm:pt-2 [@media(max-height:480px)]:py-2">
            <span aria-hidden className="mx-auto mb-2 block h-1 w-10 rounded-full bg-border-strong sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 self-center wrap-break-word">
                <h2 id={titleId} className="section-title">
                  {title}
                </h2>
                {description && (
                  <div id={descId} className="mt-1 text-sm leading-relaxed text-fg-muted">
                    {description}
                  </div>
                )}
              </div>
              <IconButton
                label="Fechar"
                icon={<X className="size-4" />}
                onClick={onClose}
                size="sm"
              />
            </div>
          </div>
          <div className={cn('panel-padding min-h-0 overflow-y-auto overscroll-contain [@media(max-height:480px)]:overflow-visible', !footer && 'max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]')}>{children}</div>
          {footer && (
            <div className="flex shrink-0 flex-wrap justify-end gap-2 rounded-b-xl border-t border-border in-data-[theme=dark]:border-t-0 bg-surface-header px-(--panel-padding) py-3 max-sm:rounded-b-none max-sm:pb-[calc(0.875rem+env(safe-area-inset-bottom))] [@media(max-height:480px)]:py-2 max-sm:[&>*]:flex-auto">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
