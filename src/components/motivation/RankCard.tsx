import { useEffect, useMemo, useState } from 'react';
import { Award, BadgeCheck, BookOpen, ChevronDown, Compass, ChevronsUp, Flag, Flame, Footprints, GraduationCap, Medal, ScrollText, Shield, ShieldCheck, Snowflake, Star, Swords, Target, TrendingDown, TrendingUp, Trophy, HeartPulse, Bird, Gem, type LucideIcon } from 'lucide-react';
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

  return (
    <Card
      title="Patente"
      description="Ganhe XP ao estudar e revisar. Mantenha a constância para subir de patente."
      actions={
        anim && (
          <span
            role="status"
            className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', anim === 'up' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}
          >
            {anim === 'up' ? <TrendingUp className="size-3" aria-hidden /> : <TrendingDown className="size-3" aria-hidden />}
            {anim === 'up' ? 'Promovido!' : 'Rebaixado'}
          </span>
        )
      }
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex items-center gap-3">
          <div
            key={rank.id}
            className={cn(
              'grid size-14 shrink-0 place-items-center rounded-xl bg-surface-muted',
              anim === 'up' && 'animate-pop',
              anim === 'down' && 'animate-rank-drop',
            )}
          >
            <Icon className={cn('size-7', tier.color)} aria-hidden />
          </div>
          <div>
            <p className="text-xs font-medium text-fg-muted">Patente atual</p>
            <p className="text-xl font-bold text-fg">{rank.name}</p>
            <p className="text-sm tabular-nums text-fg-muted">{formatInteger(state.xp)} XP</p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <div
              role="progressbar"
              aria-label={nextRank ? `Progresso para ${nextRank.name}` : 'Patente máxima'}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              className="h-3 w-full overflow-hidden rounded-full bg-surface-muted"
            >
              <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1 flex flex-wrap justify-between gap-1 text-xs text-fg-muted">
              <span>{rank.name} · {formatInteger(rank.minXp)}</span>
              <span>{nextRank ? `${nextRank.name} · ${formatInteger(nextRank.minXp)} (faltam ${formatInteger(state.xpToNext)} XP)` : 'Patente máxima alcançada'}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-1 font-medium text-success">
              <TrendingUp className="size-3" aria-hidden /> Hoje: {state.todayXp >= 0 ? '+' : ''}{state.todayXp} XP
            </span>
            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1 font-medium', state.freezeAvailable ? 'bg-info-soft text-info' : 'bg-surface-muted text-fg-muted')}>
              <Snowflake className="size-3" aria-hidden />
              {state.freezeAvailable ? 'Streak Freeze disponível' : `Streak Freeze volta em ${state.freezeCooldownLeft} d`}
            </span>
            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1 font-medium', state.shield ? 'bg-info-soft text-info' : 'bg-surface-muted text-fg-muted')}>
              <ShieldCheck className="size-3" aria-hidden />
              {state.shield ? 'Escudo de Patente ativo' : `Escudo: a cada ${XP.shieldEveryStudyDays} dias seguidos`}
            </span>
            {state.recoveryPending > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-1 font-medium text-warning">
                <HeartPulse className="size-3" aria-hidden /> Bônus de retorno: +{formatInteger(state.recoveryPending)} XP hoje
              </span>
            )}
          </div>

          {state.atRiskPenalty > 0 && (
            <p role="alert" className="flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
              <Flame className="size-4 shrink-0" aria-hidden />
              Estude pelo menos {XP.validMinutes} min hoje para evitar perder {state.atRiskPenalty} XP.
            </p>
          )}
          {state.todayValid && <p className="text-xs text-success">Dia válido concluído. Sua patente está protegida hoje.</p>}
        </div>
      </div>

      <Disclosure
        className="mt-4"
        summaryClassName="flex items-center justify-between gap-2 text-xs font-medium text-fg-muted hover:text-fg"
        summary={
          <>
            <span className="flex items-center gap-1.5">
              <Swords className="size-3.5" aria-hidden /> Escada de patentes e histórico
            </span>
            <ChevronDown className="size-4 shrink-0 text-fg-muted transition-transform duration-240 ease-emphasized group-data-[expanded=true]:rotate-180" aria-hidden />
          </>
        }
      >
        <ol className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6" aria-label="Patentes">
          {RANKS.map((r, i) => {
            const t = tierOf(i);
            const TIcon = t.icon;
            const reached = i <= state.rankIndex;
            return (
              <li
                key={r.id}
                aria-current={i === state.rankIndex ? 'step' : undefined}
                className={cn('flex items-center gap-1.5 rounded-md px-2 py-1 text-xs', i === state.rankIndex ? 'bg-primary-soft font-semibold text-fg' : reached ? 'bg-surface-muted text-fg' : 'text-fg-subtle opacity-70')}
              >
                <TIcon className={cn('size-3.5 shrink-0', reached ? t.color : 'text-fg-subtle')} aria-hidden />
                <span className="wrap-anywhere">{r.name}</span>
                <span className="ml-auto tabular-nums text-[10px] text-fg-subtle">{formatInteger(r.minXp)}</span>
              </li>
            );
          })}
        </ol>
        {state.events.length > 0 && (
          <>
            <ul className="mt-3 space-y-1 text-xs">
              {initialEvents.map((e, i) => {
                const st = EVENT_STYLE[e.type];
                const EIcon = st.icon;
                return (
                  <li key={`${e.date}-${e.type}-${i}`} className="flex items-center gap-2 text-fg-muted">
                    <EIcon className={cn('size-3.5 shrink-0', st.tone)} aria-hidden />
                    <span className="tabular-nums">{formatDate(e.date)}</span>
                    <span className="min-w-0 flex-1 wrap-anywhere">{e.label}</span>
                    {e.delta !== 0 && <span className={cn('font-semibold tabular-nums', e.delta > 0 ? 'text-success' : 'text-danger')}>{e.delta > 0 ? '+' : '−'}{Math.abs(e.delta)}</span>}
                  </li>
                );
              })}
            </ul>
            {extraEvents.length > 0 && (
              <>
                <Collapsible open={showAll}>
                  <ul className="mt-1 space-y-1 text-xs">
                    {extraEvents.map((e, i) => {
                      const st = EVENT_STYLE[e.type];
                      const EIcon = st.icon;
                      return (
                        <li key={`${e.date}-${e.type}-${i + 4}`} className="flex items-center gap-2 text-fg-muted">
                          <EIcon className={cn('size-3.5 shrink-0', st.tone)} aria-hidden />
                          <span className="tabular-nums">{formatDate(e.date)}</span>
                          <span className="min-w-0 flex-1 wrap-anywhere">{e.label}</span>
                          {e.delta !== 0 && <span className={cn('font-semibold tabular-nums', e.delta > 0 ? 'text-success' : 'text-danger')}>{e.delta > 0 ? '+' : '−'}{Math.abs(e.delta)}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </Collapsible>
                <button
                  type="button"
                  aria-expanded={showAll}
                  onClick={() => setShowAll((v) => !v)}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline max-lg:min-h-9 max-lg:px-2"
                >
                  {showAll ? 'Ver menos' : 'Ver mais'}
                  <ChevronDown className={cn('size-3.5 transition-transform duration-240 ease-emphasized', showAll && 'rotate-180')} aria-hidden />
                </button>
              </>
            )}
          </>
        )}
        <div className="mt-3 space-y-1 text-[11px] text-fg-subtle">
          <p className="flex items-center gap-1 font-medium text-fg-muted">
            <Award className="size-3" aria-hidden /> Como funciona o XP
          </p>
          <ul className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
            <li><span className="font-semibold text-success">+{XP.studyDay} XP</span> por dia válido (≥{XP.validMinutes} min ou meta batida)</li>
            <li><span className="font-semibold text-success">+{XP.dailyGoal} XP</span> ao bater a meta diária</li>
            <li><span className="font-semibold text-success">+{XP.flashcardHit} XP</span> por flashcard acertado</li>
            <li><span className="font-semibold text-danger">−{XP.flashcardMiss} XP</span> por flashcard errado</li>
            <li><span className="font-semibold text-success">+{XP.returnBonus} XP</span> ao retomar após 2+ dias de ausência</li>
            <li><span className="font-semibold text-danger">−{XP.firstMiss} XP</span> na 1ª falta seguida</li>
            <li><span className="font-semibold text-danger">−{XP.nextMisses} XP</span> por dia a partir da 2ª falta seguida</li>
          </ul>
        </div>
      </Disclosure>
    </Card>
  );
}
