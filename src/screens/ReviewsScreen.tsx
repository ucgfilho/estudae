import { useState, useMemo, useEffect } from 'react';
import { History } from 'lucide-react';
import { PageHeader, Alert, DisciplineDot, Skeleton } from '../components/ui/Display';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import {
  useDisciplines,
  useReviews,
  useErrorNotes,
  useToday,
} from '../hooks/useData';
import {
  completeReview,
  reconcileReviewsAndErrorNotes,
  resolveReviewDisplayTitle,
} from '../services/performance';
import { reviewBuckets } from '../domain/metrics';
import type { ReviewTask } from '../db/types';
import { errorMessage } from '../lib/utils';
import { formatDate, toDateKey } from '../lib/dates';
import { FlashcardDeck } from '../components/reviews/FlashcardDeck';
import { useSuccessToast } from '../components/ui/Toast';

const HISTORY_PAGE_SIZE = 10;

export function ReviewsScreen() {
  const today = useToday();

  const disciplines = useDisciplines();
  const reviews = useReviews();
  const errorNotes = useErrorNotes();

  const [ready, setReady] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE_SIZE);
  const setActionSuccess = useSuccessToast();

  const discMap = useMemo(() => new Map(disciplines.map((d) => [d.id, d])), [disciplines]);
  const errorNoteMap = useMemo(() => new Map(errorNotes.map((e) => [e.id, e])), [errorNotes]);

  // Reconcile on entry before accepting answers. Running it on each note
  // update can race with completion and restore an outdated pending task.
  useEffect(() => {
    let active = true;
    void reconcileReviewsAndErrorNotes()
      .catch(err => { if (active) setActionError(errorMessage(err)); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  const buckets = useMemo(() => reviewBuckets(reviews, today), [reviews, today]);
  const dueList = useMemo(() => [...buckets.overdue, ...buckets.today], [buckets]);
  const history = useMemo(() => reviews
    .filter(review => review.status === 'concluida')
    .map(review => ({
      review,
      completedAt: review.completedAt ? Date.parse(review.completedAt) : NaN,
    }))
    .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0)), [reviews]);

  const handleComplete = async (review: ReviewTask, stats?: { hits: number; misses: number }) => {
    setActionError(null);
    try {
      await completeReview(review.id, stats);
      if (!stats) setActionSuccess('Revisão marcada como concluída.');
    } catch (err) {
      setActionError(errorMessage(err));
      throw err;
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Revisões espaçadas"
        description="Revise no intervalo ideal para fixar o conteúdo na memória de longo prazo."
        actions={
          <Button
            variant="ghost"
            icon={<History className="size-4" />}
            aria-haspopup="dialog"
            onClick={() => setHistoryOpen(true)}
          >
            Ver histórico de revisões
          </Button>
        }
      />

      {actionError && (
        <Alert tone="danger" title="Não foi possível concluir a ação" onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      <div className="space-y-3">
        {ready ? (
          <FlashcardDeck
            key={today}
            reviews={dueList}
            notes={errorNoteMap}
            disciplines={discMap}
            onComplete={handleComplete}
          />
        ) : (
          <div role="status" aria-label="Preparando revisões…" className="mx-auto max-w-3xl space-y-4">
            <span className="sr-only">Preparando revisões…</span>
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-2 w-full rounded-full" />
            <Skeleton className="h-72 w-full rounded-2xl" />
          </div>
        )}
      </div>

      <Dialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Histórico de revisões"
        size="lg"
      >
        {history.length === 0 ? (
          <p className="text-sm text-fg-muted">As revisões concluídas aparecerão aqui.</p>
        ) : (
          <>
            <ul className="space-y-2">
              {history.slice(0, historyLimit).map(({ review, completedAt }) => {
                const discipline = discMap.get(review.disciplineId);
                const note = review.errorNoteId ? errorNoteMap.get(review.errorNoteId) : undefined;
                const stats = review.flashcardStats;

                return (
                  <li key={review.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 rounded-xl bg-surface-muted px-3.5 py-3">
                    <div className="min-w-0 flex-1 basis-56 space-y-1.5">
                      <p className="font-medium text-fg leading-snug wrap-anywhere">{resolveReviewDisplayTitle(review, note)}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                        {discipline && (
                          <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-fg wrap-anywhere">
                            <DisciplineDot color={discipline.color} />
                            {discipline.name}
                          </span>
                        )}
                        <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] text-fg-muted">
                          Intervalo de {review.intervalDays} {review.intervalDays === 1 ? 'dia' : 'dias'}
                        </span>
                        {stats && (
                          <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] tabular-nums text-fg-muted">
                            {stats.hits} {stats.hits === 1 ? 'acerto' : 'acertos'}, {stats.misses} {stats.misses === 1 ? 'erro' : 'erros'}
                          </span>
                        )}
                      </div>
                    </div>
                    {Number.isFinite(completedAt) && (
                      <time dateTime={toDateKey(completedAt)} className="shrink-0 text-xs font-medium text-fg-subtle tabular-nums">
                        {formatDate(toDateKey(completedAt))}
                      </time>
                    )}
                  </li>
                );
              })}
            </ul>
            {history.length > historyLimit && (
              <Button size="sm" className="mt-4" onClick={() => setHistoryLimit(limit => limit + HISTORY_PAGE_SIZE)}>
                Mostrar mais revisões
              </Button>
            )}
          </>
        )}
      </Dialog>
    </div>
  );
}
