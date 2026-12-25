import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { AuthScreen } from './screens/AuthScreen';
import { db, ensureSeed } from './db/db';
import {
  getAuthSession,
  getLocalSessionId,
  getActiveContestScopeId,
  setActiveContestScopeId,
  subscribeAuth,
  restoreCurrentSession,
  verifyCurrentSession,
  TEST_LOCAL_SESSION_ID,
  type AuthSessionDto,
} from './services/auth';
import { getUserContests, refreshUserContests, syncActiveContestMetadataFromDb } from './services/contests';
import { EntryLoading } from './components/ui/EntryLoading';
import { ScreenLoading } from './components/ui/ScreenLoading';
import { ToastProvider } from './components/ui/Toast';

const ContestSelectorScreen = lazy(() =>
  import('./screens/ContestSelectorScreen').then(mod => ({ default: mod.ContestSelectorScreen }))
);

const StudyWorkspace = lazy(() =>
  import('./StudyWorkspace').then((mod) => ({ default: mod.StudyWorkspace }))
);

export function App() {
  const [session, setSession] = useState<AuthSessionDto | null>(() => getAuthSession());
  const [registrationPending, setRegistrationPending] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [enteredSessionId, setEnteredSessionId] = useState<string | null>(null);
  const [showContestSelector, setShowContestSelector] = useState(false);

  useEffect(() => {
    let previousSessionId = getAuthSession()?.sessionId;
    const unsubscribe = subscribeAuth(() => {
      const next = getAuthSession();
      if (previousSessionId !== next?.sessionId) {
        previousSessionId = next?.sessionId;
        db.clearMemory();
        setEnteredSessionId(null);
        if (!next) setShowContestSelector(false);
      }
      setSession(next);
    });
    void restoreCurrentSession();
    return unsubscribe;
  }, []);

  const activeSessionId = registrationPending ? null : session?.sessionId ?? null;

  useEffect(() => {
    if (!activeSessionId) {
      setInitialized(true);
      return;
    }
    setInitialized(false);
    let cancelled = false;
    const load = async () => {
      if (getAuthSession()?.legacyToken) await verifyCurrentSession();
      if (cancelled || getLocalSessionId() !== activeSessionId) return;
      try {
        await refreshUserContests();
      } catch (err) {
        console.error('Falha ao carregar concursos da conta:', err);
      }
      if (cancelled || getLocalSessionId() !== activeSessionId) return;
      const contests = getUserContests();
      if (!contests.some((contest) => contest.id === getActiveContestScopeId())) {
        db.clearMemory();
        setActiveContestScopeId(contests[0]?.id ?? 'default');
      }
      await ensureSeed();
    };
    void load()
      .then(() => {
        if (cancelled) return;
        syncActiveContestMetadataFromDb();
        setInitialized(true);
      })
      .catch((err) => {
        console.error('Falha ao inicializar os dados do usuário:', err);
        if (!cancelled) setInitialized(true);
      });
    return () => { cancelled = true; };
  }, [activeSessionId]);

  useEffect(() => {
    if (!activeSessionId || activeSessionId === TEST_LOCAL_SESSION_ID) return;
    const refresh = async () => {
      if (document.visibilityState === 'visible') {
        if (getAuthSession()?.legacyToken) await verifyCurrentSession();
        if (getLocalSessionId() !== activeSessionId) return;
        await Promise.all([
          ensureSeed().catch((err) => console.error('Falha ao atualizar dados:', err)),
          showContestSelector && refreshUserContests().catch((err) => console.error('Falha ao atualizar concursos:', err)),
        ]);
      }
    };
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [activeSessionId, showContestSelector]);

  const isEntering = Boolean(activeSessionId && !showContestSelector && enteredSessionId !== activeSessionId);
  useEffect(() => {
    if (!isEntering) return;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
    const timer = window.setTimeout(() => setEnteredSessionId(activeSessionId), duration);
    return () => window.clearTimeout(timer);
  }, [activeSessionId, isEntering]);

  let screen: ReactNode;
  if (!session || registrationPending) {
    screen = (
      <AuthScreen
        onRegistrationPending={setRegistrationPending}
        onAuthenticated={(mode) => {
          setRegistrationPending(false);
          setSession(getAuthSession());
          setShowContestSelector(mode === 'login');
        }}
      />
    );
  } else if (showContestSelector) {
    screen = (
      <Suspense fallback={<EntryLoading />}>
        <ContestSelectorScreen
          initializing={!initialized}
          onSelectContest={() => setShowContestSelector(false)}
        />
      </Suspense>
    );
  } else if (!initialized || isEntering) {
    screen = <EntryLoading />;
  } else {
    screen = (
      <Suspense fallback={<ScreenLoading />}>
        <StudyWorkspace onSwitchContestScreen={() => setShowContestSelector(true)} />
      </Suspense>
    );
  }

  return <ToastProvider>{screen}</ToastProvider>;
}

export default App;
