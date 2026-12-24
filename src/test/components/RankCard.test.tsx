import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RankCard } from '../../components/motivation/RankCard';
import type { StudySession } from '../../db/types';
import { addDays } from '../../lib/dates';

function makeSession(date: string, minutes: number, status: StudySession['status'] = 'concluida', id?: string): StudySession {
  return {
    id: id ?? `${date}-${minutes}-${status}`,
    date,
    disciplineId: 'disc-1',
    topicId: null,
    plannedStart: null,
    plannedMinutes: Math.max(minutes, 30),
    actualSeconds: minutes * 60,
    status,
    objective: '',
    notes: '',
    origin: 'avulsa',
    startedAt: null,
    endedAt: null,
    recoveredFromId: null,
    history: [],
    createdAt: '',
    updatedAt: '',
  };
}

describe('RankCard', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('exibe a patente e o progresso, com indicadores e proteções sob demanda', async () => {
    const user = userEvent.setup();
    const today = '2026-12-03';
    // 7 dias seguidos com meta diária batida (150 XP/dia = 1050 XP -> Sargento)
    const sessions = Array.from({ length: 7 }, (_, i) => makeSession(addDays(today, i - 6), 120));

    render(<RankCard sessions={sessions} reviews={[]} settings={{ dailyGoalMinutes: 120 }} today={today} />);

    expect(screen.getByRole('heading', { name: 'Patente atual' })).toBeInTheDocument();
    expect(screen.getByText('Sargento')).toBeInTheDocument();
    expect(screen.getByText('1.050 XP')).toBeInTheDocument();
    expect(screen.getByText(/para Oficial/)).toHaveTextContent('Faltam 350 XP para Oficial');
    expect(screen.getByRole('progressbar', { name: 'Progresso para Oficial' })).toHaveAttribute('aria-valuenow', '13');

    expect(screen.queryByText('Proteção de sequência')).not.toBeInTheDocument();
    await user.click(screen.getByText('Constância e regras de XP'));
    expect(screen.getByText('+150 XP').closest('dd')).toHaveTextContent('Dia válido concluído');
    expect(screen.getByText('7 dias seguidos').closest('dd')).toHaveTextContent('Recorde de 7 dias');
    expect(screen.getByText('Disponível')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
  });

  it('organiza escada de patentes, histórico de XP com expansão e regras em ganhos e penalidades', async () => {
    const user = userEvent.setup();
    const today = '2026-12-10';
    const sessions = Array.from({ length: 6 }, (_, i) => makeSession(addDays(today, i - 5), 60));

    render(<RankCard sessions={sessions} reviews={[]} settings={{ dailyGoalMinutes: 120 }} today={today} />);

    await user.click(screen.getByText('Escada de patentes'));
    const ladder = screen.getByRole('list', { name: 'Patentes' });
    expect(within(ladder).getByText('Atual').closest('li')).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByRole('list', { name: 'Movimentações recentes de XP' })).not.toBeInTheDocument();

    await user.click(screen.getByText('Histórico de XP'));
    await user.click(screen.getByRole('button', { name: 'Ver mais (2)' }));
    expect(screen.getByRole('list', { name: 'Movimentações anteriores de XP' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.queryByRole('list', { name: 'Movimentações anteriores de XP' })).not.toBeInTheDocument();

    await user.click(screen.getByText('Constância e regras de XP'));
    expect(screen.getByText('Ganhos')).toBeInTheDocument();
    expect(screen.getByText('Penalidades')).toBeInTheDocument();
    expect(screen.getByText('Revisão concluída (até 4/dia)')).toBeInTheDocument();
  });

  it('mostra o desconto no histórico e alerta sobre nova falta sem sessões planejadas', async () => {
    const user = userEvent.setup();
    const today = '2026-12-05';
    const sessions = [
      makeSession('2026-12-01', 120),
      makeSession('2026-12-02', 120),
      makeSession('2026-12-03', 120),
    ];

    const { rerender } = render(<RankCard sessions={sessions} reviews={[]} settings={{ dailyGoalMinutes: 120 }} today={today} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Estude pelo menos 30 min hoje para evitar perder 250 XP.');
    await user.click(screen.getByText('Constância e regras de XP'));
    expect(screen.getByText(/Volta em \d+ dias/)).toBeInTheDocument();

    rerender(<RankCard sessions={sessions} reviews={[]} settings={{ dailyGoalMinutes: 120 }} today="2026-12-06" />);
    expect(screen.getByText('200 XP')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(<RankCard sessions={sessions} reviews={[]} settings={{ dailyGoalMinutes: 120 }} today="2026-12-07" />);
    expect(screen.getByRole('alert')).toHaveTextContent('evitar perder 200 XP');

    await user.click(screen.getByText('Histórico de XP'));
    const penalty = screen.getByText(/Dia sem estudo suficiente/).closest('li')!;
    expect(within(penalty).getByText('05/12/2026')).toBeInTheDocument();
    expect(within(penalty).getByText('−250')).toBeInTheDocument();
  });
});
