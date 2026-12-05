import { useState, useEffect, useMemo, useRef, type FormEvent } from 'react';
import { Check, Edit2, Layers, Lock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button, IconButton } from '../ui/Button';
import { Alert, Badge } from '../ui/Display';
import { Field, Input, Select, Checkbox } from '../ui/Form';
import { RichTextEditor } from '../ui/RichText';
import { useDisciplines, useTopics, useErrorNotes, useMockExams } from '../../hooks/useData';
import { useFlashcardAiGeneration } from '../../hooks/useFlashcardAiGeneration';
import {
  deleteFlashcard,
  saveErrorNote,
  type ErrorNoteInput,
  type FlashcardInput,
} from '../../services/performance';
import {
  ERROR_TYPE_LABELS,
  ERROR_STATUS_LABELS,
  type ErrorFlashcard,
  type ErrorNote,
  type ErrorType,
  type ErrorStatus,
} from '../../db/types';
import { formatDate, isValidDateKey, todayKey } from '../../lib/dates';
import { cn, createId, errorMessage, nowIso } from '../../lib/utils';
import { DateInput } from '../ui/DateInput';
import { FlashcardModal } from './FlashcardModal';

interface ErrorNoteModalProps {
  open: boolean;
  onClose: () => void;
  noteToEdit?: ErrorNote | null;
  defaultDate?: string;
  defaultDisciplineId?: string;
  defaultTopicId?: string | null;
  questionLogId?: string | null;
  /** Simulado ao qual o novo caderno será vinculado automaticamente. */
  mockExam?: { id: string; title: string } | null;
  onSaved?: (saved: ErrorNote) => void;
}

const STEPS = [
  { id: 'details', label: 'Classificação' },
  { id: 'explanation', label: 'Explicação' },
  { id: 'dates', label: 'Datas' },
  { id: 'flashcards', label: 'Flashcards' },
] as const;

