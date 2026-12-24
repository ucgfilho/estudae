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

  it('exibe uma frase motivacional local e alterna para a próxima ao clicar em Nova frase', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    render(<MotivationalQuoteCard />);

    const initialQuote = screen.getByRole('blockquote') ?? document.querySelector('blockquote');
    const firstText = initialQuote?.textContent;
    expect(firstText).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /Nova frase/i }));

    const nextText = document.querySelector('blockquote')?.textContent;
    expect(nextText).toBeTruthy();
    expect(nextText).not.toBe(firstText);
    expect(fetchMock).not.toHaveBeenCalled();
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

  it('preenche Cobertura do edital e Tópicos em abordagem em verde proporcional e ativa dourado 3D em 100%', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const disciplines = await db.disciplines.toArray();
    const now = new Date().toISOString();

    await db.topics.clear();
    await db.topics.bulkPut([
      {
        id: 't1',
        disciplineId: disciplines[0].id,
        title: 'Tópico 1',
        parentTopicId: null,
        status: 'concluido',
        notes: '',
        order: 0,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 't2',
        disciplineId: disciplines[0].id,
        title: 'Tópico 2',
        parentTopicId: null,
        status: 'em-andamento',
        notes: '',
        order: 1,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const { unmount } = render(
      <MemoryRouter>
        <ToastProvider>
          <OverviewScreen />
        </ToastProvider>
      </MemoryRouter>,
    );

    const coverageFill = await screen.findByTestId('coverage-fill');
    expect(coverageFill).toHaveStyle({ width: '50%' }); // 1 de 2 concluído = 50%
    expect(coverageFill.closest('.accuracy-gold-glass')).toBeNull();
    // 2 de 2 em abordagem (1 concluído + 1 em andamento) = 100% -> dourado 3D
    expect(screen.queryByTestId('approached-fill')).not.toBeInTheDocument();
    expect(screen.getByText('Tópicos em abordagem').closest('.accuracy-gold-glass')).not.toBeNull();

    unmount();

    await db.topics.update('t2', { status: 'concluido' });

    render(
      <MemoryRouter>
        <ToastProvider>
          <OverviewScreen />
        </ToastProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Cobertura do edital').closest('.accuracy-gold-glass')).not.toBeNull();
    });
    expect(screen.queryByTestId('coverage-fill')).not.toBeInTheDocument();
  });

  it('preenche a barra horizontal de progresso e mantém a cor do painel ao bater as metas do dia', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const disciplines = await db.disciplines.toArray();
    const now = new Date().toISOString();

    await db.settings.update('settings', {
      dailyGoalMinutes: 0,
      weeklyGoalMinutes: 0,
      dailyQuestionGoal: 20,
    });

    await db.questionLogs.put({
      id: 'q-daily-half',
      date: todayKey(),
      disciplineId: disciplines[0].id,
      topicId: null,
      sessionId: null,
      source: 'Cebraspe',
      total: 10,
      correct: 8,
      incorrect: 2,
      blank: 0,
      durationMinutes: 15,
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

    const progress = await screen.findByRole('progressbar', { name: 'Progresso das metas de hoje' });
    expect(progress).toHaveAttribute('aria-valuenow', '50');
    expect(progress.firstElementChild).toHaveStyle({ width: '50%' });

    unmount();

    await db.questionLogs.update('q-daily-half', { total: 20, correct: 18, incorrect: 2 });

    render(
      <MemoryRouter>
        <ToastProvider>
          <OverviewScreen />
        </ToastProvider>
      </MemoryRouter>,
    );

    const completed = await screen.findByRole('progressbar', { name: 'Progresso das metas de hoje' });
    expect(completed).toHaveAttribute('aria-valuenow', '100');
    expect(completed.firstElementChild).toHaveStyle({ width: '100%' });
    expect(completed.closest('.accuracy-gold-glass')).toBeNull();
  });
});
