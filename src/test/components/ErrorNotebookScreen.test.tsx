import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { db, resetDatabase } from '../../db/db';
import { ErrorNotebookScreen } from '../../screens/ErrorNotebookScreen';
import { ToastProvider } from '../../components/ui/Toast';
import { saveErrorNote } from '../../services/performance';
import { setAuthSession } from '../../services/auth';
import { todayKey } from '../../lib/dates';

function renderScreen() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <ErrorNotebookScreen />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('ErrorNotebookScreen - Modal de criação de flashcards', () => {
  beforeEach(async () => {
    await resetDatabase(db);
    setAuthSession(null);
  });

  afterEach(() => {
    setAuthSession(null);
    vi.unstubAllGlobals();
  });

  it('shows manual and AI options when clicking Criar flashcard and creates a manual flashcard', async () => {
    const disciplines = await db.disciplines.toArray();
    const note = await saveErrorNote({
      disciplineId: disciplines[0].id,
      topicId: null,
      questionLogId: null,
      sourceReference: 'Questão 12',
      errorType: 'falta-conteudo',
      explanation: 'A busca binária exige vetor ordenado.',
      errorDate: todayKey(),
      status: 'revisar',
      nextReviewDate: todayKey(),
    });

    renderScreen();

    const summary = await screen.findByText('Questão 12');
    await userEvent.click(summary);
    await userEvent.click(screen.getByRole('button', { name: /Criar flashcard/i }));

    expect(screen.getByRole('button', { name: /Criar flashcard manualmente/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Criar flashcard com IA/i })).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: /Criar flashcard manualmente/i }));
    expect(screen.getByLabelText(/Enunciado/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Voltar$/i }));
    expect(screen.getByRole('button', { name: /Criar flashcard manualmente/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Criar flashcard manualmente/i }));
    await userEvent.type(screen.getByPlaceholderText(/Escreva a assertiva/i), 'Busca binária exige ordenação.');
    await userEvent.click(screen.getByLabelText(/Certo/i));
    await userEvent.type(screen.getByPlaceholderText(/Adicione a justificativa/i), 'Sem ordenação não há descarte seguro.');
    await userEvent.click(screen.getByRole('button', { name: /Salvar flashcard/i }));

    await waitFor(async () => {
      const updated = await db.errorNotes.get(note.id);
      expect(updated?.flashcards).toHaveLength(1);
      expect(updated?.flashcards?.[0].statement).toBe('Busca binária exige ordenação.');
    });
  });

  it('generates flashcards with AI directly from the choice modal', async () => {
    setAuthSession({
      sessionId: 'test-session',
      expiresIn: 3600,
      user: { id: 'u1', email: 'test@example.com', name: 'Teste', createdAt: '2026-11-01T00:00:00Z' },
    });

    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/study-data/error-notes/flashcards/generate')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              cards: [
                {
                  statement: 'A busca binária descarta metade do intervalo a cada passo.',
                  answer: 'certo',
                  explanation: 'A divisão ao meio reduz o espaço de busca pela metade.',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const disciplines = await db.disciplines.toArray();
    const note = await saveErrorNote({
      disciplineId: disciplines[0].id,
      topicId: null,
      questionLogId: null,
      sourceReference: 'Questão 15',
      errorType: 'falta-conteudo',
      explanation: 'Busca binária descarta metade do intervalo por comparação.',
      errorDate: todayKey(),
      status: 'revisar',
      nextReviewDate: todayKey(),
    });

    renderScreen();

    await userEvent.click(await screen.findByText('Questão 15'));
    await userEvent.click(screen.getByRole('button', { name: /Criar flashcard/i }));
    await userEvent.click(screen.getByRole('button', { name: /Criar flashcard com IA/i }));

    await waitFor(async () => {
      const updated = await db.errorNotes.get(note.id);
      expect(updated?.flashcards).toHaveLength(1);
      expect(updated?.flashcards?.[0].generatedByAi).toBe(true);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/study-data/error-notes/flashcards/generate',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(await screen.findByText('1 flashcard criado com IA.')).toBeInTheDocument();
  });

  it('disables AI option when note has no explanation and displays provider error when AI fails', async () => {
    setAuthSession({
      sessionId: 'test-session',
      expiresIn: 3600,
      user: { id: 'u1', email: 'test@example.com', name: 'Teste', createdAt: '2026-11-01T00:00:00Z' },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.endsWith('/api/study-data/error-notes/flashcards/generate')) {
          return Promise.resolve(
            new Response(JSON.stringify({ error: 'Falha ao gerar com Gemini.' }), {
              status: 502,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
      }),
    );

    const disciplines = await db.disciplines.toArray();
    await saveErrorNote({
      disciplineId: disciplines[0].id,
      topicId: null,
      questionLogId: null,
      sourceReference: 'Sem explicação',
      errorType: 'falta-conteudo',
      explanation: '',
      errorDate: todayKey(),
      status: 'revisar',
      nextReviewDate: todayKey(),
    });

    await saveErrorNote({
      disciplineId: disciplines[0].id,
      topicId: null,
      questionLogId: null,
      sourceReference: 'Com explicação',
      errorType: 'falta-conteudo',
      explanation: 'Normalização evita redundância.',
      errorDate: todayKey(),
      status: 'revisar',
      nextReviewDate: todayKey(),
    });

    renderScreen();

    await userEvent.click(await screen.findByText('Sem explicação'));
    const emptyDetails = screen.getByText('Sem explicação').closest('details')!;
    await userEvent.click(emptyDetails.querySelector('button')!);

    expect(screen.getByRole('button', { name: /Criar flashcard com IA/i })).toBeDisabled();
    expect(screen.getByText(/Preencha a explicação desta anotação para gerar flashcards com IA\./i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Cancelar/i }));

    await userEvent.click(screen.getByText('Com explicação'));
    const filledDetails = screen.getByText('Com explicação').closest('details')!;
    await userEvent.click(filledDetails.querySelector('button')!);
    await userEvent.click(screen.getByRole('button', { name: /Criar flashcard com IA/i }));

    expect(await screen.findByText('Falha ao gerar com Gemini.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Criar flashcard manualmente/i })).toBeEnabled();
  });
});
