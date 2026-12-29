import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ContestSelectorScreen } from '../../screens/ContestSelectorScreen';
import { ToastProvider } from '../../components/ui/Toast';
import * as database from '../../db/db';
import * as authService from '../../services/auth';
import * as contestsService from '../../services/contests';
import { setAuthSession } from '../../services/auth';

afterEach(() => {
  vi.restoreAllMocks();
  setAuthSession(null);
  window.localStorage.clear();
});

it('shows loading state while synchronizing a restored session and opens the workspace directly', async () => {
  window.localStorage.clear();
  let finishInitialization!: () => void;
  const initialization = new Promise<void>((resolve) => { finishInitialization = resolve; });
  vi.spyOn(database, 'ensureSeed').mockReturnValue(initialization);
  setAuthSession({
    sessionId: 'loading-test-token', expiresIn: 86400,
    user: { id: 'loading-test', name: 'Teste', email: 'loading@example.test', createdAt: '2026-11-17T00:00:00Z' },
  });

  render(<App />);

  expect(screen.getByText('Carregando ambiente de estudos do estudaê...')).toBeVisible();
  const loading = screen.getByRole('status');
  expect(within(loading).getByRole('img', { name: 'estudaê' })).toBeVisible();
  expect(loading.querySelector('[class*="animate-pulse"]')).not.toBeInTheDocument();

  await act(async () => { finishInitialization(); });

  expect(await screen.findByRole('heading', { name: 'Visão geral' }, { timeout: 2500 })).toBeVisible();
  expect(screen.queryByText('Carregando ambiente de estudos do estudaê...')).not.toBeInTheDocument();
});

it('keeps EntryLoading visible after login until initialization finishes before showing ContestSelectorScreen', async () => {
  let finishContests!: () => void;
  const contestsPending = new Promise<void>((resolve) => { finishContests = resolve; });
  let finishSeed!: () => void;
  const seedPending = new Promise<void>((resolve) => { finishSeed = resolve; });

  vi.spyOn(contestsService, 'refreshUserContests').mockReturnValue(contestsPending);
  vi.spyOn(database, 'ensureSeed').mockReturnValue(seedPending);
  vi.spyOn(authService, 'loginWithCredentials').mockImplementation(async () => {
    const session: authService.AuthSessionDto = {
      sessionId: 'fresh-login-session',
      expiresIn: 86400,
      user: { id: 'login-user', name: 'Concurseira', email: 'login@example.test', createdAt: '2026-11-17T00:00:00Z' },
    };
    setAuthSession(session);
    return session;
  });

  render(<App />);

  fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'login@example.test' } });
  fireEvent.change(screen.getByLabelText(/^senha/i), { target: { value: 'senha-segura-123' } });
  fireEvent.click(screen.getByRole('button', { name: /entrar na plataforma/i }));

  expect(await screen.findByText('Carregando ambiente de estudos do estudaê...')).toBeVisible();
  expect(screen.queryByTestId('contest-selector-screen')).not.toBeInTheDocument();

  await act(async () => {
    finishContests();
    finishSeed();
  });

  expect(await screen.findByTestId('contest-selector-screen', {}, { timeout: 2500 })).toBeVisible();
  expect(screen.queryByText('Carregando ambiente de estudos do estudaê...')).not.toBeInTheDocument();
});

it('returns EntryLoading defensively from ContestSelectorScreen when initializing is true', () => {
  render(
    <ToastProvider>
      <ContestSelectorScreen initializing onSelectContest={() => {}} />
    </ToastProvider>,
  );

  expect(screen.getByText('Carregando ambiente de estudos do estudaê...')).toBeVisible();
  expect(screen.queryByTestId('contest-selector-screen')).not.toBeInTheDocument();
});
