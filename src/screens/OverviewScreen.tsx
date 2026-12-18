import { useState, useMemo, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle,
  BookOpen,
  BookOpenCheck,
  Plus,
  ArrowRight,
  TrendingUp,
  BarChart3,
  Trophy,
  ChevronDown,
  AlertOctagon,
  ClipboardList,
  Settings,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { ActionMenu } from '../components/ui/ActionMenu';
import { Disclosure } from '../components/ui/Collapsible';
import { TOPIC_PROGRESS_REPORTS } from '../components/reports/topicProgressReports';
import {
  Card,
  PageHeader,
  StatCard,
  ProgressBar,
  Badge,
  DisciplineDot,
  PanelProgressFill,
  Alert,
} from '../components/ui/Display';
import { SessionModal } from '../components/modals/SessionModal';
import { QuestionModal } from '../components/modals/QuestionModal';
import { ErrorNoteModal } from '../components/modals/ErrorNoteModal';
import { DailyMissionCard } from '../components/motivation/DailyMissionCard';
import { MotivationalQuoteCard } from '../components/motivation/MotivationalQuoteCard';
import { RankCard } from '../components/motivation/RankCard';
import {
  useDisciplines,
  useTopics,
  useSessions,
  useQuestionLogs,
  useReviews,
  useErrorNotes,
  useSettings,
  useToday,
  useActiveTimer,
} from '../hooks/useData';
import {
  weekScheduleMetrics,
  sumQuestions,
  studyStreak,
  topicProgress,
  reviewBuckets,
} from '../domain/metrics';
import { formatMinutes, formatPercent, formatInteger } from '../lib/format';
import { startOfWeek, endOfWeek } from '../lib/dates';
import { startCycleTimer } from '../services/timer';
import { resolveReviewDisplayTitle } from '../services/performance';
import { errorMessage } from '../lib/utils';
import { useSuccessToast } from '../components/ui/Toast';

const reportActionClass = 'inline-flex w-fit min-h-9 max-lg:min-h-11 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary-soft/40 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2';

function TopicProgressLink({ metric }: { metric: keyof typeof TOPIC_PROGRESS_REPORTS }) {
  const { id, label } = TOPIC_PROGRESS_REPORTS[metric];
  const actionLabel = 'Acompanhar evolução';
  return (
    <Link
      to={`/relatorios#${id}`}
      aria-label={`${actionLabel} — ${label}`}
      className={`ms-auto ${reportActionClass}`}
    >
      <BarChart3 className="size-3" aria-hidden="true" />
      {actionLabel}
    </Link>
  );
}

export function OverviewScreen() {
  const navigate = useNavigate();
  const today = useToday();

  const disciplines = useDisciplines();
  const topics = useTopics();
  const sessions = useSessions();
  const questionLogs = useQuestionLogs();
  const reviews = useReviews();
  const errorNotes = useErrorNotes();
  const settings = useSettings();
  const timer = useActiveTimer();
  const [startingCycle, setStartingCycle] = useState(false);

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const setActionSuccess = useSuccessToast();

  const errorNoteMap = useMemo(() => new Map(errorNotes.map((e) => [e.id, e])), [errorNotes]);

  const weeklyGoal = settings?.weeklyGoalMinutes ?? 840;
  const weeklyGoalEnabled = weeklyGoal > 0;

  // Limites da semana atual
  const currentWeekStart = useMemo(() => startOfWeek(today), [today]);
  const currentWeekEnd = useMemo(() => endOfWeek(today), [today]);

  // Métricas essenciais de execução
  const currentWeekMetrics = useMemo(
    () => weekScheduleMetrics(sessions, currentWeekStart, currentWeekEnd),
    [sessions, currentWeekStart, currentWeekEnd],
  );
  const weekDoneMinutes = currentWeekMetrics.doneMinutes;
  const weekPlannedMinutes = currentWeekMetrics.plannedMinutes;

  const questionTotals = useMemo(() => sumQuestions(questionLogs), [questionLogs]);
  const streak = useMemo(() => studyStreak(sessions, today), [sessions, today]);
  const topicsProg = useMemo(() => topicProgress(topics), [topics]);
  const approached = topicsProg.completed + topicsProg.inProgress;
  const revBuckets = useMemo(() => reviewBuckets(reviews, today), [reviews, today]);

  const urgentReviews = useMemo(
    () => [...revBuckets.overdue, ...revBuckets.today],
    [revBuckets.overdue, revBuckets.today],
  );
  const totalUrgentReviews = urgentReviews.length;

  const accuracyGoal = settings?.accuracyGoal ?? 80;
  const accuracyValue = questionTotals.accuracy;
  const accuracyGoalReached =
    accuracyValue !== null &&
    (accuracyGoal <= 0 ? accuracyValue > 0 : accuracyValue >= accuracyGoal);
  const accuracyFillPercent =
    accuracyValue === null
      ? 0
      : accuracyGoal <= 0
        ? Math.min(100, Math.max(0, accuracyValue))
        : Math.min(100, Math.max(0, (accuracyValue / accuracyGoal) * 100));

  const coverageFillPercent = Math.min(100, Math.max(0, topicsProg.percent ?? 0));
  const coverageGoalReached = topicsProg.total > 0 && topicsProg.completed >= topicsProg.total;
  const approachedFillPercent = Math.min(100, Math.max(0, topicsProg.approachedPercent ?? 0));
  const approachedGoalReached = topicsProg.total > 0 && approached >= topicsProg.total;

  const discMap = useMemo(() => new Map(disciplines.map((d) => [d.id, d])), [disciplines]);

  const handleStartCycle = async () => {
    setActionError(null);
    setStartingCycle(true);
    try {
      await startCycleTimer();
      navigate('/estudar-agora');
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setStartingCycle(false);
    }
  };

  return (
    <div className="page-stack @container">
      <PageHeader
        title="Visão geral"
        description={
          settings?.contestName
            ? `Acompanhe sua rotina diária para ${settings.contestName}${settings.contestRole ? ` (${settings.contestRole})` : ''}.`
            : 'Veja sua próxima tarefa, acompanhe a meta de hoje e avance no ciclo de estudos.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus className="size-4" aria-hidden="true" />}
              onClick={() => setSessionModalOpen(true)}
            >
              Planejar sessão
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<CheckCircle className="size-4" aria-hidden="true" />}
              onClick={() => setQuestionModalOpen(true)}
            >
              Registrar questões
            </Button>
            <ActionMenu
              label="Mais atalhos da visão geral"
              items={[
                {
                  id: 'add-error',
                  label: 'Registrar erro no caderno',
                  icon: <AlertOctagon className="size-4" />,
                  onSelect: () => setErrorModalOpen(true),
                },
                {
                  id: 'mock-exams',
                  label: 'Abrir simulados',
                  icon: <ClipboardList className="size-4" />,
                  onSelect: () => navigate('/simulados'),
                },
                {
                  id: 'reports',
                  label: 'Ver desempenho completo',
                  icon: <BarChart3 className="size-4" />,
                  onSelect: () => navigate('/relatorios'),
                },
                {
                  id: 'settings',
                  label: 'Ajustar metas e configurações',
                  icon: <Settings className="size-4" />,
                  onSelect: () => navigate('/configuracoes'),
                },
              ]}
            />
          </div>
        }
      />

      {actionError && (
        <Alert tone="danger" title="Não foi possível concluir a ação" onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      {/* Prioridades #1, #2 e #3: Próxima Tarefa, Meta Diária e Tempo Estudado Hoje */}
      <DailyMissionCard
        sessions={sessions}
        logs={questionLogs}
        settings={settings}
        disciplines={disciplines}
        today={today}
        streak={streak}
        topics={topics}
        timer={timer}
        starting={startingCycle}
        onStartCycle={() => void handleStartCycle()}
        onOpenCycle={() => navigate('/cronograma')}
        onConfigureDisciplines={() => navigate('/disciplinas')}
        onStudyNow={() => navigate('/estudar-agora')}
        onOpenSettings={() => navigate('/configuracoes')}
      />

      {/* Prioridades #4 e #5: Revisões realmente pendentes e Pendências importantes do calendário */}
      <div className="grid gap-5 @min-[48rem]:grid-cols-2 @min-[48rem]:gap-y-0">
        {/* Revisões realmente pendentes (vencidas + hoje) */}
        <Card
          className="@min-[48rem]:row-span-2 @min-[48rem]:grid @min-[48rem]:grid-rows-subgrid"
          bodyClassName="flex flex-col justify-center"
          title="Revisões pendentes"
          description={
            totalUrgentReviews > 0
              ? totalUrgentReviews === 1
                ? '1 revisão pendente para manter o conteúdo em dia.'
                : `${totalUrgentReviews} revisões pendentes para manter o conteúdo em dia.`
              : 'Nenhuma revisão atrasada ou prevista para hoje.'
          }
          actions={
            <button
              type="button"
              onClick={() => navigate('/revisoes')}
              className="-mr-2 inline-flex min-h-9 max-lg:min-h-11 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary-soft/40 hover:underline"
            >
              Ir para revisões <ArrowRight className="size-3" aria-hidden="true" />
            </button>
          }
        >
          {urgentReviews.length > 0 ? (
            <ul className="max-h-64 space-y-2 overflow-y-auto overscroll-contain">
              {urgentReviews.map((rev, idx) => {
                const disc = discMap.get(rev.disciplineId);
                const linkedNote = rev.errorNoteId ? errorNoteMap.get(rev.errorNoteId) : undefined;
                const displayTitle = resolveReviewDisplayTitle(rev, linkedNote);
                const isOverdue = rev.dueDate < today;
                const openReviewNote = () => {
                  const targetNote =
                    linkedNote ??
                    errorNotes.find(
                      (n) =>
                        n.disciplineId === rev.disciplineId &&
                        n.sourceReference &&
                        rev.title.toLowerCase().includes(n.sourceReference.toLowerCase())
                    );
                  if (targetNote) {
                    navigate(`/erros?noteId=${encodeURIComponent(targetNote.id)}`);
                  } else {
                    const query = rev.title.replace(/^Erro:\s*/i, '').trim();
                    navigate(
                      `/erros?disciplineId=${encodeURIComponent(rev.disciplineId)}&q=${encodeURIComponent(query)}`
                    );
                  }
                };
                return (
                  <li key={rev.id} style={{ '--stagger-i': idx } as CSSProperties} className="stagger-item flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 rounded-lg bg-surface-muted px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {disc && <DisciplineDot color={disc.color} />}
                        <span className="font-medium text-fg-muted wrap-anywhere">{disc?.name ?? 'Disciplina'}</span>
                        <Badge tone={isOverdue ? 'danger' : 'warning'}>
                          {isOverdue ? 'Vencida' : 'Para hoje'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 wrap-anywhere text-sm font-medium text-fg">{displayTitle}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="shrink-0 max-sm:w-full text-primary"
                      onClick={openReviewNote}
                    >
                      Ver revisão
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="control-height-lg flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-muted/50 px-3.5 py-3 text-sm">
              <span className="flex items-center gap-2 text-fg-muted">
                <CheckCircle className="size-4 text-success shrink-0" aria-hidden="true" />
                Nenhuma revisão pendente para hoje.
              </span>
              {revBuckets.upcoming.length > 0 && (
                <span className="text-xs text-fg-subtle tabular-nums">
                  {revBuckets.upcoming.length === 1
                    ? '1 próxima agendada'
                    : `${revBuckets.upcoming.length} próximas agendadas`}
                </span>
              )}
            </div>
          )}
        </Card>

        {/* Frase motivacional diária (gerada a cada acesso) */}
        <MotivationalQuoteCard />
      </div>

      {/* Resumo enxuto de ritmo e progresso (Informações Progressivas — sem gráficos pesados no painel de execução) */}
      <div className="stats-grid">
        {weeklyGoalEnabled && <StatCard
          label="Ritmo na semana"
          value={formatMinutes(weekDoneMinutes)}
          hint={`Meta: ${formatMinutes(weeklyGoal)} · Planejado: ${formatMinutes(weekPlannedMinutes)}`}
          icon={<Clock className="size-4" />}
          alignRows
        >
          <ProgressBar
            value={weekDoneMinutes}
            max={weeklyGoal}
            label="Tempo estudado na semana em relação à meta semanal"
            tone={weekDoneMinutes >= weeklyGoal ? 'success' : 'primary'}
            showOverflow
          />
        </StatCard>}

        <StatCard
          label="Taxa de acerto"
          value={formatPercent(questionTotals.accuracy)}
          hint={`${formatInteger(questionTotals.correct)} acertos em ${formatInteger(questionTotals.total)} resolvidas`}
          icon={
            accuracyGoalReached ? (
              <Trophy className="size-4 text-amber-600 in-data-[theme=dark]:text-amber-300 animate-pop" />
            ) : (
              <TrendingUp className="size-4" />
            )
          }
          alignRows
          className={accuracyGoalReached ? 'accuracy-gold-glass surface-elevated' : undefined}
          background={<PanelProgressFill percent={accuracyFillPercent} reached={accuracyGoalReached} testId="accuracy-fill" />}
          footer={
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
              <span>Meta: {accuracyGoal}%</span>
              <button
                type="button"
                onClick={() => navigate('/relatorios')}
                className={`ms-auto ${reportActionClass}`}
              >
                <BarChart3 className="size-3" aria-hidden="true" />
                Acompanhar evolução
              </button>
            </div>
          }
        />

        <StatCard
          label="Cobertura do edital"
          value={formatPercent(topicsProg.percent)}
          hint={<span title="Tópicos concluídos ou dominados">{topicsProg.completed} de {topicsProg.total} tópicos</span>}
          icon={
            coverageGoalReached ? (
              <Trophy className="size-4 text-amber-600 in-data-[theme=dark]:text-amber-300 animate-pop" />
            ) : (
              <BookOpenCheck className="size-4" />
            )
          }
          alignRows
          className={coverageGoalReached ? 'accuracy-gold-glass surface-elevated' : undefined}
          background={<PanelProgressFill percent={coverageFillPercent} reached={coverageGoalReached} testId="coverage-fill" />}
          footer={<TopicProgressLink metric="coverage" />}
        />
        <StatCard
          label="Tópicos em abordagem"
          value={formatPercent(topicsProg.approachedPercent)}
          hint={<span title="Tópicos em andamento, concluídos ou dominados">{approached} de {topicsProg.total} tópicos</span>}
          icon={
            approachedGoalReached ? (
              <Trophy className="size-4 text-amber-600 in-data-[theme=dark]:text-amber-300 animate-pop" />
            ) : (
              <BookOpen className="size-4" />
            )
          }
          alignRows
          className={approachedGoalReached ? 'accuracy-gold-glass surface-elevated' : undefined}
          background={<PanelProgressFill percent={approachedFillPercent} reached={approachedGoalReached} testId="approached-fill" />}
          footer={<TopicProgressLink metric="approached" />}
        />
      </div>

      {/* Gamificação em expansão progressiva para não competir com a execução do dia */}
      <Disclosure
        className="rounded-xl bg-surface"
        summaryClassName="flex min-h-12 items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-fg-muted hover:text-fg"
        summary={
          <>
            <span className="flex items-center gap-2">
              <Trophy className="size-4 text-primary" aria-hidden="true" />
              <span>Patente, constância e regras de XP</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-fg-subtle">
              <span className="group-data-[expanded=true]:hidden">Expandir</span>
              <span className="hidden group-data-[expanded=true]:inline">Recolher</span>
              <ChevronDown className="size-4 shrink-0 transition-transform duration-240 ease-emphasized group-data-[expanded=true]:rotate-180" aria-hidden="true" />
            </span>
          </>
        }
      >
        <div className="p-4">
          <RankCard sessions={sessions} reviews={reviews} settings={settings} today={today} />
        </div>
      </Disclosure>

      {/* Modals */}
      <SessionModal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        defaultDate={today}
        onSaved={() => setActionSuccess('Sessão planejada.')}
      />
      <QuestionModal
        open={questionModalOpen}
        onClose={() => setQuestionModalOpen(false)}
        defaultDate={today}
        onSaved={() => setActionSuccess('Questões registradas.')}
      />
      <ErrorNoteModal
        open={errorModalOpen}
        onClose={() => setErrorModalOpen(false)}
        defaultDate={today}
        onSaved={() => setActionSuccess('Anotação de erro salva.')}
      />
    </div>
  );
}
