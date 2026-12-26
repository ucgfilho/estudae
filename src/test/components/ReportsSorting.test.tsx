import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { db, resetDatabase } from '../../db/db';
import { ReportsScreen } from '../../screens/ReportsScreen';
import type { Topic } from '../../db/types';

describe('Filtros de ordenação do desempenho', () => {
  it('ordena cada bloco independentemente', async () => {
    await resetDatabase();
    await db.disciplines.clear();
    await db.topics.clear();
    await db.questionLogs.clear();
    await db.disciplines.bulkPut([
      { id: 'b', name: 'Banco de Dados', color: '#123456', active: true, order: 0, kind: 'technical' },
      { id: 'l', name: 'Lógica', color: '#654321', active: true, order: 1, kind: 'technical' },
    ]);
    const topic = (id: string, disciplineId: string, title: string, status: Topic['status']): Topic => ({
      id, disciplineId, title, status, active: true, parentTopicId: null, notes: '', order: 0, createdAt: '', updatedAt: '',
    });
    await db.topics.bulkPut([topic('sql', 'b', 'SQL', 'nao-iniciado'), topic('logic', 'l', 'Proposições', 'dominado')]);
    await db.questionLogs.bulkPut([
      { id: 'q1', date: '2026-12-26', disciplineId: 'b', topicId: 'sql', total: 100, correct: 80, incorrect: 20, blank: 0, source: '', durationMinutes: 0, notes: '', sessionId: null, createdAt: '', updatedAt: '' },
      { id: 'q2', date: '2026-12-26', disciplineId: 'l', topicId: 'logic', total: 10, correct: 4, incorrect: 6, blank: 0, source: '', durationMinutes: 0, notes: '', sessionId: null, createdAt: '', updatedAt: '' },
    ]);

    const { container } = render(<MemoryRouter><ReportsScreen /></MemoryRouter>);
    const report = within(container);
    const card = (name: string) => within(report.getByRole('heading', { name }).closest('section')!);
    const accuracy = card('Desempenho por disciplina');
    const progress = card('Progresso por disciplina');
    const reinforcement = card('Conteúdos para reforçar');
    const names = (section: ReturnType<typeof within>) => section.getAllByRole('heading', { level: 3 }).map((h: HTMLElement) => h.textContent);
    const choose = async (label: string, option: string) => {
      await userEvent.click(report.getByRole('combobox', { name: label }));
      await userEvent.click(screen.getByRole('option', { name: option }));
    };

    expect(names(accuracy)).toEqual(['Banco de Dados', 'Lógica']);
    expect(names(progress)).toEqual(['Banco de Dados', 'Lógica']);
    expect(reinforcement.getByText('Proposições').compareDocumentPosition(reinforcement.getByText('SQL')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await choose('Ordenar desempenho por disciplina', 'Menor acerto');
    expect(names(accuracy)).toEqual(['Lógica', 'Banco de Dados']);
    expect(names(progress)).toEqual(['Banco de Dados', 'Lógica']);

    await choose('Ordenar progresso por disciplina', 'Maior progresso');
    expect(names(progress)).toEqual(['Lógica', 'Banco de Dados']);

    await choose('Ordenar conteúdos para reforçar', 'Mais erros');
    expect(reinforcement.getByText('SQL').compareDocumentPosition(reinforcement.getByText('Proposições')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(names(accuracy)).toEqual(['Lógica', 'Banco de Dados']);
  });
});
