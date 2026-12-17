import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { db, resetDatabase } from '../../db/db';
import { OverviewScreen } from '../../screens/OverviewScreen';
import { MotivationalQuoteCard } from '../../components/motivation/MotivationalQuoteCard';
import { ToastProvider } from '../../components/ui/Toast';
import { todayKey } from '../../lib/dates';

describe('MotivationalQuoteCard e Taxa de acerto na Visão Geral', () => {
  beforeEach(async () => {
    await resetDatabase(db);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('busca uma nova frase motivacional da API ao montar e ao clicar em Nova frase', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 1, text: 'Disciplina gera liberdade.', author: 'Sêneca' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 2, text: 'A persistência vence a dificuldade.', author: 'Desconhecido' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(<MotivationalQuoteCard />);

    expect(await screen.findByText(/Disciplina gera liberdade\./)).toBeInTheDocument();
    expect(screen.getByText('Sêneca')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Nova frase/i }));

    expect(await screen.findByText(/A persistência vence a dificuldade\./)).toBeInTheDocument();
    expect(screen.getByText('Autoria desconhecida')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('preenche o painel de Taxa de acerto em verde proporcional à meta e ativa efeito dourado 3D ao atingir a meta', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const disciplines = await db.disciplines.toArray();
    const now = new Date().toISOString();

    await db.questionLogs.put({
      id: 'q-below',
      date: todayKey(),
      disciplineId: disciplines[0].id,
      topicId: null,
      sessionId: null,
      source: 'Cebraspe',
      total: 100,
      correct: 60,
      incorrect: 40,
      blank: 0,
      durationMinutes: 30,
      notes: '',
      createdAt: now,
      updatedAt: now,
    });

    const { unmount } = render(
      <MemoryRouter>
        <ToastProvider>
          <OverviewScreen />
        </ToastProvider>
      </MemoryRouter>,
    );

    const fillBar = await screen.findByTestId('accuracy-fill');
    expect(fillBar).toHaveStyle({ width: '75%' }); // 60% / 80% = 75%
    expect(fillBar.closest('.accuracy-gold-glass')).toBeNull();

    unmount();

    await db.questionLogs.put({
      id: 'q-below',
      date: todayKey(),
      disciplineId: disciplines[0].id,
      topicId: null,
      sessionId: null,
      source: 'Cebraspe',
      total: 100,
      correct: 85,
      incorrect: 15,
      blank: 0,
      durationMinutes: 30,
      notes: '',
      createdAt: now,
      updatedAt: now,
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <OverviewScreen />
        </ToastProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      const value = screen.getByText('85%');
      expect(value.closest('.accuracy-gold-glass')).not.toBeNull();
    });
    expect(screen.queryByTestId('accuracy-fill')).not.toBeInTheDocument();
  });
});
