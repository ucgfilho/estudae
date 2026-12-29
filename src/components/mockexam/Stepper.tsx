import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ExamStep = 1 | 2 | 3;

const STEPS = ['Enviar arquivos', 'Marcar respostas', 'Ver resultado'] as const;

interface StepperProps {
  current: ExamStep;
  completed?: readonly ExamStep[];
  canSelect?: (step: ExamStep) => boolean;
  onSelect?: (step: ExamStep) => void;
}

/** Indicador de progresso do fluxo do simulado. */
export function Stepper({ current, completed, canSelect, onSelect }: StepperProps) {
  return (
    <nav aria-label="Etapas do simulado">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((label, idx) => {
          const step = (idx + 1) as ExamStep;
          const active = step === current;
          const done = !active && (completed ? completed.includes(step) : step < current);
          const interactive = Boolean(onSelect && !active && canSelect?.(step));

          const content = (
            <>
              <span
                className={cn(
                  'flex size-6 sm:size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  done && 'bg-success text-status-fg',
                  active && 'bg-brand text-primary-fg',
                  !done && !active && 'bg-surface-muted text-fg-muted',
                )}
              >
                {done ? <Check className="size-3.5 sm:size-4" aria-hidden /> : step}
              </span>
              <span className={cn('wrap-anywhere text-xs sm:text-sm', active ? 'font-semibold text-fg' : 'text-fg-muted')}>
                {label}
                {done && <span className="sr-only"> (concluída)</span>}
              </span>
            </>
          );

          return (
            <li
              key={label}
              className="flex min-w-0 flex-col items-center gap-1 text-center sm:flex-row sm:gap-2 sm:text-left"
              aria-current={active ? 'step' : undefined}
            >
              {interactive ? (
                <button
                  type="button"
                  onClick={() => onSelect?.(step)}
                  className="flex min-w-0 flex-col items-center gap-1 rounded-lg px-1.5 py-1 text-center hover:bg-surface-muted sm:flex-row sm:gap-2 sm:text-left"
                >
                  {content}
                </button>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
