import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BadgeCheck, Bird, BookOpen, Check, ChevronDown, Compass, ChevronsUp, Flag, Flame, Footprints, Gem, GraduationCap, HeartPulse, Medal, ScrollText, Shield, ShieldCheck, Snowflake, Star, Swords, Target, TrendingDown, TrendingUp, Trophy, type LucideIcon } from 'lucide-react';
import { Collapsible, Disclosure } from '../ui/Collapsible';
import { ProgressBar } from '../ui/Display';
import { computeRank, RANKS, XP, type RankEventType, type RankInput } from '../../domain/rank';
import { formatInteger } from '../../lib/format';
import { formatDate } from '../../lib/dates';
import { cn } from '../../lib/utils';

const STORAGE_KEY = 'bnb:rank:last-seen';

/** Ícone por patente (índice em RANKS), na mesma ordem. */
const RANK_ICONS: LucideIcon[] = [
  Footprints, ChevronsUp, Shield, Swords, ShieldCheck, BadgeCheck,
  Medal, Star, Flag, Compass, BookOpen, GraduationCap,
  Target, ScrollText, Bird, Gem, Flame, Trophy,
];

/** Emblema e cor por faixa de patente (índice em RANKS). */
export function tierOf(index: number): { icon: LucideIcon; color: string } {
  const icon = RANK_ICONS[index] ?? Trophy;
  if (index < 4) return { icon, color: 'text-fg-muted' };
  if (index < 8) return { icon, color: 'text-info' };
  if (index < 12) return { icon, color: 'text-warning' };
  if (index < 15) return { icon, color: 'text-accent' };
  if (index < 17) return { icon, color: 'text-primary' };
  return { icon, color: 'text-primary' };
}

const EVENT_STYLE: Record<RankEventType, { icon: LucideIcon; tone: string }> = {
  study: { icon: TrendingUp, tone: 'text-success' },
  penalty: { icon: TrendingDown, tone: 'text-danger' },
  freeze: { icon: Snowflake, tone: 'text-info' },
  recovery: { icon: HeartPulse, tone: 'text-success' },
  'shield-used': { icon: ShieldCheck, tone: 'text-info' },
  'shield-earned': { icon: ShieldCheck, tone: 'text-info' },
};

const XP_GAINS = [
  { label: `Estudar ${XP.validMinutes} min ou atingir a meta`, value: `+${XP.studyDay} XP` },
  { label: 'Meta diária atingida', value: `+${XP.dailyGoal} XP` },
  { label: `Revisão concluída (até ${XP.reviewsPerDayCap}/dia)`, value: `+${XP.review} XP` },
  { label: 'Acerto em flashcard', value: `+${XP.flashcardHit} XP` },
  { label: `Retorno após ${XP.returnBonusMinMisses} ou mais faltas`, value: `+${XP.returnBonus} XP` },
] as const;

const XP_PENALTIES = [
  { label: 'Erro em flashcard', value: `−${XP.flashcardMiss} XP` },
  { label: '1ª falta sem proteção', value: `−${XP.firstMiss} XP` },
  { label: 'Faltas seguidas sem proteção', value: `−${XP.nextMisses} XP/dia` },
] as const;

function RankEventRow({ event }: { event: { date: string; type: RankEventType; delta: number; label: string } }) {
  const st = EVENT_STYLE[event.type === 'study' && event.delta < 0 ? 'penalty' : event.type];
  const EIcon = st.icon;
  return (
    <li className="flex items-center gap-3 py-2 first:pt-0 last:pb-0 text-xs">
      <EIcon className={cn('size-3.5 shrink-0', st.tone)} aria-hidden />
      <span className="shrink-0 tabular-nums font-medium text-fg-subtle">{formatDate(event.date)}</span>
      <span className="min-w-0 flex-1 text-fg leading-relaxed wrap-anywhere">{event.label}</span>
      {event.delta !== 0 && (
        <span
          className={cn(
            'shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold tabular-nums',
            event.delta > 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
          )}
        >
          {event.delta > 0 ? '+' : '−'}{Math.abs(event.delta)}
        </span>
      )}
    </li>
  );
}

function RankDetails({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Disclosure
      className="border-t border-border"
      summaryClassName="flex min-h-11 items-center justify-between gap-3 py-2 text-sm font-medium text-fg-muted hover:text-fg"
      summary={expanded => (
        <>
          <span>{title}</span>
          <ChevronDown className={cn('size-4 shrink-0 motion-safe:transition-transform', expanded && 'rotate-180')} aria-hidden />
        </>
      )}
      contentClassName="pb-3"
    >
      {children}
    </Disclosure>
  );
}

