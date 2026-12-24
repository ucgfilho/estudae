import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { db, resetDatabase } from '../../db/db';
import { SessionModal } from '../../components/modals/SessionModal';
import { CreateReviewModal } from '../../components/modals/ReviewModal';
import { StudyNowScreen } from '../../screens/StudyNowScreen';
import { ToastProvider } from '../../components/ui/Toast';

async function seedParentAndSubtopic() {
  const now = new Date().toISOString();
  const disciplines = await db.disciplines.toArray();
  const disciplineId = disciplines[0].id;

  await db.topics.bulkPut([
    {
      id: 'parent-topic-manual',
      disciplineId,
      title: 'Tópico Pai Completo',
      parentTopicId: null,
      status: 'em-andamento',
      notes: '',
      order: 999,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'subtopic-manual',
      disciplineId,
      title: 'Subtópico Específico',
      parentTopicId: 'parent-topic-manual',
      status: 'nao-iniciado',
      notes: '',
      order: 0,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
  ]);

  return disciplineId;
}

describe('Seletores manuais de tópico exibem tópicos e subtópicos', () => {
  beforeEach(async () => {
    await resetDatabase(db);
  });

  it('SessionModal exibe tópico pai com subtópicos e seus subtópicos', async () => {
    const disciplineId = await seedParentAndSubtopic();

    render(<SessionModal open={true} onClose={() => {}} defaultDisciplineId={disciplineId} />);

    const topicSelect = await screen.findByLabelText(/Tópico/i);
    await userEvent.click(topicSelect);

    const parentOption = screen.getByRole('option', { name: 'Tópico Pai Completo' });
    const subtopicOption = screen.getByRole('option', { name: '↳ Subtópico Específico' });
    expect(parentOption).toBeInTheDocument();
    expect(subtopicOption).toBeInTheDocument();

    await userEvent.click(parentOption);
    expect(topicSelect).toHaveTextContent('Tópico Pai Completo');
  });

  it('CreateReviewModal exibe tópico pai e subtópicos', async () => {
    const disciplineId = await seedParentAndSubtopic();

    render(<CreateReviewModal open={true} onClose={() => {}} defaultDisciplineId={disciplineId} />);

    const topicSelect = await screen.findByLabelText(/Tópico/i);
    await userEvent.click(topicSelect);

    expect(screen.getByRole('option', { name: 'Tópico Pai Completo' })).toBeInTheDocument();
    const subtopicOption = screen.getByRole('option', { name: '↳ Subtópico Específico' });
    expect(subtopicOption).toBeInTheDocument();

    await userEvent.click(subtopicOption);
    expect(topicSelect).toHaveTextContent('↳ Subtópico Específico');
  });

  it('StudyNowScreen exibe tópico pai e subtópicos na sessão avulsa', async () => {
    await seedParentAndSubtopic();

    render(
      <MemoryRouter>
        <ToastProvider>
          <StudyNowScreen />
        </ToastProvider>
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sessão avulsa' }));
    const topicSelect = await screen.findByLabelText(/Tópico ou conteúdo/i);
    await userEvent.click(topicSelect);

    expect(screen.getByRole('option', { name: 'Tópico Pai Completo' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '↳ Subtópico Específico' })).toBeInTheDocument();
  });
});
