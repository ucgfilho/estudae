import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PerformancePdfReport } from '../../components/reports/PerformancePdfReport';
import { ReportsScreen } from '../../screens/ReportsScreen';
import { resetDatabase } from '../../db/db';
import type { ComponentProps } from 'react';

const fixture: ComponentProps<typeof PerformancePdfReport> = {
  contestName: 'Concurso personalizado', contestRole: 'Analista de sistemas', today: '2026-12-26', startDate: '2026-11-26', granularity: 'week', periodDays: '30',
  studiedMinutes: 135, completedSessions: 2, questionTotals: { total: 100, correct: 72, incorrect: 18, blank: 10, accuracy: 80 },
  progress: { total: 50, completed: 20, mastered: 12, inProgress: 10, percent: 40, approachedPercent: 60 },
  reviews: { overdue: [], today: [], upcoming: [] },
  studyData: [{ key: '2026-12-06', label: 'Sem. 06/12', studiedMinutes: 135, plannedMinutes: 150 }],
  accuracyData: [{ key: '2026-12-06', label: 'Sem. 06/12', accuracy: 80, correct: 72, incorrect: 18, total: 100 }],
  topicData: [
    { key: '2026-11-29', label: 'Sem. 29/11', coverage: null, approached: null, backupCoverage: 20, backupApproached: 30, backupDate: '2026-12-03' },
    { key: '2026-12-20', label: 'Sem. 20/12', coverage: 40, approached: 60, backupCoverage: null, backupApproached: null, backupDate: undefined },
  ],
  disciplineData: [
    { disciplineId: 'sql', name: 'Banco de Dados', color: '#123456', total: 100, correct: 72, incorrect: 18, blank: 10, accuracy: 80 },
    { disciplineId: 'redes', name: 'Redes', color: '#123456', total: 0, correct: 0, incorrect: 0, blank: 0, accuracy: null },
  ],
  disciplineProgress: [
    { disciplineId: 'sql', name: 'Banco de Dados', color: '#123456', total: 10, completed: 3, mastered: 1, inProgress: 2, percent: 30, approachedPercent: 50 },
    { disciplineId: 'redes', name: 'Redes', color: '#123456', total: 0, completed: 0, mastered: 0, inProgress: 0, percent: null, approachedPercent: null },
  ],
  worstTopics: [{ topicId: 'transacoes', disciplineId: 'sql', title: 'Transações', total: 10, correct: 4, incorrect: 5, blank: 1, accuracy: 4 / 9 * 100 }],
};

describe('Modelo oficial de relatório PDF', () => {
  it('exibe indicadores, todos os gráficos e tabelas com os mesmos dados e sem XP ou patentes', () => {
    render(<PerformancePdfReport {...fixture} />);
    const report = within(screen.getByRole('article', { name: 'Relatório de desempenho' }));
    expect(report.getByText(/Concurso personalizado · Analista de sistemas/)).toBeInTheDocument();
    expect(report.getByText('2h 15min')).toBeInTheDocument();
    expect(report.getByText('72 acertos · 80% de acerto')).toBeInTheDocument();
    for (const title of ['Tempo planejado e realizado (min)', 'Evolução da taxa de acerto', 'Evolução da cobertura do edital', 'Evolução dos tópicos em abordagem']) {
      expect(report.getByRole('img', { name: title })).toBeInTheDocument();
    }
    const rows = report.getAllByRole('row');
    const discipline = rows.find(row => row.textContent?.includes('Banco de Dados') && !row.textContent?.includes('Transações'))!;
    expect(within(discipline).getByText('80%')).toBeInTheDocument();
    const noData = rows.find(row => row.textContent?.includes('Redes'))!;
    expect(within(noData).getByText('—')).toBeInTheDocument();
    const progressTable = report.getByText('Progresso por disciplina').closest('section')!;
    expect(within(progressTable).getByText('30%')).toBeInTheDocument();
    expect(within(progressTable).getByText('—')).toBeInTheDocument();
    expect(report.getByText('Transações')).toBeInTheDocument();
    expect(report.getByText('Backup de 03/12/2026')).toBeInTheDocument();
    expect(report.queryByText(/Patente|\bXP\b/)).not.toBeInTheDocument();
  });

  it('trata ausência de dados sem fabricar percentuais', () => {
    render(<PerformancePdfReport {...fixture} questionTotals={{ total: 0, correct: 0, incorrect: 0, blank: 0, accuracy: null }}
      studyData={[]} accuracyData={[]} topicData={[]} disciplineData={[]} disciplineProgress={[]} worstTopics={[]} />);
    expect(screen.getAllByText('Sem dados no período selecionado.')).toHaveLength(4);
    expect(screen.getByText('Nenhuma disciplina cadastrada.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum ponto crítico identificado.')).toBeInTheDocument();
  });

  it('oferece somente exportação em PDF e aciona a impressão do documento', async () => {
    await resetDatabase();
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    try {
      render(<MemoryRouter><ReportsScreen /></MemoryRouter>);
      expect(screen.queryByRole('button', { name: /exportar.*csv/i })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Exportar Dados em PDF' }));
      expect(print).toHaveBeenCalledOnce();
      expect(document.body.querySelector('.pdf-document')).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Patente' })).toBeInTheDocument();
    } finally { print.mockRestore(); }
  });
});
