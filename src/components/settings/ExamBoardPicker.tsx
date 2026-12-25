import { useEffect, useRef, useState } from 'react';
import { Building2, Check, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { EXAM_BOARDS, normalizeExamBoard } from '../../domain/examBoards';
import { Input } from '../ui/Form';

// Only verified institutional assets should be added here. A text label remains
// visible when no official artwork is available, or when an asset fails to load.
const logos: Record<string, string> = {};

function BoardLogo({ board }: { board: string }) {
  const [failed, setFailed] = useState(false);
  const logo = logos[normalizeExamBoard(board)];
  return logo && !failed
    ? <img src={logo} alt="" className="h-11 w-full object-contain" onError={() => setFailed(true)} />
    : <Building2 aria-hidden="true" className="size-7 text-fg-muted" />;
}

export function ExamBoardPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(4);
  const viewport = useRef<HTMLDivElement>(null);
  const normalizedQuery = normalizeExamBoard(query);
  const selectedKey = normalizeExamBoard(value);
  const hasSelected = EXAM_BOARDS.some(board => normalizeExamBoard(board) === selectedKey);
  const catalog = value && !hasSelected ? [value, ...EXAM_BOARDS] : EXAM_BOARDS;
  const matching = catalog.filter(board => normalizeExamBoard(board).includes(normalizedQuery));
  // Keep the chosen board in view when opening or reopening settings.
  const selected = matching.find(board => normalizeExamBoard(board) === selectedKey);
  const boards = selected && !normalizedQuery ? [selected, ...matching.filter(board => board !== selected)] : matching;
  const pageCount = Math.max(1, Math.ceil(boards.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = boards.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const canAdd = query.trim().length > 0 && query.trim().length <= 150 &&
    !catalog.some(board => normalizeExamBoard(board) === normalizedQuery);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    function update() {
      const width = element!.clientWidth;
      if (width > 0) setPageSize(Math.max(1, Math.min(7, Math.floor((width + 12) / 116))));
    }
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
          <Input aria-label="Pesquisar banca" placeholder="Pesquisar banca" value={query} maxLength={150}
            className="pl-9" onChange={event => { setQuery(event.target.value); setPage(0); }} />
        </div>
        <p className="text-sm text-fg-muted">
          {value ? <>Selecionada: <strong className="text-fg">{value}</strong></> : 'Nenhuma banca definida'}
          {value && <button type="button" className="ml-2 text-xs font-semibold text-primary hover:underline" onClick={() => { onChange(''); setQuery(''); setPage(0); }}>Remover seleção</button>}
        </p>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" aria-label="Bancas anteriores" disabled={currentPage === 0}
          onClick={() => setPage(currentPage - 1)}
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-fg transition hover:bg-surface-muted disabled:opacity-35 disabled:cursor-not-allowed">
          <ChevronLeft className="size-5" />
        </button>
        <div ref={viewport} className="min-w-0 flex-1">
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${pageSize}, minmax(0, 1fr))` }} role="group" aria-label="Bancas examinadoras">
            {visible.map(board => {
              const active = normalizeExamBoard(board) === selectedKey;
              return (
                <button type="button" key={board} aria-pressed={active} title={board}
                  onClick={() => onChange(board)}
                  className={`relative flex aspect-square min-w-0 flex-col items-center justify-center gap-2 rounded-xl border p-2 text-center transition focus-visible:outline-2 focus-visible:outline-primary ${active ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border bg-surface hover:border-primary/50 hover:bg-surface-muted/40'}`}>
                  {active && <Check aria-hidden="true" className="absolute right-2 top-2 size-4 text-primary" />}
                  <BoardLogo board={board} />
                  <span className="line-clamp-3 max-w-full break-words text-xs font-semibold text-fg">{board}</span>
                </button>
              );
            })}
          </div>
          {!visible.length && <p className="py-6 text-center text-sm text-fg-muted">Nenhuma banca encontrada.</p>}
        </div>
        <button type="button" aria-label="Próximas bancas" disabled={currentPage >= pageCount - 1}
          onClick={() => setPage(currentPage + 1)}
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-fg transition hover:bg-surface-muted disabled:opacity-35 disabled:cursor-not-allowed">
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
        <span role="status">{boards.length ? `${currentPage * pageSize + 1}–${Math.min((currentPage + 1) * pageSize, boards.length)} de ${boards.length} bancas` : '0 bancas'}</span>
        {canAdd && <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { onChange(query.trim()); setQuery(''); setPage(0); }}>Usar “{query.trim()}”</button>}
      </div>
    </div>
  );
}