export function ErrorNoteModal({
  open,
  onClose,
  noteToEdit,
  defaultDate,
  defaultDisciplineId,
  defaultTopicId,
  questionLogId,
  mockExam,
  onSaved,
}: ErrorNoteModalProps) {
  const disciplines = useDisciplines();
  const topics = useTopics();
  const errorNotes = useErrorNotes();
  const mockExams = useMockExams();

  const effectiveNote = useMemo(() => {
    if (noteToEdit) {
      return errorNotes.find((n) => n.id === noteToEdit.id) ?? noteToEdit;
    }
    if (questionLogId) {
      return errorNotes.find((n) => n.questionLogId === questionLogId) ?? null;
    }
    return null;
  }, [noteToEdit, questionLogId, errorNotes]);

  // Simulados disponíveis para vinculação (prioriza finalizados/submetidos)
  const availableExams = useMemo(() => {
    const list = [...mockExams];
    if (mockExam && !list.some((e) => e.id === mockExam.id)) {
      list.push({
        id: mockExam.id,
        title: mockExam.title,
        questionCount: 0,
        optionCount: 4,
        answerKey: {},
        ranges: [],
        responses: {},
        examFileName: null,
        keyFileName: null,
        submittedAt: null,
        createdAt: '',
        updatedAt: '',
      });
    }
    return list.sort((a, b) => {
      if (Boolean(a.submittedAt) !== Boolean(b.submittedAt)) {
        return a.submittedAt ? -1 : 1;
      }
      const dateA = a.date ?? a.createdAt;
      const dateB = b.date ?? b.createdAt;
      return dateB.localeCompare(dateA);
    });
  }, [mockExams, mockExam]);

  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [disciplineId, setDisciplineId] = useState(defaultDisciplineId || '');
  const [topicId, setTopicId] = useState(defaultTopicId || '');
  const [selectedMockExamId, setSelectedMockExamId] = useState('');
  const [questionReference, setQuestionReference] = useState('');
  const [errorType, setErrorType] = useState<ErrorType>('falta-conteudo');
  const [explanation, setExplanation] = useState('');
  const [errorDate, setErrorDate] = useState(defaultDate || todayKey());
  const [status, setStatus] = useState<ErrorStatus>('revisar');
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [scheduleReviews, setScheduleReviews] = useState(true);
  const [draftFlashcards, setDraftFlashcards] = useState<ErrorFlashcard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [flashcardModalOpen, setFlashcardModalOpen] = useState(false);
  const [cardToEdit, setCardToEdit] = useState<ErrorFlashcard | null>(null);

  const {
    generating,
    error: generationError,
    setError: setGenerationError,
    generatedCount,
    generate: generateFlashcards,
  } = useFlashcardAiGeneration(
    open,
    effectiveNote?.id,
    effectiveNote
      ? undefined
      : {
          existingCards: draftFlashcards,
          onCardsGenerated: (cards) => setDraftFlashcards((prev) => [...prev, ...cards]),
        },
  );

  const handleGenerateFlashcards = async () => {
    await generateFlashcards(explanation);
  };

  const formKey = questionLogId ? `log:${questionLogId}` : noteToEdit ? `note:${noteToEdit.id}` : 'new';
  const initializedForm = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      initializedForm.current = null;
      return;
    }

    // As consultas do banco continuam atualizando enquanto o usuário escreve.
    if (initializedForm.current === formKey) return;
    initializedForm.current = formKey;

    setStep(0);
    setMaxStep(effectiveNote ? STEPS.length - 1 : 0);

    if (effectiveNote) {
      setDisciplineId(effectiveNote.disciplineId);
      setTopicId(effectiveNote.topicId || '');
      setSelectedMockExamId(effectiveNote.mockExamId || '');

      // Extrai detalhe da questão se a referência começar com o título do simulado
      if (effectiveNote.mockExamTitle) {
        const prefix = `${effectiveNote.mockExamTitle} · `;
        if (effectiveNote.sourceReference.startsWith(prefix)) {
          setQuestionReference(effectiveNote.sourceReference.slice(prefix.length));
        } else if (effectiveNote.sourceReference === effectiveNote.mockExamTitle) {
          setQuestionReference('');
        } else {
          setQuestionReference(effectiveNote.sourceReference);
        }
      } else {
        setQuestionReference(effectiveNote.sourceReference);
      }

      setErrorType(effectiveNote.errorType);
      setExplanation(effectiveNote.explanation);
      setErrorDate(effectiveNote.errorDate);
      setStatus(effectiveNote.status);
      setNextReviewDate(effectiveNote.nextReviewDate || '');
      setScheduleReviews(false);
      setDraftFlashcards([]);
    } else {
      setDisciplineId(defaultDisciplineId || (disciplines[0]?.id ?? ''));
      setTopicId(defaultTopicId || '');
      setSelectedMockExamId(mockExam?.id || '');
      setQuestionReference('');
      setErrorType('falta-conteudo');
      setExplanation('');
      setErrorDate(defaultDate || todayKey());
      setStatus('revisar');
      setNextReviewDate('');
      setScheduleReviews(true);
      setDraftFlashcards([]);
    }
    setError(null);
  }, [open, formKey, effectiveNote, defaultDate, defaultDisciplineId, defaultTopicId, disciplines, mockExam?.id]);

  const filteredTopics = topics.filter(
    (t) => t.disciplineId === disciplineId && t.active && !t.parentTopicId,
  );

  const selectedExam = useMemo(
    () => availableExams.find((e) => e.id === selectedMockExamId) ?? null,
    [availableExams, selectedMockExamId],
  );

  const handleExamChange = (newExamId: string) => {
    setSelectedMockExamId(newExamId);
    const chosen = availableExams.find((e) => e.id === newExamId);
    if (chosen?.date && !effectiveNote) {
      setErrorDate(chosen.date);
    }
  };

  const validateStep = (targetStep: number): boolean => {
    setError(null);
    if (targetStep === 0) {
      if (!disciplineId) {
        setError('Selecione uma disciplina.');
        return false;
      }
      if (selectedExam && !questionReference.trim()) {
        setError('Informe o número da questão desta prova (ex: questão 54).');
        return false;
      }
    }
    if (targetStep === 2) {
      if (!isValidDateKey(errorDate)) {
        setError('Informe uma data de erro válida.');
        return false;
      }
      if (!scheduleReviews && nextReviewDate.trim() && !isValidDateKey(nextReviewDate.trim())) {
        setError('Informe uma data de revisão válida.');
        return false;
      }
    }
    return true;
  };

  const goToStep = (nextStep: number) => {
    if (nextStep === step || generating) return;
    if (nextStep > step) {
      for (let s = step; s < nextStep; s++) {
        if (!validateStep(s)) return;
      }
    } else {
      setError(null);
    }
    setStep(nextStep);
    setMaxStep((prev) => Math.max(prev, nextStep));
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    const next = Math.min(STEPS.length - 1, step + 1);
    setStep(next);
    setMaxStep((prev) => Math.max(prev, next));
  };

  const handleBack = () => {
    setError(null);
    setStep((prev) => Math.max(0, prev - 1));
  };

  const handleDraftSave = (input: FlashcardInput, existingCardId?: string): ErrorFlashcard => {
    if (existingCardId) {
      let updated: ErrorFlashcard | undefined;
      setDraftFlashcards((prev) =>
        prev.map((card) => {
          if (card.id !== existingCardId) return card;
          updated = { ...card, ...input };
          return updated;
        }),
      );
      return updated ?? { id: existingCardId, ...input, createdAt: nowIso() };
    }
    const created: ErrorFlashcard = { id: createId(), ...input, createdAt: nowIso() };
    setDraftFlashcards((prev) => [...prev, created]);
    return created;
  };

  const handleDeleteCard = async (cardId: string) => {
    if (effectiveNote) {
      await deleteFlashcard(effectiveNote.id, cardId);
    } else {
      setDraftFlashcards((prev) => prev.filter((c) => c.id !== cardId));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (generating) return;

    if (step < STEPS.length - 1) {
      handleNext();
      return;
    }

    setError(null);

    if (!disciplineId) {
      setError('Selecione uma disciplina.');
      setStep(0);
      return;
    }

    const rawRef = questionReference.trim();
    const normalizedRef = /^\d+$/.test(rawRef)
      ? `questão ${rawRef}`
      : /^q\.?\s*#?(\d+)$/i.test(rawRef)
      ? `questão ${rawRef.replace(/^q\.?\s*#?/i, '')}`
      : rawRef;

    let effectiveQuestionRef = normalizedRef;
    if (!effectiveQuestionRef && explanation.trim()) {
      const match = explanation.match(/(?:quest[aã]o|q\.?)\s*#?(\d+)/i);
      if (match?.[1]) {
        effectiveQuestionRef = `questão ${match[1]}`;
      }
    }

    if (selectedExam && !effectiveQuestionRef) {
      setError('Informe o número da questão desta prova (ex: questão 54).');
      setStep(0);
      return;
    }

    if (!isValidDateKey(errorDate)) {
      setError('Informe uma data de erro válida.');
      setStep(2);
      return;
    }

    const autoSchedule = !effectiveNote && scheduleReviews;
    const effectiveNextReview = autoSchedule ? null : nextReviewDate.trim() || null;

    if (effectiveNextReview && !isValidDateKey(effectiveNextReview)) {
      setError('Informe uma data de revisão válida.');
      setStep(2);
      return;
    }

    const finalSourceRef = selectedExam
      ? `${selectedExam.title} · ${effectiveQuestionRef}`
      : effectiveQuestionRef;

    const input: ErrorNoteInput = {
      disciplineId,
      topicId: topicId || null,
      questionLogId: effectiveNote?.questionLogId || questionLogId || null,
      sourceReference: finalSourceRef,
      errorType,
      explanation: explanation.trim(),
      errorDate,
      status,
      nextReviewDate: effectiveNextReview,
      mockExamId: selectedExam ? selectedExam.id : null,
      mockExamTitle: selectedExam ? selectedExam.title : null,
      ...(!effectiveNote && draftFlashcards.length > 0 ? { flashcards: draftFlashcards } : {}),
    };

    setLoading(true);
    try {
      const saved = await saveErrorNote(input, {
        id: effectiveNote?.id,
        scheduleReviews: autoSchedule,
      });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const activeFlashcards = effectiveNote ? effectiveNote.flashcards ?? [] : draftFlashcards;
  const isLastStep = step === STEPS.length - 1;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={effectiveNote ? 'Editar anotação de erro' : 'Adicionar ao caderno de erros'}
      description={
        selectedExam
          ? `Vinculado à prova "${selectedExam.title}" · Passo ${step + 1} de ${STEPS.length}`
          : `Passo ${step + 1} de ${STEPS.length} · ${STEPS[step].label}`
      }
      size="md"
      footer={
        <>
          {step > 0 && (
            <Button
              variant="ghost"
              onClick={handleBack}
              disabled={loading || generating}
              className="mr-auto"
            >
              Voltar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          {!isLastStep ? (
            <Button
              key="next-step"
              variant="primary"
              type="button"
              onClick={handleNext}
              disabled={loading || generating}
            >
              Próximo passo
            </Button>
          ) : (
            <Button
              key="submit-note"
              variant="primary"
              type="submit"
              form="error-note-form"
              loading={loading}
              disabled={generating}
            >
              Concluir
            </Button>
          )}
        </>
      }
    >
      <form id="error-note-form" onSubmit={handleSubmit} className="space-y-5">
        <nav aria-label="Etapas do cadastro" className="grid grid-cols-4 gap-1.5 rounded-xl bg-surface-muted/40 p-1.5">
          {STEPS.map((s, idx) => {
            const active = idx === step;
            const completed = idx < step;
            const reachable = effectiveNote ? true : idx <= maxStep + 1 && idx <= step + 1;

            return (
              <button
                key={s.id}
                type="button"
                aria-current={active ? 'step' : undefined}
                disabled={!reachable || loading || generating}
                onClick={() => goToStep(idx)}
                className={cn(
                  'flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors',
                  active
                    ? 'bg-surface text-fg shadow-xs'
                    : completed
                      ? 'text-primary hover:bg-surface/60'
                      : 'text-fg-muted hover:bg-surface/40',
                  (!reachable || loading || generating) && 'cursor-not-allowed opacity-50 hover:bg-transparent',
                )}
              >
                <span
                  className={cn(
                    'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                    active
                      ? 'bg-brand text-primary-fg'
                      : completed
                        ? 'bg-primary-soft text-primary'
                        : 'bg-surface-muted text-fg-muted',
                  )}
                >
                  {completed ? <Check className="size-3" /> : idx + 1}
                </span>
                <span className="truncate max-sm:hidden">{s.label}</span>
              </button>
            );
          })}
        </nav>

        {error && (
          <Alert tone="danger" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Disciplina" required>
                <Select
                  value={disciplineId}
                  onChange={(e) => {
                    setDisciplineId(e.target.value);
                    setTopicId('');
                  }}
                  required
                >
                  <option value="" disabled>Selecione uma disciplina</option>
                  {disciplines.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Tópico" hint="Opcional">
                <Select
                  searchPlaceholder="Pesquisar tópico…"
                  value={topicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  disabled={!disciplineId || filteredTopics.length === 0}
                >
                  <option value="">Geral / Sem tópico</option>
                  {filteredTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Motivo do erro">
                <Select value={errorType} onChange={(e) => setErrorType(e.target.value as ErrorType)}>
                  {(Object.keys(ERROR_TYPE_LABELS) as ErrorType[]).map((type) => (
                    <option key={type} value={type}>
                      {ERROR_TYPE_LABELS[type]}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Status">
                <Select value={status} onChange={(e) => setStatus(e.target.value as ErrorStatus)}>
                  {(Object.keys(ERROR_STATUS_LABELS) as ErrorStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ERROR_STATUS_LABELS[st]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Simulado de referência (Prova)"
                hint={availableExams.length > 0 ? 'Escolha de qual prova é esta questão' : 'Nenhum simulado cadastrado'}
              >
                <Select
                  value={selectedMockExamId}
                  onChange={(e) => handleExamChange(e.target.value)}
                >
                  <option value="">Nenhum (questão avulsa / outro concurso)</option>
                  {availableExams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title}{exam.date ? ` · ${formatDate(exam.date)}` : ''}{!exam.submittedAt ? ' (em andamento)' : ''}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Identificação da questão"
                required={Boolean(selectedExam)}
                hint={selectedExam ? 'Ex: questão 54 (ou apenas 54)' : 'Ex: Q12345 QConcursos, CESPE 2024'}
              >
                <Input
                  type="text"
                  placeholder={selectedExam ? 'Ex: questão 54' : 'Ex: CESPE 2024 BNB Q45'}
                  value={questionReference}
                  onChange={(e) => setQuestionReference(e.target.value)}
                  required={Boolean(selectedExam)}
                />
              </Field>
            </div>
          </div>
        )}

        {step === 1 && (
          <Field
            label="Explicação correta / Resumo do aprendizado"
            hint="Opcional: qual era a pegadinha ou conceito fundamental que causou o erro?"
          >
            <RichTextEditor
              rows={8}
              placeholder="Explique com suas palavras o porquê da alternativa correta e o que você aprendeu com o erro..."
              value={explanation}
              onChange={setExplanation}
            />
          </Field>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Field label="Data do erro" required>
              <DateInput
                value={errorDate}
                onChange={(e) => setErrorDate(e.target.value)}
                required
              />
            </Field>

            {!effectiveNote && (
              <div className="rounded-xl bg-surface-muted/35 px-3.5 py-2">
                <Checkbox
                  checked={scheduleReviews}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setScheduleReviews(checked);
                    if (checked) setNextReviewDate('');
                  }}
                  label="Agendar revisões espaçadas automaticamente"
                  description="Calcula as próximas datas (1, 7 e 30 dias após a data do erro, ou conforme configurado)."
                />
              </div>
            )}

            <div
              aria-disabled={scheduleReviews}
              className={cn(
                'rounded-xl p-3.5 transition-opacity',
                scheduleReviews
                  ? 'bg-surface-muted/20 cursor-not-allowed select-none opacity-45'
                  : 'bg-surface-muted/35',
              )}
            >
              <div inert={scheduleReviews} className={cn(scheduleReviews && 'pointer-events-none')}>
                {scheduleReviews && (
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs text-fg-muted">
                    <span>Área bloqueada porque a revisão automática está ativada.</span>
                    <Badge tone="neutral" icon={<Lock className="size-3" />}>
                      Automática
                    </Badge>
                  </div>
                )}
                <Field
                  label="Próxima data de revisão"
                  hint={
                    scheduleReviews
                      ? 'Desmarque o agendamento automático para definir manualmente.'
                      : 'Opcional'
                  }
                >
                  <DateInput
                    value={nextReviewDate}
                    onChange={(e) => setNextReviewDate(e.target.value)}
                    disabled={scheduleReviews}
                    tabIndex={scheduleReviews ? -1 : undefined}
                  />
                </Field>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                <Layers className="size-4 text-primary" />
                <span>Flashcards relacionados ({activeFlashcards.length})</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="subtle"
                  size="sm"
                  icon={<Sparkles className="size-3.5" />}
                  loading={generating}
                  disabled={loading || !explanation.trim()}
                  aria-describedby="flashcard-ai-hint"
                  onClick={() => void handleGenerateFlashcards()}
                >
                  {generating ? 'Gerando flashcards…' : 'Gerar flashcards com IA'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="size-3.5" />}
                  onClick={() => {
                    setCardToEdit(null);
                    setFlashcardModalOpen(true);
                  }}
                >
                  Novo flashcard
                </Button>
              </div>
            </div>

            <p id="flashcard-ai-hint" className="text-xs text-fg-subtle">
              {explanation.trim()
                ? 'Crie manualmente ou gere cartões automaticamente a partir da explicação.'
                : 'Preencha a explicação no passo anterior para habilitar a geração com IA.'}
            </p>

            {generationError && (
              <Alert tone="danger" onClose={() => setGenerationError(null)}>
                {generationError}
              </Alert>
            )}

            {generatedCount !== null && (
              <p role="status" className="text-xs font-medium text-fg">
                {generatedCount === 0
                  ? 'A IA não encontrou novos pontos para transformar em flashcards.'
                  : generatedCount === 1
                    ? '1 flashcard adicionado.'
                    : `${generatedCount} flashcards adicionados.`}
              </p>
            )}

            {activeFlashcards.length > 0 ? (
              <ul className="space-y-2">
                {activeFlashcards.map((card, idx) => (
                  <li
                    key={card.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/35 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-fg">Flashcard {idx + 1}</span>
                        <Badge tone={card.answer === 'certo' ? 'success' : 'danger'}>
                          {card.answer === 'certo' ? 'Certo' : 'Errado'}
                        </Badge>
                        {card.generatedByAi && <Badge tone="info">Gerado por IA</Badge>}
                      </div>
                      <p className="wrap-anywhere leading-relaxed text-fg-muted">{card.statement}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        icon={<Edit2 className="size-3.5" />}
                        onClick={() => {
                          setCardToEdit(card);
                          setFlashcardModalOpen(true);
                        }}
                      >
                        Editar
                      </Button>
                      <IconButton
                        type="button"
                        label={`Excluir flashcard ${idx + 1}`}
                        variant="secondary"
                        size="sm"
                        icon={<Trash2 className="size-3.5" />}
                        className="text-fg-muted hover:text-danger"
                        onClick={() => void handleDeleteCard(card.id)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl bg-surface-muted/25 px-4 py-6 text-center text-xs text-fg-muted">
                Nenhum flashcard criado ainda. Você pode adicionar agora ou clicar em Concluir para salvar.
              </div>
            )}
          </div>
        )}
      </form>

      <FlashcardModal
        open={flashcardModalOpen}
        onClose={() => {
          setFlashcardModalOpen(false);
          setCardToEdit(null);
        }}
        note={effectiveNote}
        cardToEdit={cardToEdit}
        onDraftSave={
          effectiveNote
            ? undefined
            : (input, existingId) => handleDraftSave(input, existingId)
        }
      />
    </Dialog>
  );
}
