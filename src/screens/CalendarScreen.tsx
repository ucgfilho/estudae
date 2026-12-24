import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Play,
  Check,
  RotateCcw,
  Calendar as CalendarIcon,
  Trash2,
  Edit2,
  CalendarDays,
} from 'lucide-react';
import { Button, IconButton } from '../components/ui/Button';
import { Disclosure } from '../components/ui/Collapsible';
import { Card, PageHeader, Segmented, Badge, DisciplineDot, Alert } from '../components/ui/Display';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { Dialog } from '../components/ui/Dialog';
import { SessionModal } from '../components/modals/SessionModal';
import { RescheduleModal } from '../components/modals/RescheduleModal';
import {
  useDisciplines,
  useTopics,
  useSessions,
  useSettings,
  useToday,
} from '../hooks/useData';
import {
  todayKey,
  startOfWeek,
  endOfWeek,
  addDays,
  addMonths,
  monthGrid,
  formatDate,
  formatMonthYear,
  formatShortDate,
  formatWeekdayShort,
  WEEKDAY_LABELS,
  type DateKey,
} from '../lib/dates';
import { formatMinutes } from '../lib/format';
import { deleteSession, setSessionStatus } from '../services/sessions';
import { startPlannedTimer } from '../services/timer';
import { studiedSecondsByDate } from '../domain/metrics';
import type { StudySession, SessionStatus } from '../db/types';
import { cn, errorMessage } from '../lib/utils';
import { useSuccessToast } from '../components/ui/Toast';

type CalendarView = 'monthly' | 'weekly' | 'daily';

function formatRecordedDuration(totalSeconds: number): string {
  const seconds = Math.floor(totalSeconds % 60);
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes === 0 && seconds > 0) return `${seconds}s`;
  const duration = formatMinutes(minutes);
  return seconds > 0 ? `${duration} ${seconds}s` : duration;
}

function hasRecordedDuration(session: StudySession): boolean {
  return session.status === 'concluida' || session.actualSeconds > 0;
}

function calendarSessionDuration(session: StudySession) {
  return hasRecordedDuration(session)
    ? { label: 'Tempo realizado', value: formatRecordedDuration(session.actualSeconds) }
    : { label: 'Duração planejada', value: formatMinutes(session.plannedMinutes) };
}

function CalendarDuration({ session, className }: { session: StudySession; className?: string }) {
  const { label, value } = calendarSessionDuration(session);
  return <span className={className} title={label}><span className="sr-only">{label} </span>{value}</span>;
}


