import { useCallback, useEffect, useRef, useState } from 'react';
import { Quote, RefreshCw } from 'lucide-react';
import { Card } from '../ui/Display';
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
      className="@min-[48rem]:row-span-2 @min-[48rem]:grid @min-[48rem]:grid-rows-subgrid"
      title="Frase do dia"
      description="Uma nova dose de motivação a cada vez que você entra na plataforma."
      actions={
        <button
          type="button"
          onClick={() => void loadQuote()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline disabled:opacity-60 max-lg:min-h-11 max-lg:px-2"
        >
          <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} aria-hidden="true" />
          Nova frase
        </button>
      }
    >
      <figure className="flex h-full flex-col justify-between gap-3 rounded-xl bg-surface-muted/60 p-4">
        <div className="flex items-start gap-3">
          <Quote className="mt-0.5 size-4 shrink-0 text-primary/80" aria-hidden="true" />
          {quote ? (
            <blockquote className="text-sm leading-relaxed font-medium text-fg">
              “{quote.text}”
            </blockquote>
          ) : (
            <p className="text-sm text-fg-muted" role="status">
              Buscando frase motivacional…
            </p>
          )}
        </div>
        {quote && (
          <figcaption className="pl-7 text-xs font-medium text-fg-muted">
            {quote.author}
          </figcaption>
        )}
      </figure>
    </Card>
  );
}
