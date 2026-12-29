import { ThemeToggle } from '../components/ui/ThemeToggle';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ContestBackgroundGlow, EntryLoading } from '../components/ui/EntryLoading';
import { BnbLogo } from '../components/ui/BnbLogo';
import { Avatar } from '../components/ui/Avatar';
import {
  deleteContestProfile,
  getActiveContestScopeId,
  getUserContests,
  subscribeContests,
  switchActiveContest,
  type UserContestProfile,
} from '../services/contests';
import { getAuthSession, logoutUser, subscribeAuth } from '../services/auth';
import { CONTEST_LIMIT_MESSAGE, MAX_USER_CONTESTS } from '../domain/contestLimit';
import { cn } from '../lib/utils';

import { ScreenLoading } from '../components/ui/ScreenLoading';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useToast } from '../components/ui/Toast';

const ProfileModal = lazy(() =>
  import('../components/profile/ProfileModal').then((mod) => ({ default: mod.ProfileModal }))
);
const NewContestModal = lazy(() =>
  import('../components/modals/NewContestModal').then((mod) => ({ default: mod.NewContestModal }))
);

interface ContestSelectorScreenProps {
  initializing?: boolean;
  onSelectContest: (contest: UserContestProfile) => void;
}

export function ContestSelectorScreen({ onSelectContest, initializing = false }: ContestSelectorScreenProps) {
  const [authUser, setAuthUser] = useState(() => getAuthSession()?.user ?? null);
  const [contests, setContests] = useState<UserContestProfile[]>(() => getUserContests());
  const [pendingContest, setPendingContest] = useState<UserContestProfile | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [manageMode, setManageMode] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<UserContestProfile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const toast = useToast();

  const atContestLimit = contests.length >= MAX_USER_CONTESTS;
  const activeScopeId = getActiveContestScopeId();

  useEffect(() => {
    setContests(getUserContests());
    const unsubContests = subscribeContests(() => {
      setContests(getUserContests());
    });
    const unsubAuth = subscribeAuth(() => {
      setAuthUser(getAuthSession()?.user ?? null);
    });
    return () => {
      unsubContests();
      unsubAuth();
    };
  }, []);

  const handleChoose = useCallback(async (contest: UserContestProfile) => {
    if (loadingId) return;
    if (initializing) {
      setPendingContest(contest);
      return;
    }
    setErrorMsg(null);
    setLoadingId(contest.id);
    try {
      const activated = await switchActiveContest(contest.id);
      onSelectContest(activated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar concurso.');
    } finally {
      setLoadingId(null);
    }
  }, [initializing, loadingId, onSelectContest]);

  useEffect(() => {
    if (!initializing && pendingContest) {
      setPendingContest(null);
      void handleChoose(pendingContest);
    }
  }, [initializing, pendingContest, handleChoose]);

  const handleDelete = (contest: UserContestProfile) => {
    if (contests.length <= 1) {
      setErrorMsg('Mantenha pelo menos um concurso ativo na sua conta.');
      return;
    }
    setPendingDelete(contest);
  };

  const confirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteContestProfile(pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível remover o concurso.');
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const isBusy = loadingId !== null || pendingContest !== null;

  if (initializing) {
    return <EntryLoading />;
  }

  return (
    <div
      data-testid="contest-selector-screen"
      className="contest-selector-screen relative isolate min-h-dvh pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] flex flex-col justify-between overflow-hidden bg-canvas text-fg"
    >
      <ContestBackgroundGlow />
      {/* Topo com Logo estudaê e botão Sair */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 sm:px-8 sm:py-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <BnbLogo className="size-9 sm:size-10 shrink-0 rounded-xl shadow-md" />
          <div className="min-w-0">
            <div className="text-base sm:text-xl font-bold tracking-tight text-fg whitespace-nowrap">
              estudaê
            </div>
            <div className="text-[11px] text-fg-muted max-sm:hidden">
              Seus concursos e ciclos de estudo
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <ThemeToggle />
          {authUser && (
            <button
              type="button"
              data-testid="selector-profile-button"
              disabled={isBusy}
              onClick={() => setProfileOpen(true)}
              title={`Editar perfil (${authUser.name})`}
              aria-label={`Editar perfil (${authUser.name})`}
              className="inline-flex control-height min-w-11 items-center justify-center gap-2 rounded-lg bg-surface px-2 sm:px-2 text-xs font-medium text-fg transition cursor-pointer disabled:opacity-50"
            >
              <Avatar name={authUser.name || authUser.email} src={authUser.avatarUrl} size="sm" />
              <span className="hidden sm:inline-block max-w-36 truncate font-semibold text-fg">
                {authUser.name}
              </span>
              <Pencil className="hidden min-[380px]:block size-3 text-fg-subtle shrink-0" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void logoutUser().catch(() => toast.error('Não foi possível encerrar a sessão. Tente novamente.'));
            }}
            className="inline-flex control-height min-w-11 items-center justify-center gap-1 rounded-lg bg-surface px-2 sm:px-3 text-xs font-medium text-fg-muted hover:text-danger transition cursor-pointer"
          >
            <LogOut className="size-3.5 shrink-0" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Conteúdo Central estilo Netflix Profiles */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-6 sm:py-10 max-w-5xl w-full mx-auto text-center">
        <div className="space-y-2 mb-8 sm:mb-10">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-fg">
            Qual concurso você vai estudar agora?
          </h1>
          <p className="text-sm leading-relaxed text-fg-muted max-w-xl mx-auto">
            Escolha um concurso para continuar seus estudos ou adicione um novo edital.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-xl bg-danger-soft/30 px-4 py-2 text-xs text-danger max-w-md">
            {errorMsg}
          </div>
        )}

        {/* Grade de Perfis de Concursos (Estilo Netflix) */}
        <div aria-busy={isBusy} className="flex flex-wrap items-stretch justify-center gap-4 sm:gap-6 w-full max-w-5xl">
          {contests.map((contest) => {
            const isLoading = loadingId === contest.id || pendingContest?.id === contest.id;
            const isDimmed = isBusy && !isLoading;
            const isCurrent = contest.id === activeScopeId;
            return (
              <div
                key={contest.id}
                className="group relative w-full max-w-[260px] min-[440px]:w-[calc(50%_-_0.5rem)] min-[440px]:max-w-[208px] sm:w-52 rounded-xl flex flex-col"
              >
                <button
                  type="button"
                  data-testid={`contest-card-${contest.id}`}
                  aria-busy={isLoading}
                  disabled={isBusy}
                  onClick={() => void handleChoose(contest)}
                  className={cn(
                    'flex flex-1 flex-col items-center p-4 text-center rounded-xl transition-[color,background-color,box-shadow,opacity] duration-150 cursor-pointer',
                    isLoading
                      ? 'bg-primary-soft ring-2 ring-inset ring-primary shadow-md disabled:cursor-wait'
                      : isDimmed
                        ? cn(isCurrent ? 'bg-primary-soft' : 'bg-surface', 'opacity-50 disabled:cursor-not-allowed')
                        : cn(
                            isCurrent ? 'bg-primary-soft' : 'bg-surface',
                            'hover:bg-surface-muted active:bg-primary-soft active:ring-2 active:ring-inset active:ring-primary active:shadow-sm',
                          ),
                  )}
                >
                  {/* Emblema do concurso */}
                  <div
                    className="w-20 sm:w-24 min-h-20 sm:min-h-24 p-2 rounded-xl flex flex-col items-center justify-center text-white font-bold mb-3 wrap-anywhere"
                    style={{
                      backgroundColor: contest.accentColor || '#1E40AF',
                    }}
                  >
                    <span className="text-xl sm:text-2xl tracking-tight">
                      {contest.shortName}
                    </span>
                  </div>

                  <div className={cn('w-full wrap-anywhere font-semibold text-base text-fg transition-colors', !isBusy && 'group-hover:text-primary')}>
                    {contest.name}
                  </div>
                  <div className="w-full wrap-anywhere text-sm leading-relaxed text-fg-muted mt-1">{contest.role}</div>

                  <div className="mt-auto flex w-full flex-wrap items-center justify-center gap-3 pt-4 text-xs text-fg-subtle">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="size-3.5 text-primary" aria-hidden="true" />
                      {contest.disciplineCount} disc.
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarRange className="size-3.5 text-accent" aria-hidden="true" />
                      Ciclo
                    </span>
                  </div>

                  <div className="h-4 mt-2 flex items-center justify-center">
                    {isLoading && (
                      <Loader2
                        data-testid={`contest-card-spinner-${contest.id}`}
                        className="size-4 animate-spin text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>

                {manageMode && contests.length > 1 && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(contest)}
                    title="Excluir concurso"
                    aria-label={`Excluir concurso ${contest.name}`}
                    className="absolute top-2 right-2 size-8 max-lg:size-11 rounded-full bg-danger-soft text-danger hover:bg-danger hover:text-status-fg flex items-center justify-center transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5 max-lg:size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Card "+ Novo concurso" */}
          <button
            type="button"
            data-testid="new-contest-card-button"
            disabled={atContestLimit || isBusy}
            aria-describedby={atContestLimit ? "contest-limit" : undefined}
            onClick={() => setShowNewModal(true)}
            className={cn(
              'group w-full max-w-[260px] min-[440px]:w-[calc(50%_-_0.5rem)] min-[440px]:max-w-[208px] sm:w-52 rounded-xl bg-surface/50 p-4 flex flex-col items-center text-center transition-[color,background-color,opacity] duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
              !isBusy && !atContestLimit && 'hover:bg-primary-soft/15',
            )}
          >
            <div
              className={cn(
                'size-20 sm:size-24 rounded-xl bg-surface-muted text-fg-muted flex items-center justify-center mb-3 transition-colors duration-150',
                !isBusy && !atContestLimit && 'group-hover:bg-primary/15 group-hover:text-primary',
              )}
            >
              <Plus className="size-9 stroke-[2]" />
            </div>
            <div className={cn('font-bold text-sm sm:text-base text-fg transition', !isBusy && !atContestLimit && 'group-hover:text-primary')}>
              Novo concurso
            </div>
            <div className="text-xs text-fg-muted mt-1">
              {atContestLimit ? "Limite atingido" : "Adicionar à minha conta"}
            </div>
          </button>
        </div>

        {atContestLimit && (
          <p id="contest-limit" role="status" className="mt-4 text-sm text-fg-muted">{CONTEST_LIMIT_MESSAGE}</p>
        )}

        {contests.length > 1 && (
          <div className="mt-8">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setManageMode((prev) => !prev)}
              className="rounded-lg bg-surface px-4 py-2 max-lg:py-2 max-lg:min-h-11 text-xs font-semibold text-fg-muted hover:text-fg transition disabled:opacity-50"
            >
              {manageMode ? 'Concluir gerenciamento' : 'Gerenciar concursos'}
            </button>
          </div>
        )}
      </main>

      <footer className="relative z-10 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-[11px] leading-relaxed text-fg-subtle">
        estudaê · Ciclos contínuos de estudos a partir do seu edital verticalizado
      </footer>

      {showNewModal && (
        <Suspense fallback={<ScreenLoading />}>
          <NewContestModal
            open={showNewModal}
            onClose={() => setShowNewModal(false)}
            onCreated={(created) => {
              setShowNewModal(false);
              onSelectContest(created);
            }}
          />
        </Suspense>
      )}

      {profileOpen && (
        <Suspense fallback={<ScreenLoading />}>
          <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
        </Suspense>
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
        title={pendingDelete ? `Excluir concurso ${pendingDelete.name}?` : 'Excluir concurso?'}
        message="Os dados, disciplinas e histórico de estudos deste concurso serão removidos da sua conta."
        confirmLabel="Excluir concurso"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