export function CalendarScreen() {
  const navigate = useNavigate();
  const today = useToday();

  const disciplines = useDisciplines();
  const topics = useTopics();
  const sessions = useSessions();
  const settings = useSettings();

  const [view, setView] = useState<CalendarView>('monthly');
  const [currentDate, setCurrentDate] = useState<DateKey>(todayKey());

  // Modals state
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [sessionToEdit, setSessionToEdit] = useState<StudySession | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState<DateKey>(todayKey());

  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [sessionToReschedule, setSessionToReschedule] = useState<StudySession | null>(null);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<StudySession | null>(null);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedSessionDetail, setSelectedSessionDetail] = useState<StudySession | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const setActionSuccess = useSuccessToast();


  const dailyGoal = settings?.dailyGoalMinutes ?? 120;
  const timeGoalsDisabled = settings?.dailyGoalMinutes === 0 && settings?.weeklyGoalMinutes === 0;
  const examDate = settings?.examDate ?? null;

  const discMap = useMemo(() => new Map(disciplines.map((d) => [d.id, d])), [disciplines]);
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const sessionSubject = (session: StudySession) => {
    const topic = session.topicId ? topicMap.get(session.topicId) : null;
    return topic?.title || session.objective || discMap.get(session.disciplineId)?.name ||
      (session.disciplineId === 'simulado' ? 'Simulado Geral BNB' : 'Sessão');
  };
  const secondsByDate = useMemo(() => studiedSecondsByDate(sessions), [sessions]);

  // Navigation handlers
  const handlePrev = () => {
    if (view === 'monthly') setCurrentDate(addMonths(currentDate, -1));
    else if (view === 'weekly') setCurrentDate(addDays(currentDate, -7));
    else setCurrentDate(addDays(currentDate, -1));
  };

  const handleNext = () => {
    if (view === 'monthly') setCurrentDate(addMonths(currentDate, 1));
    else if (view === 'weekly') setCurrentDate(addDays(currentDate, 7));
    else setCurrentDate(addDays(currentDate, 1));
  };

  const handleToday = () => {
    setCurrentDate(today);
  };

  // Days list according to view
  const visibleDays: DateKey[] = useMemo(() => {
    if (view === 'monthly') return monthGrid(currentDate);
    if (view === 'weekly') {
      const start = startOfWeek(currentDate);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    return [currentDate];
  }, [view, currentDate]);

  // Period label
  const periodLabel = useMemo(() => {
    if (view === 'monthly') return formatMonthYear(currentDate);
    if (view === 'weekly') {
      const s = startOfWeek(currentDate);
      const e = endOfWeek(currentDate);
      return `${formatShortDate(s)} a ${formatShortDate(e)}`;
    }
    return formatDate(currentDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }, [view, currentDate]);

  // Sessions grouped by date
  const sessionsByDate = useMemo(() => {
    const map = new Map<DateKey, StudySession[]>();
    for (const s of sessions) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [sessions]);

  const handleStartTimer = async (session: StudySession) => {
    setActionError(null);
    try {
      await startPlannedTimer(session.id);
      navigate('/estudar-agora');
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  const handleStatusChange = async (session: StudySession, status: SessionStatus) => {
    setActionError(null);
    try {
      await setSessionStatus(session.id, status);
      if (selectedSessionDetail?.id === session.id) {
        setSelectedSessionDetail((prev) => (prev ? { ...prev, status } : null));
      }
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!sessionToDelete) return;
    setActionError(null);
    try {
      await deleteSession(sessionToDelete.id);
      if (selectedSessionDetail?.id === sessionToDelete.id) {
        setDetailModalOpen(false);
        setSelectedSessionDetail(null);
      }
      setDeleteConfirmOpen(false);
      setSessionToDelete(null);
      setActionSuccess('Sessão excluída.');
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  const openNewSession = (date: DateKey) => {
    setModalDefaultDate(date);
    setSessionToEdit(null);
    setSessionModalOpen(true);
  };

  const openSessionDetail = (session: StudySession) => {
    setSelectedSessionDetail(session);
    setDetailModalOpen(true);
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Calendário"
        description="Planeje e acompanhe suas sessões por dia, semana ou mês."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Visualização do calendário"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { value: 'monthly', label: 'Mensal' },
                { value: 'weekly', label: 'Semanal' },
                { value: 'daily', label: 'Diária' },
              ]}
            />
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="size-4" />}
              onClick={() => openNewSession(currentDate)}
            >
              Nova sessão
            </Button>
          </div>
        }
      />

      {actionError && (
        <Alert tone="danger" title="A ação não foi concluída" onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}


      {/* Navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <IconButton
              label="Período anterior"
              icon={<ChevronLeft className="size-4" />}
              onClick={handlePrev}
              size="sm"
            />
            <Button variant="secondary" size="sm" onClick={handleToday}>
              Hoje
            </Button>
            <IconButton
              label="Próximo período"
              icon={<ChevronRight className="size-4" />}
              onClick={handleNext}
              size="sm"
            />
          </div>
          <h2 className="ml-1 sm:ml-2 text-sm sm:text-base font-semibold capitalize text-fg">{periodLabel}</h2>
        </div>

        {examDate && (
          <div className="flex items-center gap-2 text-xs text-fg-muted">
            <CalendarDays className="size-4 text-primary" />
            <span>Data da prova: <strong className="text-fg">{formatDate(examDate)}</strong></span>
          </div>
        )}
      </div>

      {/* Main Calendar Views */}
      {view === 'monthly' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl bg-surface">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-1 bg-surface-muted/50 px-1 text-center text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-fg-subtle">
              {WEEKDAY_LABELS.map((w) => (
                <div key={w} className="py-2 sm:py-2">
                  <span className="sm:hidden">{w.slice(0, 1)}</span>
                  <span className="hidden sm:inline">{w}</span>
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 auto-rows-fr gap-1 p-1">
              {visibleDays.map((dayKey) => {
                const daySessions = sessionsByDate.get(dayKey) ?? [];
                const studiedSec = secondsByDate.get(dayKey) ?? 0;
                const studiedMin = Math.round(studiedSec / 60);
                const isToday = dayKey === today;
                const isSelectedDay = dayKey === currentDate;
                const isCurMonth = dayKey.slice(0, 7) === currentDate.slice(0, 7);
                const isExamDay = dayKey === examDate;

                return (
                  <div
                    key={dayKey}
                    onClick={() => setCurrentDate(dayKey)}
                    className={cn(
                      'group flex min-w-0 min-h-14 sm:min-h-18 flex-col gap-1 rounded-md py-1 transition-colors lg:min-h-26 lg:p-1 xl:min-h-30 xl:p-2 max-lg:cursor-pointer',
                      isToday ? 'bg-primary-soft' : isCurMonth ? 'bg-surface-muted' : 'bg-surface text-fg-subtle',
                      isSelectedDay && 'max-lg:bg-primary-soft max-lg:ring-1 max-lg:ring-primary/45'
                    )}
                  >
                    <div className="grid justify-items-center text-xs lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:justify-items-start">
                      <span
                        className={cn(
                          'flex size-6 items-center justify-center rounded-full font-medium',
                          isToday && 'bg-brand text-primary-fg font-bold',
                          isExamDay && !isToday && 'bg-danger text-status-fg'
                        )}
                        title={isExamDay ? 'Dia da prova' : undefined}
                      >
                        {dayKey.slice(8)}
                      </span>

                      {studiedMin > 0 && (
                        <span
                          className={cn(
                            'hidden lg:col-span-2 lg:row-start-2 lg:inline-block wrap-anywhere text-[10px] font-semibold tabular-nums px-1 rounded',
                            !timeGoalsDisabled && studiedMin >= dailyGoal ? 'text-success bg-success-soft' : 'text-fg-subtle'
                          )}
                          title={timeGoalsDisabled ? undefined : `Estudado: ${formatMinutes(studiedMin)} / Meta: ${formatMinutes(dailyGoal)}`}
                        >
                          {formatMinutes(studiedMin)}
                        </span>
                      )}

                      <IconButton
                        label={`Adicionar sessão em ${formatDate(dayKey)}`}
                        icon={<Plus className="size-3" />}
                        size="xs"
                        className="max-lg:hidden lg:col-start-2 lg:row-start-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
                        onClick={(e) => {
                          e.stopPropagation();
                          openNewSession(dayKey);
                        }}
                      />
                    </div>

                    {/* Mobile & Tablet compact indicators (< lg) */}
                    {daySessions.length > 0 && (
                      <div className="mt-auto flex lg:hidden items-center justify-center gap-1 py-1 flex-wrap">
                        {daySessions.slice(0, 3).map((s) => {
                          const d = discMap.get(s.disciplineId);
                          const dotColor =
                            s.status === 'concluida'
                              ? 'var(--success)'
                              : s.status === 'perdida'
                              ? 'var(--danger)'
                              : d?.color ?? '#1E40AF';
                          return (
                            <span
                              key={s.id}
                              className="size-1.5 sm:size-2 rounded-full shrink-0"
                              style={{ backgroundColor: dotColor }}
                            />
                          );
                        })}
                        {daySessions.length > 3 && (
                          <span className="text-[9px] font-bold text-fg-muted leading-none">
                            +{daySessions.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Desktop day session chips (lg+) */}
                    <div className="hidden lg:block space-y-1 overflow-y-auto max-h-24 pr-1">
                      {daySessions.slice(0, 3).map((s) => {
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openSessionDetail(s);
                            }}
                            className={cn(
                              'w-full text-left rounded px-1 py-1 text-[11px] leading-tight line-clamp-2 wrap-anywhere transition-all',
                              s.status === 'concluida'
                                ? 'bg-success-soft text-success'
                                : s.status === 'perdida'
                                ? 'bg-danger-soft text-danger'
                                : 'bg-surface-muted hover:bg-surface-muted/80 text-fg'
                            )}
                          >
                            <CalendarDuration session={s} className="mr-1 font-semibold tabular-nums" />
                            <span>{sessionSubject(s)}</span>
                          </button>
                        );
                      })}
                      {daySessions.length > 3 && (
                        <div className="text-[10px] text-fg-subtle text-center">
                          +{daySessions.length - 3} mais
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile & Tablet Selected Day Agenda (< lg) */}
          <div className="lg:hidden">
            <Card
              title={`Dia selecionado: ${formatDate(currentDate)}`}
              description={(() => {
                const count = (sessionsByDate.get(currentDate) ?? []).length;
                const studied = formatMinutes(Math.round((secondsByDate.get(currentDate) ?? 0) / 60));
                return `${count} ${count === 1 ? 'sessão' : 'sessões'}, estudado ${studied}`;
              })()}
              actions={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="size-4" />}
                  onClick={() => openNewSession(currentDate)}
                >
                  Adicionar
                </Button>
              }
            >
              {(sessionsByDate.get(currentDate) ?? []).length > 0 ? (
                <div className="space-y-2">
                  {(sessionsByDate.get(currentDate) ?? []).map((s) => {
                    const d = discMap.get(s.disciplineId);
                    const subject = sessionSubject(s);
                    return (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => openSessionDetail(s)}
                        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-surface-muted/55 hover:bg-surface-muted p-3 text-left text-sm cursor-pointer active:bg-surface-muted/80 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 font-semibold text-fg">
                            <DisciplineDot color={d?.color ?? '#1E40AF'} />
                            <span className="wrap-anywhere">
                              {subject}
                            </span>
                          </div>
                          {s.objective && s.objective !== subject && (
                            <p className="mt-1 text-xs text-fg-muted wrap-anywhere">{s.objective}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge
                            tone={
                              s.status === 'concluida'
                                ? 'success'
                                : s.status === 'perdida'
                                ? 'danger'
                                : 'neutral'
                            }
                          >
                            <CalendarDuration session={s} />
                          </Badge>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-3 text-center text-xs text-fg-subtle">
                  Nenhuma sessão neste dia. Toque em "Adicionar" para agendar.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}

      {view === 'weekly' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {visibleDays.map((dayKey) => {
            const daySessions = sessionsByDate.get(dayKey) ?? [];
            const studiedSec = secondsByDate.get(dayKey) ?? 0;
            const studiedMin = Math.round(studiedSec / 60);
            const isToday = dayKey === today;

            return (
              <Card
                key={dayKey}
                className={cn('flex flex-col h-full', isToday && 'bg-primary-soft')}
                bodyClassName="flex-1 p-2 space-y-2 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-2">
                    <div>
                      <div className="text-xs font-semibold uppercase text-fg-subtle">
                        {formatWeekdayShort(dayKey)}
                      </div>
                      <div className={cn('text-sm font-bold', isToday && 'text-primary')}>
                        {formatShortDate(dayKey)}
                      </div>
                    </div>
                    <IconButton
                      label="Adicionar sessão"
                      icon={<Plus className="size-3.5" />}
                      size="sm"
                      onClick={() => openNewSession(dayKey)}
                    />
                  </div>

                  <div className="pt-2 text-[11px] text-fg-muted flex items-center justify-between">
                    <span>Estudado:</span>
                    <strong className={cn(!timeGoalsDisabled && studiedMin >= dailyGoal ? 'text-success' : 'text-fg')}>
                      {formatMinutes(studiedMin)}
                    </strong>
                  </div>

                  {/* Sessions in day */}
                  <div className="mt-2 space-y-1">
                    {daySessions.map((s) => {
                      const d = discMap.get(s.disciplineId);
                      const subject = sessionSubject(s);
                      return (
                        <div
                          key={s.id}
                          onClick={() => openSessionDetail(s)}
                          className={cn(
                            'flex min-h-11 flex-col justify-center rounded-lg p-2 text-xs cursor-pointer transition-all hover:shadow-xs',
                            s.status === 'concluida'
                              ? 'bg-success-soft'
                              : s.status === 'perdida'
                              ? 'bg-danger-soft'
                              : 'bg-surface-muted'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 font-medium">
                            <span className="flex items-center gap-1 wrap-anywhere">
                              {d ? (
                                <DisciplineDot color={d.color} />
                              ) : s.disciplineId === 'simulado' ? (
                                <DisciplineDot color="#1E40AF" />
                              ) : null}
                              <span>{subject}</span>
                            </span>
                            <CalendarDuration session={s} className="shrink-0 font-semibold tabular-nums text-fg-muted" />
                          </div>
                          {s.objective && s.objective !== subject && (
                            <p className="mt-1 text-[11px] text-fg-muted wrap-anywhere">{s.objective}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {daySessions.length === 0 && (
                  <p className="py-6 text-center text-xs text-fg-subtle">Nenhuma sessão</p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {view === 'daily' && (
        <Card
          title={`Sessões para ${formatDate(currentDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`}
          description={`${!timeGoalsDisabled && dailyGoal > 0 ? `Meta diária: ${formatMinutes(dailyGoal)} · ` : ''}Estudado no dia: ${formatMinutes(Math.round((secondsByDate.get(currentDate) ?? 0) / 60))}`}
          actions={
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus className="size-4" />}
              onClick={() => openNewSession(currentDate)}
            >
              Adicionar Sessão
            </Button>
          }
        >
          {sessionsByDate.get(currentDate)?.length ? (
            <div className="space-y-3">
              {sessionsByDate.get(currentDate)!.map((s) => {
                const d = discMap.get(s.disciplineId);
                const subject = sessionSubject(s);
                return (
                  <div
                    key={s.id}
                    className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 rounded-xl p-4 bg-surface-muted/45"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {d ? (
                          <DisciplineDot color={d.color} />
                        ) : s.disciplineId === 'simulado' ? (
                          <DisciplineDot color="#1E40AF" />
                        ) : null}
                        <span className="font-semibold text-fg">
                          {subject}
                        </span>
                        <Badge
                          tone={
                            s.status === 'concluida'
                              ? 'success'
                              : s.status === 'perdida'
                              ? 'danger'
                              : 'primary'
                          }
                        >
                          {s.status === 'concluida'
                            ? 'Concluída'
                            : s.status === 'perdida'
                            ? 'Perdida'
                            : 'Planejada'}
                        </Badge>
                      </div>
                      {s.objective && s.objective !== subject && (
                        <p className="text-sm text-fg-muted">{s.objective}</p>
                      )}
                      <div className="text-xs text-fg-subtle flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Planejado: {s.plannedMinutes} min</span>
                        {hasRecordedDuration(s) && (
                          <span>Realizado: {formatRecordedDuration(s.actualSeconds)}</span>
                        )}
                        {s.plannedStart && <span>Início previsto: {s.plannedStart}</span>}
                      </div>
                    </div>

                    <div className="flex max-sm:w-full shrink-0 items-center gap-2 sm:self-start">
                      {s.status === 'planejada' && (
                        <Button
                          variant="primary"
                          size="sm"
                          className="max-sm:flex-1"
                          icon={<Play className="size-3.5" />}
                          onClick={() => handleStartTimer(s)}
                        >
                          Estudar
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        className="max-sm:flex-1"
                        onClick={() => openSessionDetail(s)}
                      >
                        Detalhes
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-fg-muted">
              <CalendarIcon className="mx-auto size-8 text-fg-subtle mb-2" />
              <p className="font-medium text-fg">Nenhuma sessão agendada para este dia</p>
              <p className="text-xs text-fg-subtle mt-1">
                Adicione ou planeje uma sessão neste calendário.
              </p>
            </div>
          )}
        </Card>
      )}

      {/* Session Details Modal */}
      <Dialog
        open={detailModalOpen && !sessionModalOpen && !rescheduleModalOpen && !deleteConfirmOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Detalhes da Sessão de Estudo"
        description={
          selectedSessionDetail
            ? `Planejada para ${formatDate(selectedSessionDetail.date)}${selectedSessionDetail.plannedStart ? ` às ${selectedSessionDetail.plannedStart}` : ''}`
            : undefined
        }
        size="md"
        footer={
          selectedSessionDetail && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {selectedSessionDetail.status === 'planejada' && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Play className="size-3.5" />}
                    onClick={() => handleStartTimer(selectedSessionDetail)}
                  >
                    Iniciar Cronômetro
                  </Button>
                )}
                {selectedSessionDetail.status !== 'concluida' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Check className="size-3.5" />}
                    onClick={() => handleStatusChange(selectedSessionDetail, 'concluida')}
                  >
                    Marcar Concluída
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleStatusChange(selectedSessionDetail, 'planejada')}
                  >
                    Reabrir Sessão
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RotateCcw className="size-3.5" />}
                  onClick={() => {
                    setSessionToReschedule(selectedSessionDetail);
                    setRescheduleModalOpen(true);
                  }}
                >
                  Reagendar
                </Button>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <IconButton
                  label="Editar detalhes"
                  variant="secondary"
                  size="sm"
                  icon={<Edit2 className="size-3.5" />}
                  onClick={() => {
                    setSessionToEdit(selectedSessionDetail);
                    setSessionModalOpen(true);
                  }}
                />
                <IconButton
                  label="Excluir sessão"
                  variant="secondary"
                  size="sm"
                  icon={<Trash2 className="size-3.5" />}
                  className="text-fg-muted hover:text-danger hover:bg-danger-soft/20"
                  onClick={() => {
                    setSessionToDelete(selectedSessionDetail);
                    setDeleteConfirmOpen(true);
                  }}
                />
              </div>
            </div>
          )
        }
      >
        {selectedSessionDetail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="text-xs text-fg-muted font-medium">Disciplina</span>
                <div className="font-medium text-fg flex items-center gap-2 mt-1">
                  {discMap.get(selectedSessionDetail.disciplineId) ? (
                    <DisciplineDot color={discMap.get(selectedSessionDetail.disciplineId)!.color} />
                  ) : selectedSessionDetail.disciplineId === 'simulado' ? (
                    <DisciplineDot color="#1E40AF" />
                  ) : null}
                  {discMap.get(selectedSessionDetail.disciplineId)?.name ??
                    (selectedSessionDetail.disciplineId === 'simulado' ? 'Simulado Geral BNB' : 'Disciplina')}
                </div>
              </div>

              <div>
                <span className="text-xs text-fg-muted font-medium">Tópico</span>
                <div className="font-medium text-fg mt-1">
                  {selectedSessionDetail.topicId
                    ? topicMap.get(selectedSessionDetail.topicId)?.title ?? 'Tópico removido'
                    : 'Geral (sem tópico)'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <span className="text-xs text-fg-muted font-medium">Duração planejada</span>
                <div className="font-medium text-fg mt-1 tabular-nums">{selectedSessionDetail.plannedMinutes} min</div>
              </div>
              <div>
                <span className="text-xs text-fg-muted font-medium">Tempo realizado</span>
                <div className="font-medium text-fg mt-1 tabular-nums">
                  {hasRecordedDuration(selectedSessionDetail) ? formatRecordedDuration(selectedSessionDetail.actualSeconds) : '—'}
                </div>
              </div>
              <div>
                <span className="text-xs text-fg-muted font-medium">Status atual</span>
                <div className="mt-1">
                  <Badge
                    tone={
                      selectedSessionDetail.status === 'concluida'
                        ? 'success'
                        : selectedSessionDetail.status === 'perdida'
                        ? 'danger'
                        : 'primary'
                    }
                  >
                    {selectedSessionDetail.status === 'concluida'
                      ? 'Concluída'
                      : selectedSessionDetail.status === 'perdida'
                      ? 'Perdida'
                      : 'Planejada'}
                  </Badge>
                </div>
              </div>
            </div>

            {selectedSessionDetail.objective && (
              <div>
                <span className="text-xs text-fg-muted font-medium">Objetivo da sessão</span>
                <p className="mt-1 text-fg bg-surface-muted/30 p-2 rounded-lg">
                  {selectedSessionDetail.objective}
                </p>
              </div>
            )}

            {selectedSessionDetail.notes && (
              <div>
                <span className="text-xs text-fg-muted font-medium">Anotações</span>
                <p className="mt-1 whitespace-pre-line text-fg-muted bg-surface-muted/30 p-2 rounded-lg">
                  {selectedSessionDetail.notes}
                </p>
              </div>
            )}

            {/* Execution History */}
            {selectedSessionDetail.history?.length > 0 && (
              <Disclosure
                className="rounded-lg bg-surface-muted/20 p-2"
                summaryClassName="flex max-lg:min-h-11 items-center justify-between gap-2 text-xs font-medium text-fg-muted"
                summary={
                  <>
                    <span>Histórico de alterações ({selectedSessionDetail.history.length})</span>
                    <ChevronDown className="size-4 shrink-0 text-fg-muted transition-transform duration-240 ease-emphasized group-data-[expanded=true]:rotate-180" aria-hidden="true" />
                  </>
                }
              >
                <ul className="mt-2 divide-y divide-border/40 text-xs text-fg-muted max-h-40 overflow-y-auto">
                  {selectedSessionDetail.history.map((h, i) => (
                    <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-1 first:pt-0 last:pb-0">
                      <span className="text-fg leading-relaxed wrap-anywhere">{h.description}</span>
                      <span className="shrink-0 tabular-nums text-[11px] text-fg-subtle">
                        {new Date(h.at).toLocaleDateString('pt-BR')} às {new Date(h.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </li>
                  ))}
                </ul>
              </Disclosure>
            )}
          </div>
        )}
      </Dialog>

      {/* Modals */}
      <SessionModal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        sessionToEdit={sessionToEdit}
        defaultDate={modalDefaultDate}
        onSaved={(s) => {
          if (selectedSessionDetail?.id === s.id) setSelectedSessionDetail(s);
          setActionSuccess(sessionToEdit ? 'Sessão atualizada.' : 'Sessão planejada.');
        }}
      />

      <RescheduleModal
        open={rescheduleModalOpen}
        onClose={() => setRescheduleModalOpen(false)}
        session={sessionToReschedule}
        onRescheduled={(s) => {
          setSelectedSessionDetail(s);
          setActionSuccess('Sessão reagendada.');
        }}
      />

      <ConfirmModal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Excluir sessão de estudo?"
        message="Esta sessão e o tempo estudado vinculado a ela serão removidos."
        confirmLabel="Excluir sessão"
        onConfirm={handleDelete}
      />
    </div>
  );
}
