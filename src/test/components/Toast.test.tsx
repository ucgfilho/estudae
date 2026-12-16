import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  TOAST_DURATION_MS,
  TOAST_EXIT_MS,
  ToastProvider,
  useSuccessToast,
  useToast,
} from '../../components/ui/Toast';
import { App } from '../../App';
import * as authService from '../../services/auth';
import * as contestsService from '../../services/contests';
import * as dbModule from '../../db/db';

function ToastHarness() {
  const toast = useToast();
  const setSuccess = useSuccessToast();

  return (
    <div>
      <button type="button" onClick={() => toast.success('Primeira notificação')}>
        Push 1
      </button>
      <button type="button" onClick={() => toast.error('Erro na operação')}>
        Push error
      </button>
      <button type="button" onClick={() => setSuccess('Via useSuccessToast')}>
        Push helper
      </button>
      <button type="button" onClick={() => setSuccess(null)}>
        Push null
      </button>
      <button
        type="button"
        onClick={() => {
          toast.success('Mensagem 1');
          toast.error('Mensagem 2');
          toast.success('Mensagem 3');
          toast.success('Mensagem 3');
          toast.error('Mensagem 5');
        }}
      >
        Push 5 FIFO
      </button>
      <button type="button" onClick={() => toast.success('Mensagem tardia')}>
        Push late
      </button>
    </div>
  );
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('Toast FIFO queue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    authService.setAuthSession(null);
    window.localStorage.clear();
  });

  it('throws when useToast is used outside ToastProvider', () => {
    function Broken() {
      useToast();
      return null;
    }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Broken />)).toThrow('useToast deve ser usado dentro de <ToastProvider>.');
    spy.mockRestore();
  });

  it('exposes accessible live region, status/alert roles, responsive classes, and useSuccessToast helper', () => {
    const { container } = render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toBeInTheDocument();
    expect(liveRegion?.className).toContain('bottom-4 right-4');
    expect(liveRegion?.className).toContain('max-lg:top-[calc(4rem+env(safe-area-inset-top))]');

    fireEvent.click(screen.getByRole('button', { name: 'Push null' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Push helper' }));
    const statusToast = screen.getByRole('status');
    expect(statusToast).toHaveTextContent('Via useSuccessToast');
    expect(statusToast).toHaveClass('animate-toast-in');

    const closeBtn = screen.getByRole('button', { name: 'Fechar notificação' });
    expect(closeBtn.className).toContain('max-lg:size-11');

    fireEvent.click(closeBtn);
    advance(TOAST_EXIT_MS);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Push error' }));
    const alertToast = screen.getByRole('alert');
    expect(alertToast).toHaveTextContent('Erro na operação');
  });

  it('allocates and displays notifications strictly in FIFO order without dropping items (> 4 queued)', () => {
    render(
      <StrictMode>
        <ToastProvider>
          <ToastHarness />
        </ToastProvider>
      </StrictMode>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Push 5 FIFO' }));

    // Only the first queued notification is visible; none of the 5 are dropped.
    expect(screen.getByRole('status')).toHaveTextContent('Mensagem 1');
    expect(screen.queryByText('Mensagem 2')).not.toBeInTheDocument();
    expect(screen.queryByText('Mensagem 5')).not.toBeInTheDocument();

    // Advance just before auto-dismiss: Mensagem 1 must still be visible.
    advance(TOAST_DURATION_MS - 1);
    expect(screen.getByRole('status')).toHaveTextContent('Mensagem 1');
    expect(screen.getByRole('status')).toHaveClass('animate-toast-in');

    // Auto-dismiss starts exit animation, then transitions to Mensagem 2 (alert).
    advance(1);
    expect(screen.getByRole('status')).toHaveClass('animate-toast-out');

    advance(TOAST_EXIT_MS);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Mensagem 2');

    // Mensagem 2 receives its full TOAST_DURATION_MS window.
    advance(TOAST_DURATION_MS - 1);
    expect(screen.getByRole('alert')).toHaveTextContent('Mensagem 2');

    advance(1);
    expect(screen.getByRole('alert')).toHaveClass('animate-toast-out');
    advance(TOAST_EXIT_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Mensagem 3');

    // Duplicate message text is preserved as a separate FIFO entry.
    advance(TOAST_DURATION_MS);
    advance(TOAST_EXIT_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Mensagem 3');

    advance(TOAST_DURATION_MS);
    advance(TOAST_EXIT_MS);
    expect(screen.getByRole('alert')).toHaveTextContent('Mensagem 5');

    advance(TOAST_DURATION_MS);
    advance(TOAST_EXIT_MS);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancels auto-dismiss timer on manual close, ignores duplicate close clicks, and advances FIFO queue', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Push 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Push error' }));

    advance(1000);
    expect(screen.getByRole('status')).toHaveTextContent('Primeira notificação');

    const closeBtn = screen.getByRole('button', { name: 'Fechar notificação' });
    fireEvent.click(closeBtn);
    fireEvent.click(closeBtn); // Duplicate click during exit animation must be a no-op.

    expect(screen.getByRole('status')).toHaveClass('animate-toast-out');
    // Only the exit timer should remain active (auto-dismiss timer was cleared).
    expect(vi.getTimerCount()).toBe(1);

    advance(TOAST_EXIT_MS);

    const alertToast = screen.getByRole('alert');
    expect(alertToast).toHaveTextContent('Erro na operação');
    expect(alertToast).toHaveClass('animate-toast-in');

    // Second toast gets full duration after the first exits.
    advance(TOAST_DURATION_MS - 1);
    expect(screen.getByRole('alert')).toHaveTextContent('Erro na operação');

    advance(1);
    expect(screen.getByRole('alert')).toHaveClass('animate-toast-out');
    advance(TOAST_EXIT_MS);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('queues notifications pushed while the active toast is closing and shows them after exit completes', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Push 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar notificação' }));
    expect(screen.getByRole('status')).toHaveClass('animate-toast-out');

    advance(80);
    fireEvent.click(screen.getByRole('button', { name: 'Push late' }));
    expect(screen.getByRole('status')).toHaveTextContent('Primeira notificação');

    advance(80);
    expect(screen.getByRole('status')).toHaveTextContent('Mensagem tardia');
    expect(screen.getByRole('status')).toHaveClass('animate-toast-in');
  });

  it('clears all pending timers on unmount (both active and closing states)', () => {
    const { unmount } = render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Push 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Push error' }));
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);

    const secondMount = render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Push 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar notificação' }));
    expect(vi.getTimerCount()).toBe(1);

    secondMount.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps a single ToastProvider mounted in App across screen transitions', async () => {
    vi.useRealTimers();
    vi.spyOn(authService, 'restoreCurrentSession').mockResolvedValue();
    vi.spyOn(dbModule, 'ensureSeed').mockResolvedValue();
    vi.spyOn(contestsService, 'refreshUserContests').mockResolvedValue();

    render(<App />);
    await screen.findByRole('heading', { name: /boas-vindas/i });

    const liveRegionsInitial = document.querySelectorAll('[aria-live="polite"]');
    expect(liveRegionsInitial).toHaveLength(1);
    const initialLiveRegion = liveRegionsInitial[0];

    await act(async () => {
      authService.setAuthSession({
        sessionId: 'toast-transition-token',
        expiresIn: 3600,
        user: {
          id: 'u-toast',
          name: 'Usuário Teste',
          email: 'toast@example.test',
          createdAt: '2026-12-16T00:00:00Z',
        },
      });
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Qual concurso você vai estudar agora?' })).toBeInTheDocument();
      expect(screen.getByTestId('selector-profile-button')).not.toBeDisabled();
    });
    const liveRegionsAfterAuth = document.querySelectorAll('[aria-live="polite"]');
    expect(liveRegionsAfterAuth).toHaveLength(1);
    expect(liveRegionsAfterAuth[0]).toBe(initialLiveRegion);
  });
});
