import { useEffect, useMemo, useState } from 'react';
import { Award, BadgeCheck, Bird, BookOpen, Check, ChevronDown, Clock, Compass, ChevronsUp, Flag, Flame, Footprints, Gem, GraduationCap, HeartPulse, Medal, ScrollText, Shield, ShieldCheck, Snowflake, Star, Swords, Target, TrendingDown, TrendingUp, Trophy, type LucideIcon } from 'lucide-react';
import { Collapsible, Disclosure } from '../ui/Collapsible';
import { Card } from '../ui/Display';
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
  { label: `Estudo de ${XP.validMinutes} min ou meta`, value: `+${XP.studyDay} XP` },
  { label: 'Meta diária batida', value: `+${XP.dailyGoal} XP` },
  { label: `Revisão concluída (até ${XP.reviewsPerDayCap}/dia)`, value: `+${XP.review} XP` },
  { label: 'Flashcard acertado', value: `+${XP.flashcardHit} XP` },
  { label: `Retorno após ${XP.returnBonusMinMisses} ou mais faltas`, value: `+${XP.returnBonus} XP` },
] as const;

const XP_PENALTIES = [
  { label: 'Flashcard errado', value: `−${XP.flashcardMiss} XP` },
  { label: '1ª falta sem proteção', value: `−${XP.firstMiss} XP` },
  { label: 'Faltas seguidas sem proteção', value: `−${XP.nextMisses} XP/dia` },
] as const;

function RankEventRow({ event }: { event: { date: string; type: RankEventType; delta: number; label: string } }) {
  const st = EVENT_STYLE[event.type === 'study' && event.delta < 0 ? 'penalty' : event.type];
  const EIcon = st.icon;
  return (
    <li className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 text-xs">
      <EIcon className={cn('size-3.5 shrink-0', st.tone)} aria-hidden />
      <span className="shrink-0 tabular-nums font-medium text-fg-subtle">{formatDate(event.date)}</span>
      <span className="min-w-0 flex-1 text-fg leading-relaxed wrap-anywhere">{event.label}</span>
      {event.delta !== 0 && (
        <span
          className={cn(
            'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
            event.delta > 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
          )}
        >
          {event.delta > 0 ? '+' : '−'}{Math.abs(event.delta)}
        </span>
      )}
    </li>
  );
}

