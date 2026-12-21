import { useState } from 'react';
import { Quote, RefreshCw } from 'lucide-react';
import { Card } from '../ui/Display';

interface StudyProverb {
  text: string;
  source: string;
}

const STUDY_PROVERBS: readonly StudyProverb[] = [
  { text: 'A constância de hoje constrói a aprovação de amanhã.', source: 'Provérbio de estudo' },
  { text: 'Não é sobre saber tudo em um dia, mas aprender um pouco todos os dias.', source: 'Sabedoria popular' },
  { text: 'Pequenos avanços diários somam grandes resultados no dia da prova.', source: 'Provérbio de estudo' },
  { text: 'Estudar um pouco todos os dias vence o esforço irregular de última hora.', source: 'Prática de estudo' },
  { text: 'Cada tópico revisado hoje é uma dúvida a menos na prova.', source: 'Provérbio de estudo' },
];

export function MotivationalQuoteCard() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * STUDY_PROVERBS.length));
  const quote = STUDY_PROVERBS[index];

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % STUDY_PROVERBS.length);
  };

  return (
    <Card
      className="@min-[48rem]:row-span-2 flex flex-col"
      bodyClassName="flex flex-1 flex-col justify-between gap-4"
    >
      <figure className="flex flex-1 flex-col justify-center gap-3">
        <div className="flex items-start gap-3">
          <Quote className="mt-1 size-4 shrink-0 text-primary/80" aria-hidden="true" />
          <blockquote className="text-base leading-relaxed font-medium text-fg">
            “{quote.text}”
          </blockquote>
        </div>
        <figcaption className="pl-7 text-xs font-medium text-fg-muted">
          {quote.source}
        </figcaption>
      </figure>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleNext}
          className="inline-flex min-h-9 max-lg:min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary hover:underline"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Nova frase
        </button>
      </div>
    </Card>
  );
}
