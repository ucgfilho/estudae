import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Send, Undo2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Alert, Card, DisciplineDot, ProgressBar } from '../ui/Display';
import { ConfirmModal } from '../ui/ConfirmModal';
import { cn, errorMessage } from '../../lib/utils';
import { disciplineOfQuestion, isTrueFalseExam, keyedQuestions, optionLabel, optionLetters } from '../../domain/mockExam';
import { recordToKey, reopenMockExam, setMockExamAnswer, submitMockExam } from '../../services/mockExams';
import type { Discipline, MockExam } from '../../db/types';

/**
 * Uma questão: grupo de rádios nativos (setas do teclado funcionam) com bolhas
 * grandes. Clicar na alternativa já marcada a limpa.
 */
function QuestionRow({
  exam,
  number,
  letters,
  readOnly,
  onMark,
}: {
  exam: MockExam;
  number: number;
  letters: string[];
  readOnly: boolean;
  onMark: (question: number, letter: string) => void;
}) {
  const current = exam.responses[String(number)];
  const trueFalse = isTrueFalseExam(exam.optionCount);
  return (
    <div
      data-testid={`question-row-${number}`}
      data-answered={current ? 'true' : 'false'}
      className={cn(
        'flex items-center gap-2 sm:gap-3 rounded-lg px-2 sm:px-3 py-2 transition-[background-color,box-shadow] duration-150',
        current ? 'bg-primary-soft ring-1 ring-inset ring-primary/35' : 'bg-surface-muted',
      )}
    >
      <span
        className={cn(
          'min-w-5 sm:w-8 shrink-0 text-right text-sm font-semibold tabular-nums transition-colors duration-150',
          current ? 'text-primary' : 'text-fg',
        )}
      >
        {number}
      </span>
      <div role="radiogroup" aria-label={`Questão ${number}`} className={cn('min-w-0 flex-1 gap-1 sm:gap-2', trueFalse ? 'flex flex-wrap' : 'grid max-w-72 auto-cols-fr grid-flow-col')}>
        {letters.map((letter) => {
          const isSelected = current === letter;
          const labelText = optionLabel(letter, exam.optionCount);
          const ariaLabel = trueFalse
            ? `Questão ${number} alternativa ${letter} (${labelText})`
            : `Questão ${number} alternativa ${letter}`;
          return (
            <label
              key={letter}
              className={cn('relative', readOnly ? 'cursor-default' : 'cursor-pointer')}
              title={trueFalse ? labelText : undefined}
            >
              <input
                type="radio"
                name={`q-${number}`}
                value={letter}
                checked={isSelected}
                disabled={readOnly}
                aria-label={ariaLabel}
                onChange={() => undefined}
                onClick={() => {
                  if (!readOnly) onMark(number, letter);
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden
                data-selected={isSelected ? 'true' : 'false'}
                className={cn(
                  trueFalse
                    ? 'flex h-10 max-lg:h-11 items-center justify-center gap-1 rounded-full px-3 max-lg:px-4 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150'
                    : 'flex h-10 max-lg:h-11 w-full max-w-10 max-lg:max-w-11 items-center justify-center rounded-full text-sm font-semibold transition-[background-color,color,box-shadow] duration-150',
                  isSelected
                    ? cn(
                        'answer-option-selected bg-brand text-primary-fg ring-2 ring-inset ring-brand shadow-sm',
                        !readOnly && 'hover:bg-primary-hover',
                      )
                    : cn(
                        'bg-surface text-fg-muted ring-1 ring-inset ring-border/70',
                        !readOnly && 'hover:bg-surface-muted hover:text-fg',
                      ),
                )}
              >
                <span>{letter}</span>
                {trueFalse && <span className="text-xs font-medium opacity-90">{labelText}</span>}
              </span>
            </label>
          );
        })}
      </div>
      <span
        aria-hidden="true"
        data-testid={`question-marked-${number}`}
        className={cn(
          'ml-auto inline-flex size-5 shrink-0 items-center justify-center rounded-full transition-opacity duration-150',
          current ? 'bg-brand/15 text-primary opacity-100' : 'opacity-0',
        )}
      >
        <Check className="size-3.5 stroke-[2.5]" />
      </span>
    </div>
  );
}

interface AnswerSheetProps {
  exam: MockExam;
  disciplines: Discipline[];
  onBack?: () => void;
  onSubmitted?: () => void;
  onAdvance?: () => void;
}

export function AnswerSheet({ exam, disciplines, onBack, onSubmitted, onAdvance }: AnswerSheetProps) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const isSubmitted = Boolean(exam.submittedAt);
  const letters = optionLetters(exam.optionCount);
  const answerable = useMemo(() => keyedQuestions(recordToKey(exam.answerKey), exam.questionCount), [exam]);
  const marked = answerable.filter((n) => exam.responses[String(n)]).length;
  const blanks = answerable.length - marked;
  const disciplineById = useMemo(() => new Map(disciplines.map((d) => [d.id, d])), [disciplines]);

  // Agrupa questões consecutivas da mesma disciplina sob um subtítulo.
  const groups = useMemo(() => {
    const result: { key: string; discipline: Discipline | null; questions: number[] }[] = [];
    for (let n = 1; n <= exam.questionCount; n++) {
      const id = disciplineOfQuestion(n, exam.ranges);
      const last = result[result.length - 1];
      if (last && (last.discipline?.id ?? null) === id) last.questions.push(n);
      else result.push({ key: `${n}`, discipline: id ? (disciplineById.get(id) ?? null) : null, questions: [n] });
    }
    return result;
  }, [exam.questionCount, exam.ranges, disciplineById]);

  const mark = async (question: number, letter: string) => {
    if (isSubmitted) return;
    setError(null);
    try {
      const current = exam.responses[String(question)];
      await setMockExamAnswer(exam.id, question, current === letter ? null : letter);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const submit = async () => {
    setSending(true);
    setError(null);
    try {
      await submitMockExam(exam.id);
      onSubmitted?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
      setConfirming(false);
    }
  };

  const handleReopen = async () => {
    setReopening(true);
    setError(null);
    try {
      await reopenMockExam(exam.id);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setReopening(false);
    }
  };

  const requestSubmit = () => (blanks > 0 ? setConfirming(true) : void submit());

  return (
    <Card
      title="Marque suas respostas"
      description={
        isTrueFalseExam(exam.optionCount)
          ? 'Toque em Certo (C) ou Errado (E) em cada questão. Toque de novo para desmarcar. Suas marcações são salvas automaticamente.'
          : 'Toque na letra que você escolheu em cada questão. Toque de novo para desmarcar. Suas marcações são salvas automaticamente.'
      }
      actions={
        isSubmitted ? (
          <Button size="sm" icon={<Undo2 className="size-4" />} loading={reopening} onClick={() => void handleReopen()}>
            Reabrir folha
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        {isSubmitted && (
          <Alert tone="info">
            Este simulado já foi enviado. Para editar as marcações, clique em <strong>Reabrir folha</strong>, ou clique em <strong>Avançar</strong> para ver o resultado.
          </Alert>
        )}

        <div className="sticky top-0 z-10 -mx-1 flex flex-col gap-1 rounded-lg bg-surface/95 px-1 py-2 backdrop-blur-sm">
          <p className="text-sm font-medium text-fg" aria-live="polite">
            {marked} de {answerable.length} marcadas
          </p>
          <ProgressBar value={marked} max={Math.max(answerable.length, 1)} label="Progresso das marcações" />
        </div>

        {groups.map((group) => (
          <section key={group.key} aria-label={group.discipline ? group.discipline.name : undefined} className="flex flex-col gap-2">
            {group.discipline && (
              <h3 className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm font-semibold text-fg">
                <DisciplineDot color={group.discipline.color} />
                <span>{group.discipline.name}</span>
                <span className="text-xs font-normal text-fg-subtle">
                  questões {group.questions[0]}–{group.questions[group.questions.length - 1]}
                </span>
              </h3>
            )}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-2">
              {group.questions.map((n) => (
                <QuestionRow key={n} exam={exam} number={n} letters={letters} readOnly={isSubmitted} onMark={(q, l) => void mark(q, l)} />
              ))}
            </div>
          </section>
        ))}

        {error && <Alert tone="danger" onClose={() => setError(null)}>{error}</Alert>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            {onBack && (
              <Button variant="secondary" icon={<ArrowLeft className="size-4" />} onClick={onBack}>
                Voltar
              </Button>
            )}
            {!isSubmitted && blanks > 0 && (
              <span className="text-xs text-fg-muted">{blanks} questão(ões) ficarão em branco.</span>
            )}
          </div>
          {isSubmitted ? (
            onAdvance && (
              <Button variant="primary" className="max-sm:w-full" icon={<ArrowRight className="size-4" />} onClick={onAdvance}>
                Avançar
              </Button>
            )
          ) : (
            <Button variant="primary" className="max-sm:w-full" icon={<Send className="size-4" />} loading={sending} onClick={requestSubmit}>
              Enviar respostas
            </Button>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirming}
        title="Enviar com questões em branco?"
        message={`Você deixou ${blanks} questão(ões) sem resposta. Elas serão contadas como em branco no resultado.`}
        confirmLabel="Enviar mesmo assim"
        cancelLabel="Voltar e marcar"
        variant="primary"
        loading={sending}
        onConfirm={submit}
        onClose={() => setConfirming(false)}
      />
    </Card>
  );
}