export function RankCard(input: RankInput) {
  const { sessions, reviews, settings, today } = input;
  const state = useMemo(() => computeRank({ sessions, reviews, settings, today }), [sessions, reviews, settings, today]);
  const [anim, setAnim] = useState<'up' | 'down' | null>(null);
  const [showAll, setShowAll] = useState(false);

  // Anima promoção/rebaixamento comparando com a última patente vista neste dispositivo.
  useEffect(() => {
    let prev: number | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      prev = raw === null ? null : Number.parseInt(raw, 10);
      localStorage.setItem(STORAGE_KEY, String(state.rankIndex));
    } catch {
      /* armazenamento indisponível: sem animação */
    }
    if (prev !== null && Number.isInteger(prev) && prev !== state.rankIndex) setAnim(state.rankIndex > prev ? 'up' : 'down');
  }, [state.rankIndex]);

  const { rank, nextRank } = state;
  const tier = tierOf(state.rankIndex);
  const Icon = tier.icon;
  const pct = Math.round(state.progress * 100);
  const initialEvents = state.events.slice(0, 4);
  const extraEvents = state.events.slice(4);
  const todayXpTone = state.todayXp > 0 ? 'text-success' : state.todayXp < 0 ? 'text-danger' : 'text-fg';

  return (
    <Card
      title="Patente"
      description="Ganhe XP ao estudar e revisar. Mantenha a constância para subir de patente."
      actions={
        anim && (
          <span
            role="status"
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', anim === 'up' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}
          >
            {anim === 'up' ? <TrendingUp className="size-3.5" aria-hidden /> : <TrendingDown className="size-3.5" aria-hidden />}
            {anim === 'up' ? 'Promovido!' : 'Rebaixado'}
          </span>
        )
      }
    >
      {/* Bloco principal: patente atual + progresso para a próxima */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,auto)_1fr] md:items-center md:gap-7">
        <div className="flex items-center gap-3.5">
          <div
            key={rank.id}
            className={cn(
              'grid size-14 shrink-0 place-items-center rounded-xl bg-surface-muted ring-1 ring-border/60 in-data-[theme=dark]:ring-0',
              anim === 'up' && 'animate-pop',
              anim === 'down' && 'animate-rank-drop',
            )}
          >
            <Icon className={cn('size-7', tier.color)} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-fg-muted">
              Patente atual · Nível {state.rankIndex + 1} de {RANKS.length}
            </p>
            <p className="text-xl font-bold tracking-tight text-fg leading-tight">{rank.name}</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-primary">{formatInteger(state.xp)} XP</p>
          </div>
        </div>

        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
            <span className="text-fg-muted">
              {nextRank ? (
                <>
                  Próxima patente: <strong className="font-semibold text-fg">{nextRank.name}</strong>
                </>
              ) : (
                <strong className="font-semibold text-fg">Patente máxima alcançada</strong>
              )}
            </span>
            <span className="tabular-nums text-fg-muted">
              <strong className="font-semibold text-fg">{pct}%</strong>
              {nextRank && (
                <>
                  {' '}· faltam <strong className="font-semibold text-fg">{formatInteger(state.xpToNext)} XP</strong>
                </>
              )}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={nextRank ? `Progresso para ${nextRank.name}` : 'Patente máxima'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted"
          >
            <div className="h-full rounded-full bg-primary transition-[width] duration-250 ease-emphasized" style={{ width: `${pct}%` }} />
          </div>

          <div className="flex flex-wrap justify-between gap-2 text-[11px] tabular-nums text-fg-subtle">
            <span>{rank.name} · {formatInteger(rank.minXp)} XP</span>
            <span>{nextRank ? `${nextRank.name} · ${formatInteger(nextRank.minXp)} XP` : `${formatInteger(rank.minXp)}+ XP`}</span>
          </div>
        </div>
      </div>

      {/* Alertas de risco ou bônus de retorno */}
      {state.atRiskPenalty > 0 && (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-lg bg-warning-soft px-3.5 py-2.5 text-xs sm:text-sm font-medium text-warning">
          <Flame className="size-4 shrink-0" aria-hidden />
          Estude pelo menos {XP.validMinutes} min hoje para evitar perder {formatInteger(state.atRiskPenalty)} XP.
        </p>
      )}

      {state.recoveryPending > 0 && (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-warning-soft px-3.5 py-2 text-xs font-medium text-warning">
          <HeartPulse className="size-4 shrink-0" aria-hidden />
          Bônus de retorno ativo: conclua um dia válido hoje para ganhar +{formatInteger(state.recoveryPending)} XP extras.
        </p>
      )}

      {/* Indicadores do dia, sequência e proteções */}
      <div className="mt-4 grid grid-cols-1 min-[22rem]:grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-lg bg-surface-muted/65 px-3.5 py-2.5 ring-1 ring-border/50 in-data-[theme=dark]:bg-surface-muted in-data-[theme=dark]:ring-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
            <TrendingUp className="size-3.5 text-fg-subtle" aria-hidden />
            Hoje
          </p>
          <p className={cn('mt-1 text-sm font-bold tabular-nums', todayXpTone)}>
            {state.todayXp >= 0 ? '+' : '−'}{formatInteger(Math.abs(state.todayXp))} XP
          </p>
          <p className={cn('mt-0.5 text-xs leading-snug', state.todayValid ? 'font-medium text-success' : state.atRiskPenalty > 0 ? 'text-warning' : 'text-fg-subtle')}>
            {state.todayValid
              ? 'Dia válido concluído'
              : state.atRiskPenalty > 0
                ? `Estude pelo menos ${XP.validMinutes} min para proteger`
                : `Estude pelo menos ${XP.validMinutes} min para validar o dia`}
          </p>
        </div>

        <div className="rounded-lg bg-surface-muted/65 px-3.5 py-2.5 ring-1 ring-border/50 in-data-[theme=dark]:bg-surface-muted in-data-[theme=dark]:ring-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
            <Flame className="size-3.5 text-fg-subtle" aria-hidden />
            Sequência
          </p>
          <p className="mt-1 text-sm font-bold tabular-nums text-fg">
            {state.streak} {state.streak === 1 ? 'dia seguido' : 'dias seguidos'}
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-fg-subtle">
            Recorde: {state.bestStreak} {state.bestStreak === 1 ? 'dia' : 'dias'}
          </p>
        </div>

        <div className="rounded-lg bg-surface-muted/65 px-3.5 py-2.5 ring-1 ring-border/50 in-data-[theme=dark]:bg-surface-muted in-data-[theme=dark]:ring-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
            <Snowflake className="size-3.5 text-fg-subtle" aria-hidden />
            Streak Freeze
          </p>
          <p className={cn('mt-1 text-sm font-bold', state.freezeAvailable ? 'text-info' : 'text-fg-muted')}>
            {state.freezeAvailable ? 'Disponível' : `Volta em ${state.freezeCooldownLeft} d`}
          </p>
          <p className="mt-0.5 text-xs text-fg-subtle">
            Protege 1 falta a cada {XP.freezeCooldownDays} dias
          </p>
        </div>

        <div className="rounded-lg bg-surface-muted/65 px-3.5 py-2.5 ring-1 ring-border/50 in-data-[theme=dark]:bg-surface-muted in-data-[theme=dark]:ring-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
            <ShieldCheck className="size-3.5 text-fg-subtle" aria-hidden />
            Escudo de Patente
          </p>
          <p className={cn('mt-1 text-sm font-bold', state.shield ? 'text-info' : 'text-fg-muted')}>
            {state.shield ? 'Ativo' : 'Inativo'}
          </p>
          <p className="mt-0.5 text-xs text-fg-subtle">
            {state.shield ? 'Impede 1 perda de patente' : `Ganho a cada ${XP.shieldEveryStudyDays} dias seguidos`}
          </p>
        </div>
      </div>

      {/* Detalhamento expansível: escada, histórico e regras */}
      <Disclosure
        className="mt-5 border-t border-border/70 pt-3"
        summaryClassName="flex min-h-9 max-lg:min-h-11 items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-fg-muted hover:bg-surface-muted/60 hover:text-fg transition-colors"
        summary={
          <>
            <span className="flex items-center gap-2">
              <Swords className="size-3.5 text-primary" aria-hidden />
              <span>Escada de patentes e histórico</span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-fg-subtle">
              <span className="group-data-[expanded=true]:hidden">Expandir</span>
              <span className="hidden group-data-[expanded=true]:inline">Recolher</span>
              <ChevronDown className="size-4 shrink-0 transition-transform duration-240 ease-emphasized group-data-[expanded=true]:rotate-180" aria-hidden />
            </span>
          </>
        }
      >
        <div className="mt-4 space-y-5">
          {/* 1. Escada de patentes */}
          <section aria-labelledby="rank-ladder-heading">
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="rank-ladder-heading" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-fg-muted">
                <Trophy className="size-3.5 text-fg-subtle" aria-hidden />
                Escada de patentes
              </h3>
              <span className="text-xs tabular-nums text-fg-subtle">
                {state.rankIndex + 1} de {RANKS.length} patentes alcançadas
              </span>
            </div>

            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-label="Patentes">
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
                      'flex flex-col justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors',
                      isCurrent
                        ? 'bg-primary-soft ring-1 ring-primary/50 text-fg'
                        : reached
                          ? 'bg-surface-muted text-fg'
                          : 'bg-surface-muted/45 text-fg-muted ring-1 ring-border/40 in-data-[theme=dark]:bg-surface-inset/70 in-data-[theme=dark]:ring-0',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <TIcon className={cn('size-3.5 shrink-0', reached ? t.color : 'text-fg-subtle')} aria-hidden />
                      {isCurrent ? (
                        <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary">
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
                  </li>
                );
              })}
            </ol>
          </section>

          {/* 2. Histórico de XP e Regras */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section
              aria-labelledby="xp-history-heading"
              className="rounded-xl bg-surface-muted/50 p-4 ring-1 ring-border/50 in-data-[theme=dark]:ring-0 lg:col-span-7"
            >
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 id="xp-history-heading" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-fg-muted">
                  <Clock className="size-3.5 text-fg-subtle" aria-hidden />
                  Histórico de XP
                </h3>
                {state.events.length > 0 && (
                  <span className="text-[11px] tabular-nums text-fg-subtle">
                    Últimos {state.events.length} registros
                  </span>
                )}
              </div>

              {state.events.length > 0 ? (
                <>
                  <ul className="divide-y divide-border/50">
                    {initialEvents.map((e, i) => (
                      <RankEventRow key={`${e.date}-${e.type}-${i}`} event={e} />
                    ))}
                  </ul>
                  {extraEvents.length > 0 && (
                    <>
                      <Collapsible open={showAll}>
                        <ul className="mt-2 divide-y divide-border/50 border-t border-border/50 pt-2">
                          {extraEvents.map((e, i) => (
                            <RankEventRow key={`${e.date}-${e.type}-${i + 4}`} event={e} />
                          ))}
                        </ul>
                      </Collapsible>
                      <button
                        type="button"
                        aria-expanded={showAll}
                        onClick={() => setShowAll((v) => !v)}
                        className="mt-2 inline-flex items-center gap-1 rounded-lg text-xs font-medium text-primary hover:underline max-lg:min-h-11 max-lg:px-2"
                      >
                        {showAll ? 'Ver menos' : `Ver mais (${extraEvents.length})`}
                        <ChevronDown className={cn('size-3.5 transition-transform duration-240 ease-emphasized', showAll && 'rotate-180')} aria-hidden />
                      </button>
                    </>
                  )}
                </>
              ) : (
                <p className="py-3 text-xs text-fg-subtle">
                  Nenhuma movimentação de XP registrada ainda. Conclua um dia de estudo ou revisão para começar.
                </p>
              )}
            </section>

            <section
              aria-labelledby="xp-rules-heading"
              className="rounded-xl bg-surface-muted/50 p-4 ring-1 ring-border/50 in-data-[theme=dark]:ring-0 lg:col-span-5"
            >
              <h3 id="xp-rules-heading" className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-fg-muted">
                <Award className="size-3.5 text-fg-subtle" aria-hidden />
                Como funciona o XP
              </h3>

              <div className="space-y-3.5">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-success">Ganhos</p>
                  <ul className="space-y-1.5 text-xs">
                    {XP_GAINS.map((rule) => (
                      <li key={rule.label} className="flex items-baseline justify-between gap-3 text-fg-muted">
                        <span>{rule.label}</span>
                        <span className="shrink-0 font-semibold tabular-nums text-success">{rule.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-border/50 pt-3">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-danger">Penalidades</p>
                  <p className="mb-2 text-xs text-fg-muted">
                    Depois do primeiro dia válido ou ganho de XP, dias que terminam sem estudo válido contam como falta, mesmo sem sessão planejada.
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {XP_PENALTIES.map((rule) => (
                      <li key={rule.label} className="flex items-baseline justify-between gap-3 text-fg-muted">
                        <span>{rule.label}</span>
                        <span className="shrink-0 font-semibold tabular-nums text-danger">{rule.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          </div>
        </div>
      </Disclosure>
    </Card>
  );
}
