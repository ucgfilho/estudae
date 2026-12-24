import { useState } from 'react';
import { Plus, Trash2, FileText } from 'lucide-react';
import { PageHeader, Card, Badge, EmptyState } from '../components/ui/Display';
import { Button, IconButton } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { Field } from '../components/ui/Form';
import { DateInput } from '../components/ui/DateInput';
import { ExamSetup } from '../components/mockexam/ExamSetup';
import { AnswerSheet } from '../components/mockexam/AnswerSheet';
import { ExamResult } from '../components/mockexam/ExamResult';
import { ExamErrorNotebooks } from '../components/mockexam/ExamErrorNotebooks';
import { Stepper } from '../components/mockexam/Stepper';
import { useDisciplines, useMockExams, useSettings } from '../hooks/useData';
import { deleteMockExam, updateMockExamDate } from '../services/mockExams';
import { isTrueFalseExam } from '../domain/mockExam';
import { formatDate, isValidDateKey, todayKey } from '../lib/dates';
import type { MockExam } from '../db/types';

export function MockExamsScreen() {
  const exams = useMockExams();
  const disciplines = useDisciplines();
  const settings = useSettings();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MockExam | null>(null);

  const selected = exams.find((e) => e.id === selectedId) ?? null;

  return (
    <div className="page-stack">
      <PageHeader
        title="Simulados"
        description="Envie a prova e o gabarito, responda às questões e acompanhe seu desempenho."
        actions={
          selected && (
            <Button variant="secondary" size="sm" icon={<Plus className="size-4" />} onClick={() => setSelectedId(null)}>
              Novo simulado
            </Button>
          )
        }
      />

      <Stepper current={!selected ? 1 : selected.submittedAt ? 3 : 2} />

      {selected ? (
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
                      void updateMockExamDate(selected.id, nextDate);
                    }
                  }}
                />
              </Field>
            </div>
          </Card>
          {selected.submittedAt ? (
            <>
              <ExamResult exam={selected} disciplines={disciplines} accuracyGoal={settings?.accuracyGoal ?? 70} />
              <ExamErrorNotebooks exam={selected} disciplines={disciplines} />
            </>
          ) : (
            <AnswerSheet exam={selected} disciplines={disciplines} />
          )}
        </>
      ) : (
        <>
          <ExamSetup disciplines={disciplines} onCreated={(exam) => setSelectedId(exam.id)} />
          <Card title="Simulados anteriores">
            {exams.length === 0 ? (
              <EmptyState icon={<FileText className="size-5" />} title="Nenhum simulado ainda" description="Os simulados que você criar aparecerão aqui." />
            ) : (
              <ul className="space-y-2">
                {[...exams]
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .map((e) => (
                    <li key={e.id} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2">
                      <button type="button" className="min-w-0 flex-1 max-lg:min-h-11 flex flex-col justify-center text-left py-1" onClick={() => setSelectedId(e.id)}>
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
