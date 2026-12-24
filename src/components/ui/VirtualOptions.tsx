import { useLayoutEffect, type ReactNode, type RefObject } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

interface Props {
  container: RefObject<HTMLDivElement | null>;
  count: number;
  active: number;
  renderOption: (index: number) => ReactNode;
}

export default function VirtualOptions({ container, count, active, renderOption }: Props) {
  const rows = useVirtualizer({
    count, getScrollElement: () => container.current,
    estimateSize: () => 44, overscan: 6, gap: 4,
  });
  useLayoutEffect(() => {
    if (active >= 0 && active < count) rows.scrollToIndex(active, { align: 'auto' });
  }, [active, count, rows]);
  return (
    <div className="relative shrink-0" style={{ height: rows.getTotalSize() }}>
      {rows.getVirtualItems().map(({ index, start }) => (
        <div key={index} data-index={index} ref={rows.measureElement} role="presentation"
          className="absolute inset-x-0 top-0" style={{ transform: `translateY(${start}px)` }}>
          {renderOption(index)}
        </div>
      ))}
    </div>
  );
}
