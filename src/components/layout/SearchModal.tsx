import { useDebouncedSearch } from '../../hooks/useDebouncedSearch';
import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog } from '../ui/Dialog';
import { InputWithIcon } from '../ui/Form';
import { useTopics, useDisciplines, useSessions, useErrorNotes } from '../../hooks/useData';
import { Search, BookOpen, Calendar, AlertOctagon, ArrowRight } from 'lucide-react';
import { formatDate } from '../../lib/dates';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const topics = useTopics();
  const disciplines = useDisciplines();
  const sessions = useSessions();
  const errorNotes = useErrorNotes();

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const discMap = useMemo(() => new Map(disciplines.map((d) => [d.id, d])), [disciplines]);

  const settled = useDebouncedSearch(query);
  const results = useMemo(() => {
    const q = settled.trim().toLowerCase();
    if (!q) return { topics: [], sessions: [], errorNotes: [] };

    const matchedTopics = topics
      .filter((t) => t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q))
      .slice(0, 5);

    const matchedSessions = sessions
      .filter((s) => s.objective.toLowerCase().includes(q) || s.notes.toLowerCase().includes(q))
      .slice(0, 5);

    const matchedErrors = errorNotes
      .filter(
        (e) =>
          e.explanation.toLowerCase().includes(q) ||
          e.sourceReference.toLowerCase().includes(q)
      )
      .slice(0, 5);

    return { topics: matchedTopics, sessions: matchedSessions, errorNotes: matchedErrors };
  }, [settled, topics, sessions, errorNotes]);

  const totalResults = results.topics.length + results.sessions.length + results.errorNotes.length;

  return (
    <Dialog open={open} onClose={onClose} title="Buscar no conteúdo" size="md">
      <div className="space-y-4">
        <InputWithIcon
          aria-label="Buscar no conteúdo"
          type="search"
          icon={<Search className="size-4" />}
          placeholder="Buscar por tópico, objetivo, anotação ou erro..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />

        {query === settled && query.trim() && totalResults === 0 && (
          <p className="py-6 text-center text-sm text-fg-muted">
            Nenhum resultado encontrado para &quot;{query}&quot;.
          </p>
        )}

        <div inert={query !== settled} aria-busy={query !== settled} className="space-y-4 max-h-[60vh] overflow-y-auto overscroll-contain pr-1">
          {results.topics.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle flex items-center gap-1 mb-2">
                <BookOpen className="size-3.5" /> Tópicos
              </div>
              <div className="space-y-1">
                {results.topics.map((t) => {
                  const d = discMap.get(t.disciplineId);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/disciplinas');
                      }}
                      className="w-full text-left p-2 max-lg:p-3 max-lg:min-h-11 rounded-lg hover:bg-surface-muted flex items-center justify-between gap-2 text-sm group"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-fg wrap-anywhere">{t.title}</div>
                        <div className="text-xs text-fg-muted wrap-anywhere">{d?.name}</div>
                      </div>
                      <ArrowRight className="size-4 text-fg-subtle shrink-0 opacity-0 max-lg:opacity-60 group-hover:opacity-100 transition-opacity" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results.sessions.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle flex items-center gap-1 mb-2">
                <Calendar className="size-3.5" /> Sessões de Estudo
              </div>
              <div className="space-y-1">
                {results.sessions.map((s) => {
                  const d = discMap.get(s.disciplineId);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/calendario');
                      }}
                      className="w-full text-left p-2 max-lg:p-3 max-lg:min-h-11 rounded-lg hover:bg-surface-muted flex items-center justify-between gap-2 text-sm group"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="font-medium text-fg wrap-anywhere">{s.objective || 'Sessão de estudo'}</div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted wrap-anywhere">
                          <span>{formatDate(s.date)}</span>
                          {d?.name && <span>{d.name}</span>}
                          <span className="tabular-nums">{s.plannedMinutes} min</span>
                        </div>
                      </div>
                      <ArrowRight className="size-4 text-fg-subtle shrink-0 opacity-0 max-lg:opacity-60 group-hover:opacity-100 transition-opacity" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results.errorNotes.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle flex items-center gap-1 mb-2">
                <AlertOctagon className="size-3.5" /> Caderno de Erros
              </div>
              <div className="space-y-1">
                {results.errorNotes.map((e) => {
                  const d = discMap.get(e.disciplineId);
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/erros');
                      }}
                      className="w-full text-left p-2 max-lg:p-3 max-lg:min-h-11 rounded-lg hover:bg-surface-muted flex items-center justify-between gap-2 text-sm group"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-fg wrap-anywhere">
                          {e.sourceReference || e.explanation}
                        </div>
                        <div className="text-xs text-fg-muted wrap-anywhere">{d?.name}</div>
                      </div>
                      <ArrowRight className="size-4 text-fg-subtle shrink-0 opacity-0 max-lg:opacity-60 group-hover:opacity-100 transition-opacity" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