export function RankCard({ sessions, reviews, settings, today }: RankInput) {
  const state = useMemo(() => computeRank({ sessions, reviews, settings, today }), [sessions, reviews, settings, today]);
  const [anim, setAnim] = useState<'up' | 'down' | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const previous = raw === null ? null : Number.parseInt(raw, 10);
      localStorage.setItem(STORAGE_KEY, String(state.rankIndex));
      if (previous !== null && Number.isInteger(previous) && previous !== state.rankIndex) {
        setAnim(state.rankIndex > previous ? 'up' : 'down');
      }
    } catch {
      // A patente continua visível quando o armazenamento está indisponível.
    }
  }, [state.rankIndex]);

  const { rank, nextRank, events } = state;
  const { icon: Icon, color } = tierOf(state.rankIndex);
  const extraEvents = events.slice(4);
  const xpToday = state.todayXp > 0 ? `+${formatInteger(state.todayXp)}` : formatInteger(state.todayXp);

  return (
    <section aria-label="Patente" className="rounded-xl bg-surface panel-padding ring-1 ring-border in-data-[theme=dark]:ring-0">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <div key={rank.id} className={cn(
            'grid size-11 shrink-0 place-items-center rounded-lg bg-surface-muted',
            anim === 'up' && 'motion-safe:animate-pop',
            anim === 'down' && 'motion-safe:animate-rank-drop',
          )}>
            <Icon className={cn('size-5', color)} aria-hidden />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-medium text-fg-muted">Patente atual</h2>
            <p className="wrap-anywhere text-lg font-bold leading-tight text-fg">{rank.name}</p>
            <p className="text-sm tabular-nums text-fg-muted">{formatInteger(state.xp)} XP</p>
          </div>
        </div>

        <div className="space-y-2">
          {nextRank ? (
            <>
              <p className="text-sm text-fg-muted">
                Faltam <strong className="font-semibold text-fg">{formatInteger(state.xpToNext)} XP</strong> para {nextRank.name}
              </p>
              <ProgressBar value={Math.round(state.progress * 100)} max={100} label={`Progresso para ${nextRank.name}`} />
            </>
          ) : (
            <p className="text-sm font-medium text-fg">Patente máxima alcançada</p>
          )}
        </div>
      </div>

      {anim && (
        <p role="status" className={cn('mt-3 text-sm font-medium', anim === 'up' ? 'text-success' : 'text-danger')}>
          {anim === 'up' ? 'Promovido!' : 'Rebaixado'}
        </p>
      )}
      {state.atRiskPenalty > 0 && (
        <p role="alert" className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
          Estude pelo menos {XP.validMinutes} min hoje para evitar perder {formatInteger(state.atRiskPenalty)} XP.
        </p>
      )}
      {state.recoveryPending > 0 && (
        <p className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-sm text-success">
          Complete um dia de estudo válido para ganhar {formatInteger(state.recoveryPending)} XP de retorno.
        </p>
      )}

      <div className="mt-4">
        <RankDetails title="Histórico de XP">
          {events.length > 0 ? (
            <>
              <ul className="divide-y divide-border" aria-label="Movimentações recentes de XP">
                {events.slice(0, 4).map((event, index) => (
                  <RankEventRow key={`${event.date}-${event.type}-${index}`} event={event} />
                ))}
              </ul>
              {extraEvents.length > 0 && (
                <>
                  <Collapsible open={showAll}>
                    <ul className="mt-2 divide-y divide-border border-t border-border pt-2" aria-label="Movimentações anteriores de XP">
                      {extraEvents.map((event, index) => (
                        <RankEventRow key={`${event.date}-${event.type}-${index}`} event={event} />
                      ))}
                    </ul>
                  </Collapsible>
                  <button
                    type="button"
                    aria-expanded={showAll}
                    onClick={() => setShowAll(value => !value)}
                    className="min-h-11 rounded px-1 text-sm font-medium text-primary hover:underline"
                  >
                    {showAll ? 'Ver menos' : `Ver mais (${extraEvents.length})`}
                  </button>
                </>
              )}
            </>
          ) : (
            <p className="text-sm text-fg-muted">Estude ou revise para registrar seu primeiro ganho de XP.</p>
          )}
        </RankDetails>
        <RankDetails title="Escada de patentes">
          <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-label="Patentes">
            {RANKS.map((r, i) => {
              const t = tierOf(i);
              const TIcon = t.icon;
              const isCurrent = i === state.rankIndex;
              const reached = i <= state.rankIndex;
              return (
                <li
                  key={r.id}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cn(
                    'aspect-square relative overflow-hidden rounded-lg px-2 py-2 text-xs transition-colors',
                    isCurrent
                      ? 'bg-primary-soft ring-1 ring-primary/50 text-fg'
                      : reached
                        ? 'bg-surface-muted text-fg'
                        : 'bg-surface-muted/45 text-fg-muted ring-1 ring-border/40 in-data-[theme=dark]:bg-surface-inset/70 in-data-[theme=dark]:ring-0',
                  )}
                >
                  {/* Ícone translúcido no fundo do quadrado */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-10 mix-blend-multiply">
                    <TIcon className={cn('size-20 shrink-0', reached ? t.color : 'text-fg-subtle')} aria-hidden />
                  </div>
                  <div className="relative z-10 flex flex-col justify-between gap-1">
                    <div className="flex items-center justify-between gap-1">
                      <TIcon className={cn('size-3.5 shrink-0', reached ? t.color : 'text-fg-subtle')} aria-hidden />
                      {isCurrent ? (
                        <span className="rounded bg-primary/15 px-1 py-1 text-[10px] font-semibold leading-none text-primary">
                          Atual
                        </span>
                      ) : reached ? (
                        <Check className="size-3 shrink-0 text-success" aria-hidden />
                      ) : (
                        <span className="text-[10px] tabular-nums text-fg-subtle">#{i + 1}</span>
                      )}
                    </div>
                    <span className={cn('leading-snug wrap-anywhere', isCurrent ? 'font-semibold' : 'font-medium')}>
                      {r.name}
                    </span>
                    <span className="text-[11px] tabular-nums text-fg-subtle">
                      {formatInteger(r.minXp)} XP
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </RankDetails>
        <RankDetails title="Constância e regras de XP">
          <div className="@container">
            <div className="grid gap-3 @min-[34rem]:grid-cols-2">
              <section className="min-w-0 rounded-lg border border-border bg-surface-muted/35 p-3 sm:p-4">
                <h3 className="mb-3 text-sm font-semibold text-fg">Seu ritmo</h3>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-fg-muted">XP de hoje</dt>
                    <dd className="mt-1">
                      <span className="block text-lg font-semibold tabular-nums text-fg">{xpToday} XP</span>
                      <span className="mt-1 block text-fg-muted">{state.todayValid ? 'Dia válido concluído' : 'Dia em andamento'}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">Sequência</dt>
                    <dd className="mt-1">
                      <span className="block text-lg font-semibold tabular-nums text-fg">
                        {state.streak} {state.streak === 1 ? 'dia seguido' : 'dias seguidos'}
                      </span>
                      <span className="mt-1 block text-fg-muted">
                        Recorde de {state.bestStreak} {state.bestStreak === 1 ? 'dia' : 'dias'}
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="min-w-0 rounded-lg border border-border bg-surface-muted/35 p-3 sm:p-4">
                <h3 className="mb-2 text-sm font-semibold text-fg">Proteções</h3>
                <dl className="divide-y divide-border text-sm">
                  <div className="py-2">
                    <dt className="font-medium text-fg">Proteção de sequência</dt>
                    <dd className="mt-0.5 text-fg-muted">
                      <span className="block font-medium text-fg">
                        {state.freezeAvailable ? 'Disponível' : `Volta em ${state.freezeCooldownLeft} dias`}
                      </span>
                      Cobre uma falta a cada {XP.freezeCooldownDays} dias.
                    </dd>
                  </div>
                  <div className="pt-2">
                    <dt className="font-medium text-fg">Escudo de patente</dt>
                    <dd className="mt-0.5 text-fg-muted">
                      <span className="block font-medium text-fg">{state.shield ? 'Ativo' : 'Inativo'}</span>
                      Evita uma queda de patente. Ganhe um escudo a cada {XP.shieldEveryStudyDays} dias seguidos.
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            <div className="mt-4 grid gap-3 @min-[34rem]:grid-cols-2">
              {([
                { title: 'Ganhos', rules: XP_GAINS, color: 'text-success' },
                { title: 'Penalidades', rules: XP_PENALTIES, color: 'text-danger' },
              ] as const).map(({ title, rules, color }) => (
                <section key={title} className="min-w-0 rounded-lg border border-border p-3 sm:p-4">
                  <h3 className="mb-2 text-sm font-semibold text-fg">{title}</h3>
                  <ul className="divide-y divide-border text-sm text-fg-muted">
                    {rules.map(({ label, value }) => (
                      <li key={label} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="min-w-0 wrap-anywhere">{label}</span>
                        <span className={cn('shrink-0 whitespace-nowrap font-semibold tabular-nums', color)}>{value}</span>
                      </li>
                    ))}
                  </ul>
                  {title === 'Penalidades' && (
                    <p className="mt-2 border-t border-border pt-2 text-sm leading-relaxed text-fg-muted">
                      Após o primeiro dia válido ou ganho de XP, um dia sem estudo suficiente conta como falta.
                    </p>
                  )}
                </section>
              ))}
            </div>
          </div>
        </RankDetails>
      </div>
    </section>
  );
}
