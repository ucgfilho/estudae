import { useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Download,
  AlertTriangle,
  Clock,
  CheckCircle,
} from 'lucide-react';
import { updateSettings } from '../services/settings';
import { errorMessage } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { Card, PageHeader, StatCard, Segmented, EmptyState, DisciplineDot, Badge, ProgressBar } from '../components/ui/Display';
import {
  useDisciplines,
  useTopics,
  useSessions,
  useQuestionLogs,
  useReviews,
  useSettings,
  useToday,
} from '../hooks/useData';
import { RankCard } from '../components/motivation/RankCard';
import { TopicProgressCharts } from '../components/reports/TopicProgressCharts';
import {
  sumQuestions,
  accuracyByDiscipline,
  worstTopics,
  studyTimeSeries,
  accuracySeries,
  topicProgress,
  topicProgressByDiscipline,
  topicProgressSeries,
  reviewBuckets,
  type Granularity,
} from '../domain/metrics';
import { formatMinutes, formatPercent, formatInteger, plural } from '../lib/format';
import { addDays, type DateKey } from '../lib/dates';
import { PerformancePdfReport } from '../components/reports/PerformancePdfReport';
import { getActiveContestProfile } from '../services/contests';
import { sortReportRows, type ReportSort } from '../domain/reportSorting';
import type { Settings } from '../db/types';

type ReportPreferences = Pick<Settings, 'reportTimeGranularity' | 'reportPeriodDays'>;
const CHART_ANIMATION_MS = 250;

const nameSortOptions = [
  { value: 'name-asc', label: 'Nome A–Z' },
  { value: 'name-desc', label: 'Nome Z–A' },
] as const;
const accuracySortOptions = [
  { value: 'metric-desc', label: 'Maior acerto' },
  { value: 'metric-asc', label: 'Menor acerto' },
  { value: 'count-desc', label: 'Mais questões' },
  { value: 'count-asc', label: 'Menos questões' },
  ...nameSortOptions,
] as const;
const progressSortOptions = [
  { value: 'default', label: 'Ordem do edital' },
  { value: 'metric-desc', label: 'Maior progresso' },
  { value: 'metric-asc', label: 'Menor progresso' },
  { value: 'count-desc', label: 'Mais concluídos' },
  { value: 'count-asc', label: 'Menos concluídos' },
  ...nameSortOptions,
] as const;
const reinforcementSortOptions = [
  { value: 'metric-asc', label: 'Menor acerto' },
  { value: 'metric-desc', label: 'Maior acerto' },
  { value: 'count-desc', label: 'Mais erros' },
  { value: 'count-asc', label: 'Menos erros' },
  ...nameSortOptions,
] as const;

function ReportSortSelect({ label, value, options, onChange }: {
  label: string;
  value: ReportSort;
  options: readonly { value: ReportSort; label: string }[];
  onChange: (value: ReportSort) => void;
}) {
  return (
    <div className="w-40 max-w-full">
      <Select size="sm" aria-label={label} value={value} onValueChange={(next) => {
        const option = options.find(item => item.value === next);
        if (option) onChange(option.value);
      }}>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </Select>
    </div>
  );
}

