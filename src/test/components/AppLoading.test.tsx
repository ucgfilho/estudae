import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import * as database from '../../db/db';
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

  await act(async () => { finishInitialization(); });

  expect(await screen.findByRole('heading', { name: 'Visão geral' }, { timeout: 2500 })).toBeVisible();
  expect(screen.queryByText('Carregando ambiente de estudos do estudaê...')).not.toBeInTheDocument();
});
