import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePresence } from '../../lib/usePresence';
import { cn } from '../../lib/utils';

interface CollapsibleProps {
  open: boolean;
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  exitMs?: number;
}

/**
 * Contêiner expansível com transição contínua de altura e opacidade
 * ao expandir e recolher, mantendo o DOM limpo quando fechado.
 */
export function Collapsible({
  open,
  children,
  className,
  innerClassName,
  exitMs = 260,
}: CollapsibleProps) {
  const { render } = usePresence(open, exitMs);
  const mountedOpenRef = useRef(open);
  const [visualOpen, setVisualOpen] = useState(open);

  useEffect(() => {
    if (!open) {
      mountedOpenRef.current = false;
      setVisualOpen(false);
      return;
    }
    if (mountedOpenRef.current) {
      mountedOpenRef.current = false;
      setVisualOpen(true);
      return;
    }
    const raf = requestAnimationFrame(() => setVisualOpen(true));
    return () => cancelAnimationFrame(raf);
  }, [open]);

  if (!render) return null;

  const isVisuallyOpen = open && visualOpen;

  return (
    <div
      data-state={isVisuallyOpen ? 'open' : 'closed'}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      className={cn('collapsible', className)}
    >
      <div className={cn('collapsible-inner', innerClassName)}>{children}</div>
    </div>
  );
}

interface DisclosureProps {
  summary: ReactNode | ((expanded: boolean) => ReactNode);
  summaryClassName?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  contentClassName?: string;
  exitMs?: number;
}

/**
 * Elemento `<details>` com expansão e recolhimento animados de forma consistente
 * em todos os navegadores, preservando semântica e seletores `<details>`.
 */
export function Disclosure({
  summary,
  summaryClassName,
  children,
  defaultOpen = false,
  className,
  contentClassName,
  exitMs = 260,
}: DisclosureProps) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const prevDefaultRef = useRef(defaultOpen);
  const { render } = usePresence(expanded, exitMs);

  useEffect(() => {
    if (defaultOpen && !prevDefaultRef.current) {
      setExpanded(true);
    }
    prevDefaultRef.current = defaultOpen;
  }, [defaultOpen]);

  return (
    <details
      open={render}
      data-expanded={expanded ? 'true' : 'false'}
      className={cn('disclosure group', className)}
    >
      <summary
        aria-expanded={expanded}
        onClick={(e) => {
          e.preventDefault();
          setExpanded((prev) => !prev);
        }}
        className={cn(
          'cursor-pointer select-none [&::-webkit-details-marker]:hidden',
          summaryClassName,
        )}
      >
        {typeof summary === 'function' ? summary(expanded) : summary}
      </summary>
      <Collapsible open={expanded} exitMs={exitMs} innerClassName={contentClassName}>
        {children}
      </Collapsible>
    </details>
  );
}
