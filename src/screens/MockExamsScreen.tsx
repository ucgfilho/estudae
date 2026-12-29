import { useState } from 'react';
import { Plus, Trash2, FileText } from 'lucide-react';
import { Alert, PageHeader, Card, Badge, EmptyState } from '../components/ui/Display';
import { Button, IconButton } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { Field } from '../components/ui/Form';
import { DateInput } from '../components/ui/DateInput';
import { ExamSetup, type ExamSetupDraft } from '../components/mockexam/ExamSetup';
import { AnswerSheet } from '../components/mockexam/AnswerSheet';
import { ExamResult } from '../components/mockexam/ExamResult';
import { ExamErrorNotebooks } from '../components/mockexam/ExamErrorNotebooks';
import { Stepper, type ExamStep } from '../components/mockexam/Stepper';
import { useDisciplines, useMockExams, useSettings } from '../hooks/useData';
import {
  answerKeyRecordToText,
  deleteMockExam,
  keyToRecord,
  updateMockExamDate,
  updateMockExamSetup,
} from '../services/mockExams';
import { isTrueFalseExam, parseAnswerKey, validateRanges } from '../domain/mockExam';
import { formatDate, isValidDateKey, todayKey } from '../lib/dates';
import { errorMessage } from '../lib/utils';
import type { MockExam } from '../db/types';

function createEmptyExamDraft(): ExamSetupDraft {
  return {
    title: '',
    date: todayKey(),
    keyFile: null,
    keyFileName: null,
    keyText: '',
    optionCount: 5,
    ranges: [],
  };
}

function draftFromExam(exam: MockExam): ExamSetupDraft {
  return {
    title: exam.title,
    date: exam.date ?? todayKey(),
    keyFile: null,
    keyFileName: exam.keyFileName,
    keyText: answerKeyRecordToText(exam.answerKey),
    optionCount: exam.optionCount,
    ranges: exam.ranges.map((r) => ({ ...r })),
  };
}

function hasPendingSetupChanges(exam: MockExam, draft: ExamSetupDraft, parsedKey: Record<string, string>, questionCount: number): boolean {
  const nextTitle = draft.title.trim();
  const nextKeyFileName = draft.keyFile?.name ?? draft.keyFileName ?? null;
  if (exam.title !== nextTitle) return true;
  if ((exam.date ?? todayKey()) !== draft.date) return true;
  if (exam.optionCount !== draft.optionCount) return true;
  if (exam.questionCount !== questionCount) return true;
  if (exam.keyFileName !== nextKeyFileName) return true;
  if (exam.ranges.length !== draft.ranges.length) return true;
  if (exam.ranges.some((r, i) => r.from !== draft.ranges[i].from || r.to !== draft.ranges[i].to || r.disciplineId !== draft.ranges[i].disciplineId)) {
    return true;
  }
  const prevKeys = Object.keys(exam.answerKey);
  const nextKeys = Object.keys(parsedKey);
  if (prevKeys.length !== nextKeys.length) return true;
  return prevKeys.some((k) => exam.answerKey[k] !== parsedKey[k]);
}

