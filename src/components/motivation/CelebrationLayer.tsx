import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Flame, NotebookPen, Sparkles, Target, Trophy, type LucideIcon } from 'lucide-react';
import { useActiveTimer, useDisciplines, useQuestionLogs, useSessions, useSettings, useToday } from '../../hooks/useData';
import { useCelebrationsEnabled } from '../../hooks/useCelebrationPrefs';
import {
  comparedToYesterday,
  detectAchievements,
  formatAchievementMessage,
  nextPendingToday,
  primaryAchievement,
  snapshot,
  type AchievementKind,
  type MotivationSnapshot,
} from '../../domain/motivation';
import { startPlannedTimer } from '../../services/timer';
import { useToast } from '../ui/Toast';
import { Confetti } from './Confetti';

const ICONS: Record<AchievementKind, LucideIcon> = {
  'session-complete': CheckCircle2,
  'daily-goal': Target,
  'schedule-complete': Trophy,
  'question-goal': Target,
  'questions-great': Sparkles,
  'questions-perfect': Trophy,
  'personal-best': Trophy,
  'streak-milestone': Flame,
  'questions-logged': NotebookPen,
};

const SHORT_LABEL: Partial<Record<AchievementKind, string>> = {
  'daily-goal': 'Meta diária batida',
  'schedule-complete': 'Sessões planejadas do dia completo',
  'question-goal': 'Meta de questões batida',
  'personal-best': 'Recorde pessoal',
  'questions-perfect': '100% de acerto',
};

/** Conquistas de nível "dia" só são celebradas uma vez por data (mesmo após recarregar). */
const ONCE_PER_DAY: AchievementKind[] = ['daily-goal', 'schedule-complete', 'question-goal'];

function alreadyCelebrated(kind: AchievementKind, today: string): boolean {
  try {
    const key = `motivation:celebrated:${kind}:${today}`;
    if (localStorage.getItem(key)) return true;
    localStorage.setItem(key, '1');
  } catch {
    // sem armazenamento: celebra normalmente
  }
  return false;
}

export function CelebrationLayer() {
  const navigate = useNavigate();
  const { notify, error } = useToast();
  const today = useToday();
  const disciplines = useDisciplines();
  const activeTimer = useActiveTimer();
  const enabled = useCelebrationsEnabled();

  const sessions = useSessions();
  const logs = useQuestionLogs();
  const settings = useSettings();

  const prevRef = useRef<MotivationSnapshot | null>(null);
  const [effect, setEffect] = useState({ burst: 0, big: false });

  useEffect(() => {
    if (!settings) return;
    const next = snapshot(sessions, logs, settings, today);
    const prev = prevRef.current;
    prevRef.current = next;
    if (!prev) return;

    const list = detectAchievements(prev, next, sessions, logs, settings?.accuracyGoal ?? 80).filter(
      (a) => !ONCE_PER_DAY.includes(a.kind) || !alreadyCelebrated(a.kind, today),
    );
    const primary = primaryAchievement(list);
    if (!primary) return;

    const discName = primary.disciplineId ? disciplines.find((d) => d.id === primary.disciplineId)?.name : undefined;
    const studiedMinutes = primary.kind === 'session-complete' || primary.kind === 'daily-goal'
      ? sessions.find((s) => s.id === primary.detail?.replace('+', '').replace(' min', ''))?.actualSeconds
      : undefined;
    const streakDays = primary.kind === 'streak-milestone' ? parseInt(primary.detail?.replace(' dias seguidos', '') ?? '', 10) : undefined;

    const { title, body } = formatAchievementMessage(primary.kind, primary.detail, discName, studiedMinutes, streakDays);
    const showsTime = list.some((a) => a.kind === 'session-complete' || a.kind === 'daily-goal');
    const details = [...new Set([
      ...list.filter(a => a !== primary).flatMap(a => SHORT_LABEL[a.kind] ?? []),
      ...list.flatMap(a => {
        if (!a.detail) return [];
        const discipline = disciplines.find(d => d.id === a.disciplineId)?.name;
        return discipline ? `${discipline}: ${a.detail}` : a.detail;
      }),
      ...(showsTime ? [comparedToYesterday(sessions, today)] : []),
    ].filter((detail): detail is string => Boolean(detail)))];

    const nextBlock = nextPendingToday(sessions, today);
    const isQuestion = primary.kind.startsWith('questions') || primary.kind === 'personal-best';
    const action = primary.tier === 'info'
      ? { label: 'Abrir Caderno de Erros', run: () => navigate('/erros') }
      : !isQuestion && nextBlock && !activeTimer
        ? {
            label: 'Iniciar próximo bloco',
            run: async () => {
              try {
                await startPlannedTimer(nextBlock.id);
                navigate('/estudar-agora');
              } catch {
                error('Não foi possível iniciar o próximo bloco.');
              }
            },
          }
        : undefined;

    notify({ title, message: body, details, action, icon: ICONS[primary.kind],
      tone: primary.tier === 'info' ? 'info' : 'success' });
    if (primary.tier !== 'info') setEffect(previous => ({ burst: previous.burst + 1, big: primary.tier === 'big' }));
  }, [sessions, logs, settings, today, disciplines, activeTimer, navigate, notify, error]);

  return enabled ? <Confetti burst={effect.burst} intensity={effect.big ? 'big' : 'small'} /> : null;
}
