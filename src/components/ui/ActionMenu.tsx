import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '../../lib/utils';
import { usePresence } from '../../lib/usePresence';
import { computePopoverOrigin } from '../../lib/motion';
import { Button } from './Button';

export interface ActionMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}

interface ActionMenuProps {
  label?: string;
  buttonLabel?: string;
  items: readonly ActionMenuItem[];
  align?: 'start' | 'end';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Menu progressivo ("Mais") para reduzir opções simultâneas (Lei de Hick),
 * com abertura a partir da origem do toque e fechamento interrompível.
 */
export function ActionMenu({
  label = 'Mais ações',
  buttonLabel = 'Mais',
  items,
  align = 'end',
  size = 'sm',
  className,
}: ActionMenuProps) {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const presence = usePresence(open, 120);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; origin: string }>({
    left: 0,
    width: 224,
    origin: 'top right',
  });

  const place = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(window.innerWidth - 16, 232);
    const estHeight = items.length * 44 + 16;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estHeight && rect.top > spaceBelow;
    let left = align === 'end' ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    setPos({
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      left,
      width,
      origin: computePopoverOrigin(rect, left, width, openUp),
    });
  }, [align, items.length]);

  useEffect(() => {
    if (!open) return;
    place();
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);

  return (
    <>
      <Button
        ref={triggerRef}
        variant="secondary"
        size={size}
        icon={<MoreHorizontal className="size-4" aria-hidden="true" />}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={className}
      >
        {buttonLabel}
      </Button>
      {presence.render &&
        createPortal(
          <div
            ref={popoverRef}
            id={menuId}
            role="menu"
            aria-label={label}
            data-state={presence.state}
            style={{
              position: 'fixed',
              top: pos.top !== undefined ? `${pos.top}px` : 'auto',
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : 'auto',
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              transformOrigin: pos.origin,
            }}
            className={cn(
              'z-50 flex flex-col gap-0.5 rounded-xl bg-surface-elevated p-1.5 text-fg surface-popover ring-1 ring-border/70 in-data-[theme=dark]:ring-0',
              presence.state === 'open' ? 'animate-popover-in' : 'animate-popover-out pointer-events-none',
            )}
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={cn(
                  'flex min-h-10 max-lg:min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                  'disabled:cursor-not-allowed disabled:opacity-45',
                  item.tone === 'danger'
                    ? 'text-danger hover:bg-danger-soft/70'
                    : 'text-fg hover:bg-surface-muted',
                )}
              >
                {item.icon && <span className="shrink-0 text-fg-subtle" aria-hidden="true">{item.icon}</span>}
                <span className="min-w-0 flex-1 wrap-anywhere">{item.label}</span>
              </button>
            ))}
          </div>,
          triggerRef.current?.closest('dialog') ?? document.body,
        )}
    </>
  );
}