export function MockExamsScreen() {
  const exams = useMockExams();
  const disciplines = useDisciplines();
  const settings = useSettings();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [step, setStep] = useState<ExamStep>(1);
  const [draft, setDraft] = useState<ExamSetupDraft>(() => createEmptyExamDraft());
  const [stepperError, setStepperError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MockExam | null>(null);

  const selected = exams.find((e) => e.id === selectedId) ?? null;
  const effectiveStep: ExamStep = !selected
    ? 1
    : step === 3 && !selected.submittedAt
      ? 2
      : step;

  const completedSteps: ExamStep[] = !selected
    ? []
    : selected.submittedAt
      ? [1, 2, 3]
      : [1];

  const canSelectStep = (target: ExamStep): boolean => {
    if (!selected) return target === 1;
    if (target === 1 || target === 2) return true;
    return Boolean(selected.submittedAt);
  };

  const updateDraft = (updater: (prev: ExamSetupDraft) => ExamSetupDraft) => {
    setStepperError(null);
    setDraft(updater);
  };

  const handleSelectStep = async (target: ExamStep) => {
    if (!canSelectStep(target) || target === effectiveStep) return;
    setStepperError(null);

    if (effectiveStep === 1 && selected && (target === 2 || target === 3)) {
      const parsed = draft.keyText.trim() ? parseAnswerKey(draft.keyText, draft.optionCount) : null;
      const keyOk = parsed !== null && parsed.questionCount > 0;
      const rangeErrors = parsed ? validateRanges(draft.ranges, parsed.questionCount) : [];
      const nameOk = draft.title.trim().length > 0;
      const dateOk = isValidDateKey(draft.date);

      if (!nameOk || !keyOk || !dateOk || rangeErrors.length > 0) {
        setStepperError(rangeErrors[0] ?? 'Corrija os campos pendentes da Etapa 1 antes de avançar.');
        return;
      }

      const nextKeyRecord = keyToRecord(parsed.key);
      if (hasPendingSetupChanges(selected, draft, nextKeyRecord, parsed.questionCount)) {
        try {
          await updateMockExamSetup(selected.id, {
            title: draft.title,
            date: draft.date,
            examFileName: selected.examFileName,
            keyFileName: draft.keyFile?.name ?? draft.keyFileName ?? null,
            answerKey: parsed.key,
            questionCount: parsed.questionCount,
            optionCount: draft.optionCount,
            ranges: draft.ranges,
          });
        } catch (err) {
          setStepperError(errorMessage(err));
          return;
        }
      }
    }

    setStep(target);
  };

  const openNewExam = () => {
    setStepperError(null);
    setSelectedId(null);
    setStep(1);
    setDraft(createEmptyExamDraft());
  };

  const openExistingExam = (exam: MockExam) => {
    setStepperError(null);
    setSelectedId(exam.id);
    setDraft(draftFromExam(exam));
    setStep(exam.submittedAt ? 3 : 2);
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Simulados"
        description="Envie a prova e o gabarito, responda às questões e acompanhe seu desempenho."
        actions={
          selected && (
            <Button variant="secondary" size="sm" icon={<Plus className="size-4" />} onClick={openNewExam}>
              Novo simulado
            </Button>
          )
        }
      />

      <Stepper
        current={effectiveStep}
        completed={completedSteps}
        canSelect={canSelectStep}
        onSelect={(target) => {
          void handleSelectStep(target);
        }}
      />

      {stepperError && (
        <Alert tone="warning" onClose={() => setStepperError(null)}>
          {stepperError}
        </Alert>
      )}

      {selected && effectiveStep !== 1 ? (
        <>
          <Card title={selected.title} description={selected.keyFileName || undefined}>
            <div className="grid items-center gap-4 sm:grid-cols-[1fr_12rem]">
              <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">
                <div>
                  <dt className="text-sm text-fg-muted">Questões</dt>
                  <dd className="mt-1 font-semibold">{selected.questionCount}</dd>
                </div>
                <div>
                  <dt className="text-sm text-fg-muted">Formato</dt>
                  <dd className="mt-1 font-semibold">
                    {isTrueFalseExam(selected.optionCount) ? 'Certo ou Errado' : `${selected.optionCount} alternativas`}
                  </dd>
                </div>
                <div className="col-span-2 md:col-span-1">
                  <dt className="text-sm text-fg-muted">Tempo no calendário</dt>
                  <dd className="mt-1 font-semibold">3h</dd>
                </div>
              </dl>
              <Field label="Data do simulado">
                <DateInput
                  value={selected.date ?? todayKey()}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    if (isValidDateKey(nextDate)) {
                      setDraft((prev) => ({ ...prev, date: nextDate }));
                      void updateMockExamDate(selected.id, nextDate);
                    }
                  }}
                />
              </Field>
            </div>
          </Card>
          {effectiveStep === 3 && selected.submittedAt ? (
            <>
              <ExamResult
                exam={selected}
                disciplines={disciplines}
                accuracyGoal={settings?.accuracyGoal ?? 70}
                onBack={() => setStep(2)}
                onReopened={() => setStep(2)}
              />
              <ExamErrorNotebooks exam={selected} disciplines={disciplines} />
            </>
          ) : (
            <AnswerSheet
              exam={selected}
              disciplines={disciplines}
              onBack={() => setStep(1)}
              onSubmitted={() => setStep(3)}
              onAdvance={selected.submittedAt ? () => setStep(3) : undefined}
            />
          )}
        </>
      ) : (
        <>
          <ExamSetup
            key={selected?.id ?? 'new'}
            disciplines={disciplines}
            draft={draft}
            editingExam={selected}
            onDraftChange={updateDraft}
            onCreated={(exam) => {
              setStepperError(null);
              setSelectedId(exam.id);
              setStep(2);
            }}
            onAdvance={(exam) => {
              setStepperError(null);
              setSelectedId(exam.id);
              setStep(2);
            }}
          />
          {!selected && (
            <Card title="Simulados anteriores">
              {exams.length === 0 ? (
                <EmptyState icon={<FileText className="size-5" />} title="Nenhum simulado ainda" description="Os simulados que você criar aparecerão aqui." />
              ) : (
                <ul className="space-y-2">
                  {[...exams]
                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                    .map((e) => (
                      <li key={e.id} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2">
                        <button type="button" className="min-w-0 flex-1 max-lg:min-h-11 flex flex-col justify-center text-left py-1" onClick={() => openExistingExam(e)}>
                          <span className="block wrap-anywhere text-sm font-medium text-fg">{e.title}</span>
                          <span className="text-xs text-fg-subtle">
                            {e.questionCount} questões · {isTrueFalseExam(e.optionCount) ? 'Certo ou Errado' : `${e.optionCount} alternativas`}
                            {e.date ? ` · ${formatDate(e.date)}` : ''}
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge tone={e.submittedAt ? 'success' : 'warning'}>{e.submittedAt ? 'Enviado' : 'Em andamento'}</Badge>
                          <IconButton
                            label={`Excluir ${e.title}`}
                            variant="secondary"
                            size="sm"
                            icon={<Trash2 className="size-3.5" />}
                            className="text-fg-muted hover:text-danger hover:bg-danger-soft/20"
                            onClick={() => setToDelete(e)}
                          />
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </Card>
          )}
        </>
      )}

      <ConfirmModal
        open={toDelete !== null}
        title="Excluir simulado"
        message={`Excluir "${toDelete?.title ?? ''}" e seu resultado? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteMockExam(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}
