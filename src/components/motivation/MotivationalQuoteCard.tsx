import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Quote, RefreshCw } from 'lucide-react';
import { Card, Skeleton } from '../ui/Display';
import { FloatingActionBadge, useFloatingBadge } from '../ui/Button';
import { copyToClipboard } from '../../lib/motion';
import { cn } from '../../lib/utils';

interface MotivationalQuote {
  text: string;
  author: string;
}

const FALLBACK_QUOTES: readonly MotivationalQuote[] = [
  { text: 'A constância de hoje constrói a aprovação de amanhã.', author: 'Provérbio de estudo' },
  { text: 'Não é sobre saber tudo em um dia, mas aprender um pouco todos os dias.', author: 'Sabedoria popular' },
  { text: 'Disciplina é fazer o que precisa ser feito mesmo quando a vontade falha.', author: 'Sêneca' },
  { text: 'Pequenos avanços diários somam grandes resultados no dia da prova.', author: 'Provérbio de estudo' },
  { text: 'A persistência transforma esforço contínuo em confiança.', author: 'Marco Aurélio' },
];

function normalizeAuthor(raw: unknown): string {
  if (typeof raw !== 'string') return 'Autoria desconhecida';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'desconhecido') return 'Autoria desconhecida';
  return trimmed;
}

async function fetchRandomPortugueseQuote(signal: AbortSignal): Promise<MotivationalQuote> {
  try {
    const res = await fetch('https://rodrigoborges.dev/api/frases/random', {
      signal,
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { text?: unknown; author?: unknown };
      if (typeof data.text === 'string' && data.text.trim()) {
        return { text: data.text.trim(), author: normalizeAuthor(data.author) };
      }
    }
  } catch (err) {
    if (signal.aborted) throw err;
  }

  try {
    const res = await fetch('https://www.fraseestoica.com.br/api', {
      signal,
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { quote?: unknown; author?: unknown };
      if (typeof data.quote === 'string' && data.quote.trim()) {
        return { text: data.quote.trim(), author: normalizeAuthor(data.author) };
      }
    }
  } catch (err) {
    if (signal.aborted) throw err;
  }

  const index = Math.floor(Math.random() * FALLBACK_QUOTES.length);
  return FALLBACK_QUOTES[index];
}

export function MotivationalQuoteCard() {
  const [quote, setQuote] = useState<MotivationalQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const controllerRef = useRef<AbortController | null>(null);
  const copyFeedback = useFloatingBadge();

  const loadQuote = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 4500);

    setLoading(true);
    try {
      const next = await fetchRandomPortugueseQuote(controller.signal);
      if (!controller.signal.aborted) {
        setQuote(next);
      }
    } catch {
      if (!controller.signal.aborted) {
        const fallback = FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)];
        setQuote((prev) => prev ?? fallback);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadQuote();
    return () => {
      controllerRef.current?.abort();
    };
  }, [loadQuote]);

  return (
    <Card
      className="@min-[48rem]:row-span-2 flex flex-col"
      bodyClassName="flex flex-1 flex-col justify-between gap-4"
    >
      <figure className="flex flex-1 flex-col justify-center gap-3">
        <div className="flex items-start gap-3">
          <Quote className="mt-1 size-4 shrink-0 text-primary/80" aria-hidden="true" />
          {quote ? (
            <blockquote key={quote.text} className="text-base leading-relaxed font-medium text-fg animate-fade-in">
              “{quote.text}”
            </blockquote>
          ) : (
            <div className="flex-1 space-y-2 py-1" role="status" aria-label="Buscando frase motivacional…">
              <span className="sr-only">Buscando frase motivacional…</span>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          )}
        </div>
        {quote ? (
          <figcaption className="pl-7 text-xs font-medium text-fg-muted animate-follow-through">
            {quote.author}
          </figcaption>
        ) : (
          <div className="pl-7"><Skeleton className="h-3 w-28" /></div>
        )}
      </figure>
      <div className="flex items-center justify-end gap-3">
        {quote && (
          <div className="relative inline-flex">
            <FloatingActionBadge badge={copyFeedback.badge} />
            <button
              type="button"
              onClick={async () => {
                if (await copyToClipboard(`"${quote.text}" — ${quote.author}`)) {
                  copyFeedback.trigger('Copiado!');
                }
              }}
              className="inline-flex min-h-9 max-lg:min-h-11 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              <Copy className="size-3.5" aria-hidden="true" />
              Copiar
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => void loadQuote()}
          disabled={loading}
          className="-mr-2 inline-flex min-h-9 max-lg:min-h-11 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary-soft/40 hover:underline disabled:opacity-60"
        >
          <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} aria-hidden="true" />
          Nova frase
        </button>
      </div>
    </Card>
  );
}