export function ReportsScreen() {
  const today = useToday();

  const disciplines = useDisciplines();
  const topics = useTopics();
  const sessions = useSessions();
  const questionLogs = useQuestionLogs();
  const reviews = useReviews();
  const settings = useSettings();

  const [pendingPreferences, setPendingPreferences] = useState<ReportPreferences>({});
  const latestSave = useRef<Partial<Record<keyof ReportPreferences, symbol>>>({});
  const timeGranularity: Granularity = pendingPreferences.reportTimeGranularity ?? settings?.reportTimeGranularity ?? 'week';
  const periodDays = pendingPreferences.reportPeriodDays ?? settings?.reportPeriodDays ?? '60';
  const [preferenceError, setPreferenceError] = useState<string | null>(null);
  const [accuracySort, setAccuracySort] = useState<ReportSort>('metric-desc');
  const [progressSort, setProgressSort] = useState<ReportSort>('default');
  const [reinforcementSort, setReinforcementSort] = useState<ReportSort>('metric-asc');

  async function saveReportPreference<K extends keyof ReportPreferences>(key: K, value: NonNullable<ReportPreferences[K]>) {
    const request = Symbol();
    latestSave.current[key] = request;
    const patch = { [key]: value };
    setPendingPreferences((pending) => ({ ...pending, ...patch }));
    setPreferenceError(null);
    try {
      await updateSettings(patch);
    } catch (error) {
      if (latestSave.current[key] === request) setPreferenceError(errorMessage(error));
    } finally {
      if (latestSave.current[key] === request) {
        delete latestSave.current[key];
        setPendingPreferences((pending) => {
          const remaining = { ...pending };
          delete remaining[key];
          return remaining;
        });
      }
    }
  }

  const discMap = useMemo(() => new Map(disciplines.map((d) => [d.id, d])), [disciplines]);

  // Date window
  const startDate: DateKey = useMemo(() => {
    if (periodDays === '30') return addDays(today, -30);
    if (periodDays === '60') return addDays(today, -60);
    if (periodDays === '90') return addDays(today, -90);
    return '2024-01-01';
  }, [periodDays, today]);

  // General Totals
  const questionTotals = useMemo(() => sumQuestions(questionLogs), [questionLogs]);
  const topicsProg = useMemo(() => topicProgress(topics), [topics]);
  const disciplineProgress = useMemo(() => sortReportRows(topicProgressByDiscipline(topics, disciplines), progressSort, {
    name: d => d.name, metric: d => d.percent, count: d => d.completed,
  }), [topics, disciplines, progressSort]);
  const history = settings?.topicProgressHistory;
  const topicData = useMemo(
    () => topicProgressSeries(history ?? [], topicsProg, startDate, today, timeGranularity),
    [history, topicsProg, startDate, today, timeGranularity],
  );
  const revBuckets = useMemo(() => reviewBuckets(reviews, today), [reviews, today]);

  // Study time comparison series
  const studyData = useMemo(() => {
    return studyTimeSeries(sessions, startDate, today, timeGranularity);
  }, [sessions, startDate, today, timeGranularity]);

  // Accuracy evolution series
  const accuracyPoints = useMemo(() => accuracySeries(questionLogs, startDate, today, timeGranularity),
    [questionLogs, startDate, today, timeGranularity]);
  const accuracyData = useMemo(() => accuracyPoints.filter(p => p.accuracy !== null), [accuracyPoints]);

  const discAccuracy = useMemo(() => {
    const rows = accuracyByDiscipline(questionLogs, disciplines).sort((a, b) => {
      const accA = a.accuracy ?? -1;
      const accB = b.accuracy ?? -1;
      if (accB !== accA) return accB - accA;
      if (b.total !== a.total) return b.total - a.total;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
    return sortReportRows(rows, accuracySort, {
      name: d => d.name, metric: d => d.accuracy, count: d => d.total,
    });
  }, [questionLogs, disciplines, accuracySort]);

  // Worst performing topics
  const worstPerforming = useMemo(() => {
    return sortReportRows(worstTopics(questionLogs, topics, 6), reinforcementSort, {
      name: t => t.title, metric: t => t.accuracy, count: t => t.incorrect,
    });
  }, [questionLogs, topics, reinforcementSort]);

  const studiedMinutes = sessions.reduce((acc, s) => acc + s.actualSeconds / 60, 0);
  const completedSessions = sessions.filter(s => s.status === 'concluida').length;
  const contest = getActiveContestProfile();

  const handleExportChartsPdf = () => window.print();

  return (
    <div className="page-stack @container">
      <PageHeader
        title="Desempenho"
        description="Acompanhe seu progresso no edital, suas horas de estudo e sua taxa de acerto por matéria."
        actions={
          <Button variant="secondary" size="sm" icon={<Download className="size-4" />} onClick={handleExportChartsPdf}>
            Exportar Dados em PDF
          </Button>
        }
      />

      {/* Global Summary Statistics */}
      <section className="flex flex-col gap-4 @min-[40rem]:gap-6" aria-label="Dados de desempenho">
      <div className="stats-grid">
        <StatCard
          label="Tempo estudado"
          value={formatMinutes(studiedMinutes)}
          hint={`${completedSessions} sessões concluídas`}
          icon={<Clock className="size-4" />}
        />
        <StatCard
          label="Questões resolvidas"
          value={formatInteger(questionTotals.total)}
          hint={`${formatInteger(questionTotals.correct)} acertos (${formatPercent(questionTotals.accuracy)})`}
          icon={<CheckCircle className="size-4" />}
        />
        <StatCard
          label="Tópicos dominados"
          value={formatInteger(topicsProg.mastered)}
          hint={`${topicsProg.completed} concluídos de ${topicsProg.total} cadastrados`}
        />
        <StatCard
          label="Revisões pendentes"
          value={formatInteger(revBuckets.overdue.length + revBuckets.today.length)}
          hint={`${revBuckets.overdue.length} em atraso`}
          icon={<AlertTriangle className="size-4 text-warning" />}
        />
      </div>

      {preferenceError && <p role="alert" className="text-sm text-danger">{preferenceError}</p>}
      {/* Granularity & Time Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
        <div className="flex flex-col min-[28rem]:flex-row min-[28rem]:items-center gap-1 min-[28rem]:gap-2">
          <span className="text-xs font-medium text-fg-muted">Agrupamento:</span>
          <Segmented
            label="Agrupamento do relatório"
            value={timeGranularity}
            onChange={(value) => {
              if (value !== timeGranularity) void saveReportPreference('reportTimeGranularity', value);
            }}
            options={[
              { value: 'day', label: 'Diário' },
              { value: 'week', label: 'Semanal' },
              { value: 'month', label: 'Mensal' },
            ]}
          />
        </div>

        <div className="flex flex-col min-[28rem]:flex-row min-[28rem]:items-center gap-1 min-[28rem]:gap-2">
          <span className="text-xs font-medium text-fg-muted">Período:</span>
          <Segmented
            label="Período do relatório"
            value={periodDays}
            onChange={(value) => {
              if (value !== periodDays) void saveReportPreference('reportPeriodDays', value);
            }}
            options={[
              { value: '30', label: '30 dias' },
              { value: '60', label: '60 dias' },
              { value: '90', label: '90 dias' },
              { value: 'all', label: 'Todo o período' },
            ]}
          />
        </div>
      </div>

      <div className="grid gap-6 @min-[52rem]:grid-cols-2">
        {/* Chart 1: Planned vs Done Time */}
        <Card
          className="min-w-0 @min-[52rem]:row-span-2 @min-[52rem]:grid @min-[52rem]:grid-rows-subgrid"
          title="Tempo planejado e realizado"
          description="Compare o tempo planejado e o estudado, em minutos."
        >
          {studyData.some((d) => d.studiedMinutes > 0 || d.plannedMinutes > 0) ? (
            <div className="h-60 sm:h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studyData} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} minTickGap={16} tick={{ fontSize: 11 }} />
                  <YAxis tickLine={false} width={40} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => [`${value} min`, '']} />
                  <Legend />
                  <Bar
                    dataKey="studiedMinutes"
                    name="Tempo Realizado"
                    fill="var(--primary)"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive
                    animationDuration={CHART_ANIMATION_MS}
                  />
                  <Bar
                    dataKey="plannedMinutes"
                    name="Tempo Planejado"
                    fill="var(--chart-planned, var(--accent))"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive
                    animationDuration={CHART_ANIMATION_MS}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              className="h-full"
              icon={<Clock className="size-8" />}
              title="Sem dados de tempo para o período selecionado"
              description="Os dados aparecerão à medida que você estudar com o cronômetro ou agendar sessões."
            />
          )}
        </Card>

        {/* Chart 2: Accuracy Evolution */}
        <Card
          className="min-w-0 @min-[52rem]:row-span-2 @min-[52rem]:grid @min-[52rem]:grid-rows-subgrid"
          title="Evolução da taxa de acerto"
          description="Acompanhe a taxa de acerto no período selecionado."
        >
          {accuracyData.length > 0 ? (
            <div className="h-60 sm:h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={accuracyData} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} minTickGap={16} tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tickLine={false} width={44} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => [formatPercent(Number(value)), 'Acerto']} />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    name="% Acerto"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                    isAnimationActive
                    animationDuration={CHART_ANIMATION_MS}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              className="h-full"
              icon={<CheckCircle className="size-8" />}
              title="Sem dados de acerto no período selecionado"
              description="Cadastre questões respondidas para visualizar sua curva de evolução."
            />
          )}
        </Card>
      </div>

      <TopicProgressCharts data={topicData} />

      {/* Two columns: Accuracy by Discipline & Discipline Progress / Worst Performing Topics */}
      <div className="grid gap-6 @min-[48rem]:grid-cols-2">
        {/* Disciplines Accuracy */}
        <Card
          title="Desempenho por disciplina"
          description="Taxa de acerto e questões resolvidas em todo o histórico."
          actionsClassName="ml-auto"
          actions={<ReportSortSelect label="Ordenar desempenho por disciplina" value={accuracySort} options={accuracySortOptions} onChange={setAccuracySort} />}
        >
          {discAccuracy.some((d) => d.total > 0) ? (
            <ul role="list" className="space-y-2">
              {discAccuracy.map((d) => (
                <li key={d.disciplineId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 rounded-lg bg-surface-muted px-3 py-3">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1 text-sm">
                    <span className="grid h-[1lh] shrink-0 place-items-center">
                      <DisciplineDot color={d.color} />
                    </span>
                    <h3 className="font-semibold text-fg [text-wrap:wrap]">{d.name}</h3>
                    <p className="col-start-2 text-xs text-fg-muted">
                      {d.total > 0
                        ? plural(d.total, 'questão resolvida', 'questões resolvidas')
                        : 'Sem questões registradas'}
                    </p>
                  </div>
                  {d.accuracy !== null ? (
                    <>
                      <span className="text-right text-base leading-5 font-bold tabular-nums text-fg">
                        <span className="sr-only">Taxa de acerto </span>
                        {formatPercent(d.accuracy)}
                      </span>
                      <div aria-hidden="true" className="col-span-2 h-1 overflow-hidden rounded-full bg-surface-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${d.accuracy}%` }} />
                      </div>
                    </>
                  ) : (
                    <span className="text-right text-xs leading-5 text-fg-muted">
                      <span className="sr-only">Sem taxa de acerto</span>
                      <span aria-hidden="true">—</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<CheckCircle className="size-6" />}
              title="Sem questões registradas"
              description="Registre questões para acompanhar a taxa de acerto de cada disciplina."
            />
          )}
        </Card>

        <div className="grid min-w-0 gap-6 @min-[48rem]:min-h-[36rem] @min-[48rem]:grid-rows-[repeat(2,minmax(0,1fr))] @min-[48rem]:[contain:size]">
          <Card
            title="Progresso por disciplina"
            description="Percentual de tópicos concluídos ou dominados."
            actionsClassName="ml-auto"
            actions={<ReportSortSelect label="Ordenar progresso por disciplina" value={progressSort} options={progressSortOptions} onChange={setProgressSort} />}
            className="@min-[48rem]:grid @min-[48rem]:min-h-0 @min-[48rem]:grid-rows-[auto_minmax(0,1fr)]"
            bodyClassName="@min-[48rem]:overflow-y-auto"
          >
            {disciplineProgress.length > 0 ? (
              <ul role="list" className="space-y-2">
                {disciplineProgress.map(d => (
                  <li key={d.disciplineId} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 rounded-lg bg-surface-muted px-3 py-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <span className="grid h-[1lh] shrink-0 place-items-center"><DisciplineDot color={d.color} /></span>
                      <h3 className="text-sm font-semibold text-fg wrap-anywhere">{d.name}</h3>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-fg">{formatPercent(d.percent)}</span>
                    <p className="col-span-2 pl-4 text-xs text-fg-muted">
                      {d.total > 0 ? `${formatInteger(d.completed)} de ${formatInteger(d.total)} tópicos concluídos` : 'Sem tópicos ativos'}
                    </p>
                    {d.percent !== null && (
                      <ProgressBar className="col-span-2 h-1.5" value={d.completed} max={d.total}
                        label={`Progresso de ${d.name}`} tone={d.completed === d.total ? 'success' : 'primary'} />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Nenhuma matéria cadastrada" description="Cadastre matérias e tópicos para acompanhar o progresso." />
            )}
          </Card>

          {/* Worst Performing Topics */}
          <Card
            title="Conteúdos para reforçar"
            description="Priorize os tópicos com menor taxa de acerto."
            actionsClassName="ml-auto"
            actions={<ReportSortSelect label="Ordenar conteúdos para reforçar" value={reinforcementSort} options={reinforcementSortOptions} onChange={setReinforcementSort} />}
            className="@min-[48rem]:grid @min-[48rem]:min-h-0 @min-[48rem]:grid-rows-[auto_minmax(0,1fr)]"
            bodyClassName="@min-[48rem]:overflow-y-auto"
          >
            {worstPerforming.length > 0 ? (
              <div className="space-y-3">
                {worstPerforming.map((item) => {
                  const d = discMap.get(item.disciplineId);
                  return (
                    <div
                      key={item.topicId}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-lg bg-danger-soft/10 text-xs"
                    >
                      <div className="min-w-0 wrap-anywhere">
                        <div className="flex items-start gap-1 font-semibold text-fg">
                          <AlertTriangle className="size-3.5 text-danger shrink-0" />
                          <span>{item.title}</span>
                        </div>
                        <div className="text-fg-muted mt-1">{d?.name}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                        <span className="text-fg-subtle">
                          {item.correct}A / {item.incorrect}E
                        </span>
                        <Badge tone="danger" className="font-bold">
                          {formatPercent(item.accuracy)}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<CheckCircle className="size-6" />}
                title="Nenhum ponto crítico identificado"
                description="Registre questões com um tópico para descobrir quais conteúdos precisam de reforço."
              />
            )}
          </Card>
        </div>
      </div>
      </section>

      {typeof document !== 'undefined' && createPortal(
        <PerformancePdfReport
          contestName={settings?.contestName || contest.name}
          contestRole={settings?.contestRole || contest.role}
          today={today} startDate={startDate} granularity={timeGranularity} periodDays={periodDays}
          studiedMinutes={studiedMinutes} completedSessions={completedSessions} questionTotals={questionTotals}
          progress={topicsProg} reviews={revBuckets} studyData={studyData} accuracyData={accuracyPoints}
          topicData={topicData} disciplineData={discAccuracy} disciplineProgress={disciplineProgress} worstTopics={worstPerforming}
        />, document.body,
      )}

      {/* Gamification & Consistency Progression (Acompanhamento) */}
      <RankCard
        sessions={sessions}
        reviews={reviews}
        settings={settings}
        today={today}
      />
    </div>
  );
}
