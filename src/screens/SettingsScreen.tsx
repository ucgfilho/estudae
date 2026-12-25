import { useState, useRef } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Save,
  Database,
  Target,
  Building2,
  Trash2,
  ChevronDown,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Disclosure } from '../components/ui/Collapsible';
import { Card, PageHeader, Alert } from '../components/ui/Display';
import { Field, Input } from '../components/ui/Form';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useSettings } from '../hooks/useData';
import { updateSettings } from '../services/settings';
import { deleteUserAccount } from '../services/auth';
import {
  createBackup,
  validateBackup,
  restoreBackup,
  downloadFile,
  type BackupFile,
  type DataTableName,
} from '../services/backup';
import { db, resetDatabase } from '../db/db';
import { parseIntervals } from '../domain/reviews';
import { todayKey, formatDate } from '../lib/dates';
import { errorMessage } from '../lib/utils';
import { useSuccessToast } from '../components/ui/Toast';
import { DateInput } from '../components/ui/DateInput';
import { ExamBoardPicker } from '../components/settings/ExamBoardPicker';
import { selectedExamBoard } from '../domain/examBoards';

export function SettingsScreen() {
  const settings = useSettings();
  // Uma sincronização pode atualizar os valores salvos enquanto o formulário está aberto.
  const savedFields = {
    dailyGoalMinutes: String(settings?.dailyGoalMinutes ?? 120),
    weeklyGoalMinutes: String(settings?.weeklyGoalMinutes ?? 840),
    dailyQuestionGoal: settings?.dailyQuestionGoal ? String(settings.dailyQuestionGoal) : '',
    accuracyGoal: String(settings?.accuracyGoal ?? 80),
    topicCompletionGoal: settings?.topicCompletionGoal ? String(settings.topicCompletionGoal) : '',
    reviewIntervalsText: settings?.reviewIntervals.join(',') ?? '1, 7, 30',
    examDate: settings?.examDate ?? '',
    contestExamBoard: selectedExamBoard(settings?.contestExamBoard),
  };
  const [draft, setDraft] = useState<Partial<typeof savedFields>>({});
  const {
    dailyGoalMinutes, weeklyGoalMinutes, dailyQuestionGoal,
    accuracyGoal, topicCompletionGoal, reviewIntervalsText, examDate, contestExamBoard,
  } = { ...savedFields, ...draft };

  function editField<K extends keyof typeof savedFields>(key: K, value: (typeof savedFields)[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  // Backup & Restore states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    backup: BackupFile;
    counts: Record<DataTableName, number>;
  } | null>(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);

  // Reset states
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [deleteAccountConfirmOpen, setDeleteAccountConfirmOpen] = useState(false);

  // Messages
  const [actionError, setActionError] = useState<string | null>(null);
  const setActionSuccess = useSuccessToast();
  const [loading, setLoading] = useState(false);


  const handleSaveSettings = async () => {
    setActionError(null);
    setActionSuccess(null);

    const daily = parseInt(dailyGoalMinutes, 10);
    const weekly = parseInt(weeklyGoalMinutes, 10);
    const accuracy = parseInt(accuracyGoal, 10);
    const dailyQuestions = dailyQuestionGoal.trim() ? parseInt(dailyQuestionGoal, 10) : null;
    const topicGoal = topicCompletionGoal.trim() ? parseInt(topicCompletionGoal, 10) : null;

    if (isNaN(daily) || daily < 0 || daily > 1440) {
      setActionError('Informe 0 para ficar sem meta ou um valor entre 1 e 1440 minutos.')
      return;
    }
    if (isNaN(weekly) || weekly < 0 || weekly > 10080) {
      setActionError('Informe 0 para ficar sem meta ou um valor entre 1 e 10080 minutos.');
      return;
    }
    if (isNaN(accuracy) || accuracy < 1 || accuracy > 100) {
      setActionError('Informe uma meta de acertos entre 1% e 100%.');
      return;
    }

    const intervalsParsed = parseIntervals(reviewIntervalsText);
    if (!intervalsParsed.ok) {
      setActionError(intervalsParsed.error);
      return;
    }

    setLoading(true);
    try {
      await updateSettings({
        dailyGoalMinutes: daily,
        weeklyGoalMinutes: weekly,
        accuracyGoal: accuracy,
        dailyQuestionGoal: dailyQuestions,
        topicCompletionGoal: topicGoal,
        reviewIntervals: intervalsParsed.value,
        examDate: examDate.trim() || null,
        ...(draft.contestExamBoard !== undefined ? { contestExamBoard: contestExamBoard.trim() } : {}),
      });
      setDraft((current) => current === draft ? {} : current);
      setActionSuccess('Configurações e metas salvas.');
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Export JSON Backup
  const handleExportBackup = async () => {
    setActionError(null);
    try {
      const backup = await createBackup();
      const json = JSON.stringify(backup, null, 2);
      downloadFile(`backup_estudos_bnb_${todayKey()}.json`, json, 'application/json');
      setActionSuccess('Backup exportado.');
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  // Import JSON Backup (Step 1: Parse and Validate)
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setActionError(null);
    setActionSuccess(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const validation = validateBackup(text);
      if (!validation.ok) {
        setActionError(`Arquivo de backup inválido: ${validation.errors.join(';')}`);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      setPendingBackup({ backup: validation.backup, counts: validation.counts });
      setRestoreConfirmOpen(true);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.onerror = () => {
      setActionError('Falha ao ler o arquivo selecionado.');
    };
    reader.readAsText(file);
  };

  // Restore Backup (Step 2: Confirm and overwrite)
  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    setActionError(null);
    setLoading(true);
    try {
      await restoreBackup(pendingBackup.backup);
      setDraft({});
      setRestoreConfirmOpen(false);
      setPendingBackup(null);
      setActionSuccess('Backup restaurado. Seus dados foram atualizados.');
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Reset System (Delete all records and reseed)
  const handleConfirmReset = async () => {
    setActionError(null);
    setLoading(true);
    try {
      await resetDatabase();
      setDraft({});
      setResetConfirmOpen(false);
      setActionSuccess('Sistema reiniciado. Disciplinas padrão restauradas.');
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Delete Account and all personal data (LGPD Art. 18, VI)
  const handleConfirmDeleteAccount = async () => {
    setActionError(null);
    setLoading(true);
    try {
      await deleteUserAccount();
      db.clearMemory();
      setDeleteAccountConfirmOpen(false);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Configurações e metas"
        description="Ajuste suas metas de estudo, intervalos de revisão e cópias de segurança."
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Save className="size-4" />}
            onClick={handleSaveSettings}
            loading={loading}
          >
            Salvar alterações
          </Button>
        }
      />

      {actionError && (
        <Alert tone="danger" title="Não foi possível salvar" onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}


      {/* Section 1: Exam Board */}
      <Card
        title={<div className="flex items-center gap-2"><Building2 className="size-4 text-primary" /><span>Banca examinadora</span></div>}
        description="A IA pesquisa o estilo e as pegadinhas da banca para personalizar seus flashcards. A seleção é opcional."
      >
        <ExamBoardPicker value={contestExamBoard} onChange={value => editField('contestExamBoard', value)} />
      </Card>

      {/* Section 2: Study Goals */}
      <Card
        title={
          <div className="flex items-center gap-2">
            <Target className="size-4 text-primary" />
            <span>Metas de estudo</span>
          </div>
        }
        description="Defina as metas que acompanham seu progresso."
        bodyClassName="@container"
      >
        <div className="grid gap-x-4 gap-y-1 -mb-2 @min-[27rem]:grid-cols-2 @min-[44rem]:grid-cols-3 [&>div]:row-span-3 [&>div]:grid [&>div]:grid-rows-subgrid [&>div]:pb-2">
          <Field label="Meta diária de estudo (min)" hint="Opcional. Use 0 para estudar sem uma meta de tempo.">
            <Input
              type="number"
              min="0"
              max="1440"
              value={dailyGoalMinutes}
              onChange={(e) => editField('dailyGoalMinutes', e.target.value)}
            />
          </Field>

          <Field label="Meta semanal de estudo (min)" hint="Opcional. Use 0 para não acompanhar uma meta semanal.">
            <Input
              type="number"
              min="0"
              max="10080"
              value={weeklyGoalMinutes}
              onChange={(e) => editField('weeklyGoalMinutes', e.target.value)}
            />
          </Field>

          <Field label="Meta de acerto (%)" required hint="Padrão: 80% de acerto em questões">
            <Input
              type="number"
              min="1"
              max="100"
              value={accuracyGoal}
              onChange={(e) => editField('accuracyGoal', e.target.value)}
              required
            />
          </Field>

          <Field label="Meta diária de questões" hint="Opcional. Deixe em branco para estudar sem uma meta fixa.">
            <Input
              type="number"
              min="1"
              placeholder="Ex: 30"
              value={dailyQuestionGoal}
              onChange={(e) => editField('dailyQuestionGoal', e.target.value)}
            />
          </Field>

          <Field label="Meta de conclusão do edital (%)" hint="Opcional. Exemplo: concluir 90% dos tópicos.">
            <Input
              type="number"
              min="1"
              max="100"
              placeholder="Ex: 90"
              value={topicCompletionGoal}
              onChange={(e) => editField('topicCompletionGoal', e.target.value)}
            />
          </Field>

          <Field label="Data da prova" hint="Opcional. Defina quando a data for confirmada.">
            <DateInput
              value={examDate}
              onChange={(e) => editField('examDate', e.target.value)}
            />
          </Field>
        </div>
      </Card>

      {/* Section 3: Spaced Repetition & Interface */}
      <Card
        title={
          <div className="flex items-center gap-2">
            <RotateCcw className="size-4 text-primary" />
            <span>Revisões e celebrações</span>
          </div>
        }
        description="Escolha quando revisar e como celebrar suas conquistas."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Intervalos de revisão (dias)"
            hint="Separe os intervalos por vírgula. Exemplo: 1, 7, 30."
            required
          >
            <Input
              type="text"
              value={reviewIntervalsText}
              onChange={(e) => editField('reviewIntervalsText', e.target.value)}
              placeholder="1, 7, 30"
              required
            />
          </Field>

        </div>
      </Card>

      {/* Section 4: Persistence, Privacy & Backup */}
      <Card
        title={
          <div className="flex items-center gap-2">
            <Database className="size-4 text-primary" />
            <span>Dados e cópias de segurança</span>
          </div>
        }
        description="Seus dados são salvos automaticamente e você pode exportar ou restaurar uma cópia de segurança a qualquer momento."
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg bg-surface-muted/30 p-4">
            <div>
              <div className="font-semibold text-sm text-fg">Exportar cópia de segurança</div>
              <p className="text-xs text-fg-muted mt-1">
                Gera um arquivo com todas as suas disciplinas, tópicos, sessões, questões e caderno de erros.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="max-sm:w-full"
              icon={<Download className="size-4" />}
              onClick={handleExportBackup}
            >
              Baixar cópia (JSON)
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg bg-surface-muted/30 p-4">
            <div>
              <div className="font-semibold text-sm text-fg">Restaurar cópia de segurança</div>
              <p className="text-xs text-fg-muted mt-1">
                Importa um arquivo JSON previamente salvo. Os dados serão validados antes de qualquer sobrescrita.
              </p>
            </div>
            <div className="max-sm:w-full">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileSelected}
              />
              <Button
                variant="secondary"
                size="sm"
                className="max-sm:w-full"
                icon={<Upload className="size-4" />}
                onClick={() => fileInputRef.current?.click()}
              >
                Selecionar arquivo JSON
              </Button>
            </div>
          </div>

          <Disclosure
            className="rounded-lg bg-danger-soft/5 p-4"
            summaryClassName="min-h-11 text-xs font-semibold text-danger flex items-center justify-between gap-2"
            summary={
              <>
                <span>Excluir dados ou conta</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-normal text-fg-muted">
                  <span className="group-data-[expanded=true]:hidden">Expandir opções</span>
                  <span className="hidden group-data-[expanded=true]:inline">Recolher</span>
                  <ChevronDown className="size-4 shrink-0 transition-transform duration-240 ease-emphasized group-data-[expanded=true]:rotate-180" aria-hidden="true" />
                </span>
              </>
            }
          >
            <div className="mt-4 space-y-3 pt-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg bg-surface p-3">
                <div>
                  <div className="font-semibold text-sm text-fg">Reiniciar a plataforma</div>
                  <p className="text-xs text-fg-muted mt-1">
                    Apaga todos os registros de estudo, questões e sessões e recria as disciplinas iniciais.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RotateCcw className="size-4 text-danger" />}
                  onClick={() => setResetConfirmOpen(true)}
                  className="max-sm:w-full text-danger hover:bg-danger-soft/30"
                >
                  Reiniciar plataforma
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg bg-surface p-3">
                <div>
                  <div className="font-semibold text-sm text-fg">
                    Excluir conta e dados pessoais
                  </div>
                  <p className="text-xs text-fg-muted mt-1">
                    Elimina permanentemente seu cadastro e todos os dados vinculados no banco de dados.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Trash2 className="size-4 text-danger" />}
                  onClick={() => setDeleteAccountConfirmOpen(true)}
                  className="max-sm:w-full text-danger hover:bg-danger-soft/30"
                >
                  Excluir conta e dados
                </Button>
              </div>
            </div>
          </Disclosure>
        </div>
      </Card>

      {/* Confirmation Modal for Restore */}
      {pendingBackup && (
        <ConfirmModal
          open={restoreConfirmOpen}
          onClose={() => {
            setRestoreConfirmOpen(false);
            setPendingBackup(null);
          }}
          title="Restaurar cópia de segurança?"
          message={
            <div className="space-y-2">
              <p>
                O arquivo de backup de <strong>{formatDate(pendingBackup.backup.exportedAt.slice(0, 10))}</strong> é válido.
              </p>
              <ul className="divide-y divide-border/40 rounded-lg bg-surface-muted px-3 py-1 text-xs">
                <li className="flex items-center justify-between py-1">
                  <span className="text-fg-muted">Disciplinas</span>
                  <strong className="tabular-nums text-fg">{pendingBackup.counts.disciplines}</strong>
                </li>
                <li className="flex items-center justify-between py-1">
                  <span className="text-fg-muted">Tópicos</span>
                  <strong className="tabular-nums text-fg">{pendingBackup.counts.topics}</strong>
                </li>
                <li className="flex items-center justify-between py-1">
                  <span className="text-fg-muted">Sessões de estudo</span>
                  <strong className="tabular-nums text-fg">{pendingBackup.counts.sessions}</strong>
                </li>
                <li className="flex items-center justify-between py-1">
                  <span className="text-fg-muted">Lançamentos de questões</span>
                  <strong className="tabular-nums text-fg">{pendingBackup.counts.questionLogs}</strong>
                </li>
                <li className="flex items-center justify-between py-1">
                  <span className="text-fg-muted">Caderno de erros</span>
                  <strong className="tabular-nums text-fg">{pendingBackup.counts.errorNotes}</strong>
                </li>
                <li className="flex items-center justify-between py-1">
                  <span className="text-fg-muted">Revisões</span>
                  <strong className="tabular-nums text-fg">{pendingBackup.counts.reviews}</strong>
                </li>
              </ul>
              <p className="text-danger font-medium text-xs">
                Atenção: Os dados atuais serão substituídos integralmente pelo conteúdo do backup.
              </p>
            </div>
          }
          confirmLabel="Substituir dados e restaurar"
          variant="danger"
          onConfirm={handleConfirmRestore}
          loading={loading}
        />
      )}

      {/* Confirmation Modal for System Reset */}
      <ConfirmModal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title="Reiniciar o sistema e apagar os dados?"
        message="Todos os seus tópicos, sessões, questões e anotações de erros serão excluídos permanentemente. Apenas as disciplinas iniciais do concurso serão mantidas."
        confirmLabel="Reiniciar sistema"
        variant="danger"
        onConfirm={handleConfirmReset}
        loading={loading}
      />

      {/* Confirmation Modal for LGPD Account Deletion */}
      <ConfirmModal
        open={deleteAccountConfirmOpen}
        onClose={() => setDeleteAccountConfirmOpen(false)}
        title="Excluir sua conta e dados pessoais?"
        message="Sua conta e todos os seus registros de estudo serão excluídos permanentemente (LGPD, Art. 18, VI). Esta ação não pode ser desfeita."
        confirmLabel="Excluir minha conta"
        variant="danger"
        onConfirm={handleConfirmDeleteAccount}
        loading={loading}
      />
    </div>
  );
}
