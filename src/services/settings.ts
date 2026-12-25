import { db, ensureSeed } from '../db/db';
import { SETTINGS_ID, type Settings } from '../db/types';
import { DEFAULT_SETTINGS } from '../db/seed';
import { isValidDateKey } from '../lib/dates';
import { ValidationError } from './sessions';
import { getActiveContestScopeId, getLocalSessionId, syncBatchMutationsToApi } from './auth';
import { reviewsAffectedByNewIntervals } from '../domain/reviews';

export async function getSettings(): Promise<Settings> {
  const settings = await db.settings.get(SETTINGS_ID);
  if (settings) return settings;
  await ensureSeed();
  return (await db.settings.get(SETTINGS_ID)) ?? { ...DEFAULT_SETTINGS };
}

export function validateSettingsPatch(patch: Partial<Settings>): string | null {
  const intIn = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
  if (patch.dailyGoalMinutes !== undefined && !intIn(patch.dailyGoalMinutes, 0, 1440)) return 'A meta diária deve ser um inteiro entre 0 e 1440 minutos.';
  if (patch.weeklyGoalMinutes !== undefined && !intIn(patch.weeklyGoalMinutes, 0, 10080)) return 'A meta semanal deve ser um inteiro entre 0 e 10080 minutos.';
  if (patch.dailyQuestionGoal !== undefined && patch.dailyQuestionGoal !== null && !intIn(patch.dailyQuestionGoal, 1, 10000)) return 'A meta diária de questões deve ser um inteiro entre 1 e 10000.';
  if (patch.accuracyGoal !== undefined && !intIn(patch.accuracyGoal, 1, 100)) return 'A meta de acerto deve ser um inteiro entre 1 e 100.';
  if (patch.topicCompletionGoal !== undefined && patch.topicCompletionGoal !== null && !intIn(patch.topicCompletionGoal, 1, 100)) return 'A meta de conclusão de tópicos deve ser um inteiro entre 1 e 100.';
  if (patch.contestExamBoard !== undefined && patch.contestExamBoard.length > 150) return 'Informe uma banca examinadora válida.';
  if (patch.examDate !== undefined && patch.examDate !== null && !isValidDateKey(patch.examDate)) return 'Informe uma data de prova válida.';
  if (patch.reviewIntervals !== undefined && (patch.reviewIntervals.length === 0 || !patch.reviewIntervals.every((n) => intIn(n, 1, 365)))) return 'Intervalos de revisão inválidos.';
  if (patch.distribution !== undefined && !Object.values(patch.distribution).every((n) => intIn(n, 0, 10080))) return 'A distribuição deve conter minutos inteiros não negativos.';
  return null;
}

export async function updateSettings({ theme: _theme, ...patch }: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const error = validateSettingsPatch(patch);
  if (error) throw new ValidationError(error);
  const sessionId = getLocalSessionId();
  const scope = getActiveContestScopeId();
  const current = db.settings.getSync(SETTINGS_ID) ?? await getSettings();
  if (sessionId !== getLocalSessionId() || scope !== getActiveContestScopeId()) {
    throw new Error('O concurso ou a sessão mudou antes do salvamento.');
  }
  const existingReviews = patch.reviewIntervals ? db.reviews.toArraySync() : [];
  const changedReviews = patch.reviewIntervals
    ? reviewsAffectedByNewIntervals(existingReviews, current.reviewIntervals, patch.reviewIntervals)
    : [];
  const operations = [
    { table: 'settings' as const, action: 'patch' as const, changes: patch },
    ...(changedReviews.length ? [{ table: 'reviews' as const, action: 'upsert' as const, records: changedReviews }] : []),
  ];
  if (!await syncBatchMutationsToApi(operations, scope)) {
    throw new Error('O servidor não confirmou o salvamento. Confira sua conexão e salve novamente.');
  }
  if (sessionId !== getLocalSessionId() || scope !== getActiveContestScopeId()) {
    throw new Error('O concurso ou a sessão mudou durante o salvamento.');
  }
  const latest = db.settings.getSync(SETTINGS_ID) ?? current;
  if (changedReviews.length) {
    const previousIntervals = new Map(existingReviews.map(review => [review.id, review.intervalDays]));
    const changedIntervals = new Map(changedReviews.map(review => [review.id, review.intervalDays]));
    db.reviews.replaceAllSilent(db.reviews.toArraySync().map(review => {
      const intervalDays = changedIntervals.get(review.id);
      return intervalDays !== undefined && review.status === 'pendente' && review.intervalDays === previousIntervals.get(review.id)
        ? { ...review, intervalDays }
        : review;
    }));
  }
  db.applyLocalSettings({ ...latest, ...patch, theme: 'light', id: SETTINGS_ID });
}
