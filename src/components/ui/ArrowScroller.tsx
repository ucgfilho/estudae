import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function ArrowScroller({ children, className = '', trackClassName = '', controls = true }: {
  children: ReactNode;
  className?: string;
  trackClassName?: string;
  controls?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const updateEdges = useCallback(() => {
    const node = track.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    setEdges({ start: node.scrollLeft <= 1, end: max <= 1 || node.scrollLeft >= max - 1 });
  }, []);

  useEffect(() => {
    if (!controls) return;
    const node = track.current;
    if (!node) return;
    updateEdges();
    const resizeObserver = new ResizeObserver(updateEdges);
    resizeObserver.observe(node);
    if (node.firstElementChild) resizeObserver.observe(node.firstElementChild);
    return () => resizeObserver.disconnect();
  }, [controls, updateEdges, children]);

  const move = (direction: -1 | 1) => {
    const node = track.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  return (
    <div className={`flex min-w-0 items-center gap-2 ${className}`}>
      {controls && <button type="button" disabled={edges.start} aria-label="Rolar para a esquerda" onClick={() => move(-1)} className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-muted text-fg-muted hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-35">
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>}
      <div ref={track} onScroll={controls ? updateEdges : undefined} className={`${controls ? 'min-w-0 flex-1 overflow-x-hidden' : 'w-full'} ${trackClassName}`}>
        {children}
      </div>
      {controls && <button type="button" disabled={edges.end} aria-label="Rolar para a direita" onClick={() => move(1)} className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-muted text-fg-muted hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-35">
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>}
    </div>
  );
}
