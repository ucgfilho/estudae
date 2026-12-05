import { useEffect, useId, useState, type FormEvent } from 'react';
import { CheckCircle2, PenLine, Sparkles, XCircle } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Alert, Badge } from '../ui/Display';
import { Field, Radio, Textarea } from '../ui/Form';
import { addFlashcard, updateFlashcard, type FlashcardInput } from '../../services/performance';
import { useFlashcardAiGeneration } from '../../hooks/useFlashcardAiGeneration';
import type { ErrorFlashcard, ErrorNote } from '../../db/types';
import { errorMessage } from '../../lib/utils';

interface FlashcardModalProps {
  open: boolean;
  onClose: () => void;
  note: ErrorNote | null;
  cardToEdit?: ErrorFlashcard | null;
  showMethodPicker?: boolean;
  onSaved?: (card: ErrorFlashcard) => void;
  onDraftSave?: (input: FlashcardInput, existingCardId?: string) => ErrorFlashcard | void;
  onAiGenerated?: (count: number) => void;
}

export function FlashcardModal({
  open,
  onClose,
  note,
  cardToEdit,
  showMethodPicker = false,
  onSaved,
  onDraftSave,
  onAiGenerated,
}: FlashcardModalProps) {
  const canPickMethod = showMethodPicker && !cardToEdit;
  const [step, setStep] = useState<'choose' | 'manual'>(canPickMethod ? 'choose' : 'manual');
  const [statement, setStatement] = useState('');
  const [answer, setAnswer] = useState<'certo' | 'errado' | null>(null);
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const manualTitleId = useId();
  const manualDescId = useId();
  const aiTitleId = useId();
  const aiDescId = useId();

  const ai = useFlashcardAiGeneration(open, note?.id);
  const hasExplanation = Boolean(note?.explanation.trim());

  useEffect(() => {
    if (!open) return;
    setStep(canPickMethod ? 'choose' : 'manual');
    setStatement(cardToEdit?.statement ?? '');
    setAnswer(cardToEdit?.answer ?? null);
    setExplanation(cardToEdit?.explanation ?? '');
    setError(null);
  }, [open, note?.id, cardToEdit, canPickMethod]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if ((!note && !onDraftSave) || !answer) return;
    setError(null);
    setLoading(true);
    try {
      if (!note && onDraftSave) {
        const trimmedStatement = statement.trim();
        const trimmedExplanation = explanation.trim();
        if (!trimmedStatement) throw new Error('Escreva o enunciado do flashcard.');
        if (!trimmedExplanation) throw new Error('Escreva a explicação do flashcard.');
        const saved = onDraftSave({ statement: trimmedStatement, answer, explanation: trimmedExplanation }, cardToEdit?.id);
        if (saved) onSaved?.(saved);
        onClose();
        return;
      }
      if (!note) return;
      const saved = cardToEdit
        ? await updateFlashcard(note.id, cardToEdit.id, { statement, answer, explanation })
        : await addFlashcard(note.id, { statement, answer, explanation });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateAi = async () => {
    if (!note) return;
    const count = await ai.generate(note.explanation);
    if (count && count > 0) {
      onAiGenerated?.(count);
      onClose();
    }
  };

  const isChoosing = canPickMethod && step === 'choose';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={cardToEdit ? 'Editar flashcard' : 'Criar flashcard'}
      description={
        isChoosing
          ? note?.sourceReference
            ? `Escolha como criar flashcard para "${note.sourceReference}".`
            : 'Escolha como deseja criar o flashcard para esta anotação.'
          : note?.sourceReference
            ? `Vinculado a "${note.sourceReference}". Aparecerá nas revisões na data agendada para este erro.`
            : 'Aparecerá nas revisões na data agendada para este erro.'
      }
      size="md"
      footer={
        isChoosing ? (
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
        ) : (
          <>
            {canPickMethod && (
              <Button variant="ghost" onClick={() => setStep('choose')} disabled={loading} className="mr-auto">
                Voltar
              </Button>
            )}
            <Button variant="secondary" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" form="flashcard-form" loading={loading} disabled={!answer}>
              Salvar flashcard
            </Button>
          </>
        )
      }
    >
      {isChoosing ? (
        <div className="space-y-4">
          {ai.error && (
            <Alert tone="danger" onClose={() => ai.setError(null)}>
              {ai.error}
            </Alert>
          )}
          {ai.generatedCount === 0 && (
            <Alert tone="info">
              A IA não encontrou novos pontos para transformar em flashcards.
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              aria-labelledby={manualTitleId}
              aria-describedby={manualDescId}
              onClick={() => {
                ai.setError(null);
                setStep('manual');
              }}
              disabled={ai.generating}
              className="flex cursor-pointer flex-col items-start gap-3 rounded-xl bg-surface-muted/40 p-4 text-left transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-55"
            >
              <span
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
                aria-hidden="true"
              >
                <PenLine className="size-5" />
              </span>
              <div className="space-y-1">
                <p id={manualTitleId} className="text-sm font-semibold text-fg">Criar flashcard manualmente</p>
                <p id={manualDescId} className="text-xs leading-relaxed text-fg-muted">
                  Escreva o enunciado, o gabarito e a explicação do seu jeito.
                </p>
              </div>
            </button>

            <button
              type="button"
              aria-labelledby={aiTitleId}
              aria-describedby={aiDescId}
              onClick={() => void handleGenerateAi()}
              disabled={!hasExplanation || ai.generating}
              aria-busy={ai.generating || undefined}
              className="flex cursor-pointer flex-col items-start gap-3 rounded-xl bg-surface-muted/40 p-4 text-left transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-55"
            >
              <span
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
                aria-hidden="true"
              >
                {ai.generating ? (
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <Sparkles className="size-5" />
                )}
              </span>
              <div className="space-y-1">
                <p id={aiTitleId} className="text-sm font-semibold text-fg">
                  {ai.generating ? 'Gerando flashcards com IA…' : 'Criar flashcard com IA'}
                </p>
                <p id={aiDescId} className="text-xs leading-relaxed text-fg-muted">
                  {hasExplanation
                    ? 'Gera flashcards automaticamente a partir da explicação desta anotação.'
                    : 'Preencha a explicação desta anotação para gerar flashcards com IA.'}
                </p>
              </div>
            </button>
          </div>
        </div>
      ) : (
        <form id="flashcard-form" onSubmit={handleSubmit} className="space-y-4">
          {cardToEdit?.generatedByAi && <Badge tone="info">Gerado por IA</Badge>}
          {error && (
            <Alert tone="danger" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <Field label="Enunciado" required>
            <Textarea
              rows={4}
              placeholder="Escreva a assertiva ou enunciado exatamente como deseja revisar..."
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              required
            />
          </Field>

          <fieldset className="min-w-0">
            <legend className="text-sm font-medium text-fg">Gabarito <span className="text-danger" aria-hidden="true">*</span></legend>
            <div className="mt-1.5 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-surface-muted/30 p-3">
                <Radio
                  name="flashcard-answer"
                  value="certo"
                  checked={answer === 'certo'}
                  onChange={() => setAnswer('certo')}
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-success" />
                      Certo
                    </span>
                  }
                />
              </div>
              <div className="rounded-lg bg-surface-muted/30 p-3">
                <Radio
                  name="flashcard-answer"
                  value="errado"
                  checked={answer === 'errado'}
                  onChange={() => setAnswer('errado')}
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <XCircle className="size-4 text-danger" />
                      Errado
                    </span>
                  }
                />
              </div>
            </div>
          </fieldset>

          <Field label="Explicação" required>
            <Textarea
              rows={4}
              placeholder="Adicione a justificativa ou definição correta do enunciado..."
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              required
            />
          </Field>
        </form>
      )}
    </Dialog>
  );
}
