import { Header } from './Header';
import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  CalendarClock,
  Timer,
  CheckSquare,
  AlertOctagon,
  RotateCcw,
  ClipboardList,
  BookMarked,
  BarChart3,
  Settings,
  ArrowLeftRight,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { usePresence } from '../../lib/usePresence';
import { IconButton } from '../ui/Button';
import { BnbLogo } from '../ui/BnbLogo';
import { useReviews, useErrorNotes, useActiveTimer, useToday, useSettings } from '../../hooks/useData';
import { daysUntil, reviewBuckets } from '../../domain/metrics';
import { reconcileReviewsAndErrorNotes } from '../../services/performance';
import type { UserContestProfile } from '../../services/contests';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeContest?: UserContestProfile;
  contestCount?: number;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSwitchContestScreen?: () => void;
}

export const NAV_ITEMS = [
  { to: '/', label: 'Visão geral', shortLabel: 'Início', icon: LayoutDashboard, section: 'Execução e agenda' },
  { to: '/calendario', label: 'Calendário', shortLabel: 'Agenda', icon: Calendar },
  { to: '/cronograma', label: 'Ciclo de estudos', shortLabel: 'Ciclo', icon: CalendarClock },
  { to: '/estudar-agora', label: 'Estudar agora', shortLabel: 'Estudar', icon: Timer },
  { to: '/questoes', label: 'Questões', icon: CheckSquare, section: 'Prática e retenção' },
  { to: '/erros', label: 'Caderno de erros', icon: AlertOctagon },
  { to: '/revisoes', label: 'Revisões', icon: RotateCcw },
  { to: '/simulados', label: 'Simulados', icon: ClipboardList },
  { to: '/disciplinas', label: 'Disciplinas e conteúdos', shortLabel: 'Edital', icon: BookMarked, section: 'Base e acompanhamento' },
  { to: '/relatorios', label: 'Desempenho', icon: BarChart3 },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  activeContest,
  contestCount = 1,
  collapsed,
  onToggleCollapsed,
  onSwitchContestScreen,
}: SidebarProps) {
  const today = useToday();
  const reviews = useReviews();
  const errorNotes = useErrorNotes();
  const timer = useActiveTimer();
  const settings = useSettings();

  // Mantém Revisões e Caderno de Erros sincronizados (mesma contagem) em qualquer tela.
  useEffect(() => {
    if (reviews.length === 0 && errorNotes.length === 0) return;
    void reconcileReviewsAndErrorNotes();
  }, [reviews.length, errorNotes]);

  // Fecha o drawer mobile ao pressionar Esc.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        event.stopPropagation();
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const buckets = reviewBuckets(reviews, today);
  const pendingReviewsCount = buckets.overdue.length + buckets.today.length;
  const pendingErrorsCount = errorNotes.length;
  const isTimerRunning = Boolean(timer && timer.status === 'running');
  const dailyGoal = settings?.dailyGoalMinutes ?? 120;
  const weeklyGoal = settings?.weeklyGoalMinutes ?? 840;
  const timeGoalsDisabled = dailyGoal === 0 && weeklyGoal === 0;
  const examDaysLeft = daysUntil(settings?.examDate ?? null, today);

  const backdrop = usePresence(mobileOpen, 240);

  return (
    <>
      {/* Mobile backdrop */}
      {backdrop.render && (
        // unslop-anything-ignore clickable-div
        <div
          data-state={backdrop.state}
          className={cn(
            'fixed inset-0 z-30 bg-black/40 lg:hidden',
            backdrop.state === 'open'
              ? 'animate-[backdrop-in_240ms_var(--ease-emphasized)_both]'
              : 'animate-[backdrop-out_240ms_ease-in_both] pointer-events-none',
          )}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar container */}
      <aside
        id="main-navigation"
        data-collapsed={collapsed}
        className={cn(
          'fixed inset-y-0 left-0 z-40 max-lg:z-50 flex shrink-0 max-lg:pl-[env(safe-area-inset-left)] max-lg:w-80 max-lg:max-w-[90vw] max-lg:shadow-2xl max-lg:pt-[env(safe-area-inset-top)] max-lg:pb-[env(safe-area-inset-bottom)] flex-col navigation-chrome bg-surface transition-[width,translate,visibility] duration-240 ease-emphasized lg:static lg:translate-x-0 lg:transition-[width]',
          collapsed ? 'lg:w-16' : 'lg:w-60 xl:w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full max-lg:invisible max-lg:transition-discrete',
        )}
        aria-label="Navegação principal"
      >
        {/* Branding header: estudaê */}
        <div className="flex h-14 max-lg:[@media(max-height:500px)]:h-12 shrink-0 items-center justify-between overflow-hidden px-4">
          <div className="sidebar-label flex min-w-0 items-center gap-2 overflow-hidden lg:whitespace-nowrap">
            <BnbLogo className="size-7 shrink-0 rounded-md" />
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-fg whitespace-nowrap leading-tight">
                estudaê
              </p>
            </div>
          </div>
          <IconButton
            label={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            icon={collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            onClick={onToggleCollapsed}
            aria-controls="sidebar-links"
            aria-expanded={!collapsed}
            className="ml-auto max-lg:hidden"
            size="sm"
          />
          <IconButton
            label="Fechar menu lateral"
            icon={<X className="size-4" />}
            onClick={onCloseMobile}
            className="lg:hidden"
            size="sm"
          />
        </div>

        {mobileOpen && <Header mobile />}

        {/* Navigation list */}
        <nav id="sidebar-links" aria-label="Menu principal" className="flex-1 overflow-y-auto overscroll-contain px-2 py-3 max-lg:[@media(max-height:500px)]:py-1 space-y-1">
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isReviews = item.to === '/revisoes';
            const isErrors = item.to === '/erros';
            const isStudy = item.to === '/estudar-agora';

            return (
              <div key={item.to}>
                {item.section && (
                  <div
                    className={cn(
                      'px-2 pb-1 text-[11px] font-medium text-fg-subtle select-none',
                      idx > 0 && 'mt-3 pt-2',
                    )}
                  >
                    <span className="sidebar-label block truncate" title={item.section}>{item.section}</span>
                  </div>
                )}
                <NavLink
                  to={item.to}
                  onClick={onCloseMobile}
                  aria-label={item.label}
                  aria-describedby={isStudy && isTimerRunning ? 'sidebar-study-status' : undefined}
                  title={item.label}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-2 rounded-lg px-2 py-2 max-lg:min-h-12 max-lg:[@media(max-height:500px)]:min-h-11 max-lg:gap-3 text-sm font-medium transition-[color,background-color,padding] duration-200',
                      collapsed && 'lg:pl-3 lg:pr-0',
                      isActive
                        ? 'nav-selected font-semibold'
                        : 'text-fg-muted hover:bg-surface-muted hover:text-fg',
                    )
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="sidebar-label min-w-0 flex-1 max-lg:wrap-anywhere lg:truncate">{item.label}</span>

                  {/* Indicadores de atividade da navegação */}
                  {isStudy && isTimerRunning && (
                    <span
                      id="sidebar-study-status"
                      className={cn('relative mr-2 size-2 shrink-0 rounded-full bg-primary', collapsed && 'lg:absolute lg:right-1.5 lg:top-1.5 lg:mr-0')}
                      title="Cronômetro em andamento"
                    >
                      <span className="pointer-events-none absolute inset-0 rounded-full bg-primary opacity-70 motion-safe:animate-ping" aria-hidden="true" />
                      <span className="sr-only">Sessão de estudo em andamento</span>
                    </span>
                  )}
                  {isReviews && pendingReviewsCount > 0 && (
                    <span
                      className={cn(
                        'sidebar-label shrink-0 rounded-full px-1 py-1 text-[10px] font-bold tabular-nums leading-none',
                        buckets.overdue.length > 0
                          ? 'bg-danger text-status-fg'
                          : 'bg-warning-soft text-warning',
                      )}
                      title={`${pendingReviewsCount} revisão(ões) pendente(s)`}
                    >
                      {pendingReviewsCount}
                    </span>
                  )}
                  {isErrors && pendingErrorsCount > 0 && (
                    <span
                      className="sidebar-label shrink-0 rounded-full bg-surface-muted px-1 py-1 text-[10px] font-medium text-fg-muted tabular-nums leading-none"
                      title={`${pendingErrorsCount} erro(s) registrado(s)`}
                    >
                      {pendingErrorsCount}
                    </span>
                  )}
                </NavLink>
              </div>
            );
          })}
        </nav>

        {/* Botão de Trocar Concurso na parte inferior */}
        {onSwitchContestScreen && (
          <div className="p-2 max-lg:[@media(max-height:500px)]:p-1">
            <button
              type="button"
              data-testid="sidebar-switch-contest-button"
              onClick={() => {
                onCloseMobile();
                onSwitchContestScreen();
              }}
              aria-label="Trocar concurso"
              title={contestCount && contestCount > 1 ? `Trocar concurso (${contestCount} disponíveis)` : 'Trocar concurso'}
              className="group flex w-full cursor-pointer items-center gap-2 overflow-hidden rounded-lg bg-surface-muted/40 p-2 max-lg:[@media(max-height:500px)]:p-2 text-left transition-colors hover:bg-surface-muted lg:px-2"
            >
              <div className="sidebar-label min-w-0 flex-1 lg:whitespace-nowrap">
                <div
                  className="text-xs font-semibold text-fg group-hover:text-primary transition-colors max-lg:wrap-break-word lg:truncate"
                  title={activeContest ? activeContest.name : 'Concurso ativo'}
                >
                  {activeContest ? activeContest.name : 'Concurso ativo'}
                </div>
                <div
                  className="text-[11px] text-fg-subtle max-lg:wrap-break-word lg:truncate mt-1 max-lg:[@media(max-height:500px)]:hidden"
                  title={activeContest ? activeContest.role : 'Analista de Sistemas — Desenvolvimento'}
                >
                  {activeContest ? activeContest.role : 'Analista de Sistemas — Desenvolvimento'}
                </div>
                {!timeGoalsDisabled && (
                  <div
                    className="mt-1 text-[11px] text-fg-muted lg:truncate tabular-nums max-lg:[@media(max-height:500px)]:hidden"
                    title={`${dailyGoal > 0 ? `Meta: ${dailyGoal} min/dia · ` : ''}${weeklyGoal} min/sem`}
                  >
                    {dailyGoal > 0 ? `Meta: ${dailyGoal} min/dia · ` : ''}{weeklyGoal} min/sem
                  </div>
                )}
                {examDaysLeft !== null && (
                  <div className="mt-1 text-[11px] font-medium text-fg-muted tabular-nums xl:hidden max-lg:[@media(max-height:500px)]:hidden">
                    {examDaysLeft > 0
                      ? `${examDaysLeft} dias até a prova`
                      : examDaysLeft === 0
                        ? 'Dia da prova hoje!'
                        : `Prova há ${Math.abs(examDaysLeft)} dias`}
                  </div>
                )}
              </div>
              <div className="flex size-7 items-center justify-center rounded-md bg-surface text-fg-muted group-hover:text-primary transition-colors shrink-0 max-lg:ml-2">
                <ArrowLeftRight className="size-3.5" aria-hidden="true" />
              </div>
            </button>
          </div>
        )}

        {!onSwitchContestScreen && (
          <div className="sidebar-label p-3 text-[11px] text-fg-subtle">
            <div
              className="font-semibold text-fg lg:truncate"
              title={activeContest ? activeContest.name : 'Concurso ativo'}
            >
              {activeContest ? activeContest.name : 'Concurso ativo'}
            </div>
            <div
              className="max-lg:wrap-anywhere lg:truncate"
              title={activeContest ? activeContest.role : 'Analista de Sistemas — Desenvolvimento'}
            >
              {activeContest ? activeContest.role : 'Analista de Sistemas — Desenvolvimento'}
            </div>
            {!timeGoalsDisabled && <div className="mt-1 text-fg-muted tabular-nums">{dailyGoal > 0 ? `Meta: ${dailyGoal} min/dia · ` : ''}{weeklyGoal} min/sem</div>}
          </div>
        )}
      </aside>
    </>
  );
}
