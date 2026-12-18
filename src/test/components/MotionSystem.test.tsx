import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ActionMenu } from '../../components/ui/ActionMenu';
import { FloatingActionBadge, useFloatingBadge } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { ScreenSkeleton } from '../../components/ui/Display';
import { computePopoverOrigin, prefersReducedMotion } from '../../lib/motion';

function FloatingBadgeHarness() {
  const { badge, trigger } = useFloatingBadge(1000);
  return (
    <div className="relative inline-flex">
      <FloatingActionBadge badge={badge} />
      <button type="button" onClick={() => trigger('Copiado!')}>
        Copiar teste
      </button>
    </div>
  );
}

describe('Motion & UX System', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ActionMenu opens with origin awareness, invokes selected action, and is interruptible via Escape', () => {
    const onFirst = vi.fn();
    render(
      <ActionMenu
        label="Mais ações teste"
        items={[
          { id: 'first', label: 'Ação rápida', onSelect: onFirst },
          { id: 'second', label: 'Segunda ação', onSelect: vi.fn() },
        ]}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Mais ações teste' });
    fireEvent.click(trigger);

    const menu = screen.getByRole('menu', { name: 'Mais ações teste' });
    expect(menu).toHaveAttribute('data-state', 'open');
    expect(menu.style.transformOrigin).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menu).toHaveAttribute('data-state', 'closed');

    // Re-open mid-exit (interruptible motion) before exit timer finishes
    fireEvent.click(trigger);
    expect(screen.getByRole('menu', { name: 'Mais ações teste' })).toHaveAttribute('data-state', 'open');

    fireEvent.click(screen.getByRole('menuitem', { name: 'Ação rápida' }));
    expect(onFirst).toHaveBeenCalledOnce();
    expect(screen.getByRole('menu')).toHaveAttribute('data-state', 'closed');

    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('FloatingActionBadge displays secondary action feedback and auto-clears', () => {
    render(<FloatingBadgeHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar teste' }));
    expect(screen.getByRole('status')).toHaveTextContent('Copiado!');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('Dialog supports interruptible close/reopen and computes transformOrigin', () => {
    const { rerender } = render(
      <Dialog open onClose={vi.fn()} title="Modal de teste">
        <p>Conteúdo</p>
      </Dialog>,
    );
    const dialog = document.querySelector('dialog')!;
    expect(dialog).toHaveAttribute('data-state', 'open');
    expect(dialog.style.transformOrigin).toBeTruthy();

    rerender(
      <Dialog open={false} onClose={vi.fn()} title="Modal de teste">
        <p>Conteúdo</p>
      </Dialog>,
    );
    expect(dialog).toHaveAttribute('data-state', 'closed');

    // Reopen mid-close without waiting for exitMs
    rerender(
      <Dialog open onClose={vi.fn()} title="Modal de teste">
        <p>Conteúdo</p>
      </Dialog>,
    );
    expect(dialog).toHaveAttribute('data-state', 'open');
  });

  it('ScreenSkeleton renders centered official animated logo with all compound elements', () => {
    const { container } = render(<ScreenSkeleton label="Carregando módulo..." />);
    const loader = screen.getByRole('status', { name: 'Carregando módulo...' });
    expect(loader).toBeInTheDocument();
    expect(loader.className).toContain('fixed');
    expect(loader.className).toContain('items-center');
    expect(loader.className).toContain('justify-center');
    expect(container.querySelector('.estudae-logo-frame')).toBeInTheDocument();
    expect(container.querySelector('.estudae-logo-caret')).toBeInTheDocument();
    expect(container.querySelector('.estudae-logo-dot')).toBeInTheDocument();
    expect(container.querySelector('.estudae-logo-page-left')).toBeInTheDocument();
    expect(container.querySelector('.estudae-logo-page-right')).toBeInTheDocument();
    expect(container.querySelector('.estudae-logo-cradle')).toBeInTheDocument();
  });

  it('computePopoverOrigin aligns origin to trigger center and direction', () => {
    const rect = { left: 100, right: 200, width: 100, top: 50, bottom: 90 } as DOMRect;
    expect(computePopoverOrigin(rect, 90, 180, false)).toBe('60px 0%');
    expect(computePopoverOrigin(rect, 90, 180, true)).toBe('60px 100%');
    expect(typeof prefersReducedMotion()).toBe('boolean');
  });
});
