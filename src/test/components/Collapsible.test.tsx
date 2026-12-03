import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Collapsible, Disclosure } from '../../components/ui/Collapsible';

describe('Collapsible', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mounts on expand, transitions data-state to open, and unmounts after exitMs on collapse', () => {
    const { rerender } = render(
      <Collapsible open={false} exitMs={260}>
        <p>Conteúdo expansível</p>
      </Collapsible>,
    );

    expect(screen.queryByText('Conteúdo expansível')).not.toBeInTheDocument();

    rerender(
      <Collapsible open exitMs={260}>
        <p>Conteúdo expansível</p>
      </Collapsible>,
    );

    const content = screen.getByText('Conteúdo expansível');
    const wrapper = content.closest('.collapsible')!;
    expect(wrapper).toHaveAttribute('data-state', 'closed');

    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(wrapper).toHaveAttribute('data-state', 'open');
    expect(wrapper).not.toHaveAttribute('aria-hidden');

    rerender(
      <Collapsible open={false} exitMs={260}>
        <p>Conteúdo expansível</p>
      </Collapsible>,
    );

    expect(screen.getByText('Conteúdo expansível')).toBeInTheDocument();
    expect(wrapper).toHaveAttribute('data-state', 'closed');
    expect(wrapper).toHaveAttribute('aria-hidden', 'true');
    expect(wrapper).toHaveAttribute('inert');

    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(screen.queryByText('Conteúdo expansível')).not.toBeInTheDocument();
  });

  it('renders already open without initial closed frame when mounted with open=true', () => {
    render(
      <Collapsible open>
        <p>Aberto de início</p>
      </Collapsible>,
    );

    const wrapper = screen.getByText('Aberto de início').closest('.collapsible')!;
    expect(wrapper).toHaveAttribute('data-state', 'open');
  });

  it('Disclosure animates expand and collapse while preserving details semantics', () => {
    render(
      <Disclosure summary={<span>Cabeçalho do erro</span>} exitMs={260}>
        <div>Detalhes do erro</div>
      </Disclosure>,
    );

    const summary = screen.getByText('Cabeçalho do erro');
    const details = summary.closest('details')!;
    expect(details).not.toHaveAttribute('open');
    expect(details).toHaveAttribute('data-expanded', 'false');
    expect(screen.queryByText('Detalhes do erro')).not.toBeInTheDocument();

    fireEvent.click(summary);
    expect(details).toHaveAttribute('open');
    expect(details).toHaveAttribute('data-expanded', 'true');
    const collapsible = screen.getByText('Detalhes do erro').closest('.collapsible')!;
    expect(collapsible).toHaveAttribute('data-state', 'closed');

    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(collapsible).toHaveAttribute('data-state', 'open');

    fireEvent.click(summary);
    expect(details).toHaveAttribute('data-expanded', 'false');
    expect(details).toHaveAttribute('open');
    expect(collapsible).toHaveAttribute('data-state', 'closed');

    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(details).not.toHaveAttribute('open');
    expect(screen.queryByText('Detalhes do erro')).not.toBeInTheDocument();
  });
});
