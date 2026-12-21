import { ThemeToggle } from '../ui/ThemeToggle';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Timer as TimerIcon,
  CalendarDays,
  LogOut,
  Pencil,
} from 'lucide-react';
import { IconButton } from '../ui/Button';
import { Badge } from '../ui/Display';
import { Avatar } from '../ui/Avatar';
import { ProfileModal } from '../profile/ProfileModal';
import { tierOf } from '../motivation/RankCard';
import { useSettings, useActiveTimer, useSessions, useReviews, useToday, useWorkerTick } from '../../hooks/useData';
import { getAuthSession, logoutUser, subscribeAuth } from '../../services/auth';
import { formatLongDate } from '../../lib/dates';
import { daysUntil } from '../../domain/metrics';
import { computeRank } from '../../domain/rank';
import { elapsedSeconds } from '../../domain/timer';
import { formatClock } from '../../lib/format';
import { cn } from '../../lib/utils';
import { BnbLogo } from '../ui/BnbLogo';
import { useToast } from '../ui/Toast';
import type { UserContestProfile } from '../../services/contests';

interface HeaderProps {
  activeContest?: UserContestProfile;
}

function HeaderTimerChip({
  timer,
  onOpen,
}: {
  timer: NonNullable<ReturnType<typeof useActiveTimer>>;
  onOpen: () => void;
}) {
  const timerNow = useWorkerTick(timer.status === 'running');
  const timerSeconds = elapsedSeconds(timer, timerNow);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex control-height items-center gap-1.5 sm:gap-2 rounded-lg bg-primary-soft px-2.5 text-xs font-semibold text-primary transition-colors hover:brightness-95"
      title="Sessão de estudo em andamento: abrir o cronômetro"
    >
      <TimerIcon className="size-3.5" aria-hidden="true" />
      <span className="hidden sm:inline">
        {timer.status === 'paused' ? 'Pausado' : 'Em foco'}
      </span>
      <span className="tabular-nums">{formatClock(timerSeconds)}</span>
    </button>
  );
}

export function Header({
  activeContest,
}: HeaderProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [authUser, setAuthUser] = useState(() => getAuthSession()?.user ?? null);
  const settings = useSettings();
  const sessions = useSessions();
  const reviews = useReviews();
  const timer = useActiveTimer();
  const today = useToday();
  const navigate = useNavigate();
  const toast = useToast();
  const longDateLabel = formatLongDate(today);

  const rankState = useMemo(
    () => computeRank({ sessions, reviews, settings, today }),
    [sessions, reviews, settings, today],
  );
  const rankTier = tierOf(rankState.rankIndex);
  const RankIcon = rankTier.icon;

  useEffect(() => {
    return subscribeAuth(() => {
      setAuthUser(getAuthSession()?.user ?? null);
    });
  }, []);

  const handleLogout = () => {
    void logoutUser().catch(() => toast.error('Não foi possível encerrar a sessão. Tente novamente.'));
  };

  const examDaysLeft = daysUntil(settings?.examDate ?? null, today);

  return (
    <>
      <header className="sticky top-0 [@media(max-height:480px)]:static z-20 flex min-h-14 py-1 max-lg:min-h-[calc(3.5rem+env(safe-area-inset-top))] max-lg:pt-[calc(0.25rem+env(safe-area-inset-top))] shrink-0 items-center justify-between gap-2 navigation-chrome bg-surface pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <BnbLogo className="size-7 shrink-0 lg:hidden rounded-lg" />

          <div className={cn('min-w-0 lg:hidden', timer && 'max-[24rem]:hidden')}>
            <p className="text-sm font-bold leading-tight whitespace-nowrap">estudaê</p>
            <p
              className="max-w-36 truncate text-xs text-fg-muted sm:max-w-52"
              title={activeContest?.name ?? 'Seu espaço de estudos'}
            >
              {activeContest?.name ?? 'Seu espaço de estudos'}
            </p>
          </div>

          <div className="hidden md:flex min-w-0 items-center gap-2">
            <CalendarDays className="size-4 shrink-0 text-fg-subtle" />
            <span className="truncate text-xs sm:text-sm font-medium text-fg" title={longDateLabel}>
              {longDateLabel}
            </span>
          </div>

          {examDaysLeft !== null && (
            <Badge
              tone={examDaysLeft <= 14 ? 'danger' : examDaysLeft <= 30 ? 'warning' : 'primary'}
              className="hidden xl:inline-flex shrink-0 whitespace-nowrap"
            >
              {examDaysLeft > 0
                ? `${examDaysLeft} dias até a prova`
                : examDaysLeft === 0
                  ? 'Dia da prova hoje!'
                  : `Prova realizada há ${Math.abs(examDaysLeft)} dias`}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <ThemeToggle />
          {timer && (
            <HeaderTimerChip timer={timer} onOpen={() => navigate('/estudar-agora')} />
          )}

          {authUser && (
            <button
              type="button"
              data-testid="header-profile-button"
              onClick={() => setProfileOpen(true)}
              title={`Editar perfil (${authUser.name} · Patente: ${rankState.rank.name} · ${rankState.xp} XP)`}
              className="inline-flex control-height min-w-11 items-center justify-center gap-2 rounded-lg bg-surface hover:bg-surface-muted px-2.5 max-sm:px-2 py-1.5 text-xs font-medium text-fg transition-colors cursor-pointer"
              aria-label="Editar perfil"
            >
              <span
                data-testid="header-rank-icon"
                title={`Patente atual: ${rankState.rank.name} (${rankState.xp} XP)`}
                className="hidden sm:inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-fg"
              >
                <RankIcon className="size-3.5" strokeWidth={2.25} aria-hidden="true" />
              </span>
              <Avatar name={authUser.name || authUser.email} src={authUser.avatarUrl} size="xs" />
              <span className="hidden max-w-36 truncate font-medium text-fg md:block">
                {authUser.name}
              </span>
              <Pencil className="hidden sm:block size-3 text-fg-subtle shrink-0" aria-hidden="true" />
            </button>
          )}

          <IconButton
            label="Sair da conta"
            icon={<LogOut className="size-4" />}
            onClick={handleLogout}
          />
        </div>
      </header>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
}
