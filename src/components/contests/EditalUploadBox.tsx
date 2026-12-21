import { useId, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import {
  getContestCatalogItem,
  parseEditalVerticalizado,
} from '../../domain/contests';
import { cn, errorMessage } from '../../lib/utils';
import { readFileText } from '../../services/fileText';
import { Collapsible } from '../ui/Collapsible';

interface EditalUploadBoxProps {
  contestId: string;
  customContestName?: string;
  editalText: string;
  onEditalTextChange: (text: string) => void;
  editalFileName: string | null;
  onEditalFileNameChange: (name: string | null) => void;
  onReadingFileChange?: (reading: boolean) => void;
  allowTemplate?: boolean;
  disabled?: boolean;
}

export function EditalUploadBox({
  contestId,
  customContestName,
  editalText,
  onEditalTextChange,
  editalFileName,
  onEditalFileNameChange,
  onReadingFileChange,
  allowTemplate = true,
  disabled = false,
}: EditalUploadBoxProps) {
  const textareaId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [showTextEditor, setShowTextEditor] = useState(false);

  const isUnlocked = Boolean(contestId);
  const template = useMemo(
    () => (allowTemplate && contestId ? getContestCatalogItem(contestId) : undefined),
    [allowTemplate, contestId],
  );

  const effectiveContestName =
    contestId === 'custom'
      ? customContestName?.trim() || 'Concurso Personalizado'
      : template?.name || 'Concurso Selecionado';

  const parsedPreview = useMemo(() => {
    if (!isUnlocked) return null;
    if (editalText.trim().length > 0) {
      const parsed = parseEditalVerticalizado(editalText, contestId);
      return {
        source: 'uploaded' as const,
        disciplineCount: parsed.disciplines.length,
        topicCount: parsed.topics.length,
        disciplines: parsed.disciplines,
      };
    }
    if (template) {
      const totalTopics = template.disciplines.reduce(
        (sum, d) => sum + d.topics.length,
        0,
      );
      return {
        source: 'template' as const,
        disciplineCount: template.disciplines.length,
        topicCount: contestId === 'bnb-ti' ? 148 : totalTopics,
        disciplines: template.disciplines,
      };
    }
    return null;
  }, [isUnlocked, editalText, template, contestId]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    setReadingFile(true);
    onReadingFileChange?.(true);
    try {
      const text = await readFileText(file);
      if (!text.trim()) {
        throw new Error('O arquivo enviado está vazio ou não possui texto extraível.');
      }
      onEditalTextChange(text);
      onEditalFileNameChange(file.name);
    } catch (err) {
      setFileError(errorMessage(err));
    } finally {
      setReadingFile(false);
      onReadingFileChange?.(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLoadTemplateText = () => {
    if (!template) return;
    const formatted = template.disciplines
      .map((d) => `${d.name}:\n${d.topics.map((t, i) => `${i + 1}. ${t}`).join('\n')}`)
      .join('\n\n');
    onEditalTextChange(formatted);
    onEditalFileNameChange(`edital-verticalizado-${template.id}.txt`);
    setShowTextEditor(true);
  };

  if (!isUnlocked) {
    return null;
  }

  return (
    <div
      data-testid="edital-upload-unlocked"
      className="rounded-xl bg-primary-soft/20 p-3.5 space-y-3 animate-fade-in"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <FileText className="size-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-semibold text-fg wrap-anywhere">
              Edital verticalizado: {effectiveContestName}
            </div>
            <div className="text-xs text-fg-muted">
              Envie seu PDF/TXT/CSV ou cole os tópicos para gerar seu ciclo contínuo de estudos
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <button
            type="button"
            disabled={disabled || readingFile}
            aria-expanded={showTextEditor}
            onClick={() => setShowTextEditor((prev) => !prev)}
            className="inline-flex min-h-9 flex-1 sm:flex-initial items-center justify-center rounded-lg bg-field px-3 py-1.5 max-lg:min-h-11 text-xs font-medium text-fg hover:bg-surface-muted transition-colors"
          >
            {showTextEditor ? 'Ocultar editor' : 'Colar texto do edital'}
          </button>
          {template && !editalText && (
            <button
              type="button"
              disabled={disabled || readingFile}
              onClick={handleLoadTemplateText}
              className="inline-flex min-h-9 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-primary-soft px-3 py-1.5 max-lg:min-h-11 text-xs font-semibold text-primary hover:brightness-95 transition-colors"
            >
              <FileText className="size-3.5" aria-hidden="true" />
              Usar edital base
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.csv,.md,application/pdf,text/plain,text/csv"
        onChange={handleFileChange}
        disabled={disabled || readingFile}
        className="hidden"
        data-testid="edital-file-input"
      />

      {editalFileName ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-success-soft/30 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="size-4 text-success shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="font-semibold text-fg wrap-anywhere">{editalFileName}</div>
              <div className="text-xs text-fg-muted">
                Edital processado: {parsedPreview?.disciplineCount ?? 0} disciplinas e{' '}
                {parsedPreview?.topicCount ?? 0} tópicos disponíveis no ciclo
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onEditalTextChange('');
              onEditalFileNameChange(null);
            }}
            className="p-1 max-lg:size-11 inline-flex items-center justify-center rounded-lg text-fg-muted hover:text-danger hover:bg-surface transition-colors shrink-0"
            aria-label="Remover arquivo de edital"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || readingFile}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'w-full flex flex-col items-center justify-center gap-1.5 rounded-lg bg-surface/85 hover:bg-surface px-4 py-3.5 text-center transition-colors cursor-pointer',
            (disabled || readingFile) && 'opacity-60 cursor-not-allowed',
          )}
        >
          <Upload className="size-5 text-primary" aria-hidden="true" />
          <div className="text-xs font-semibold text-fg">
            {readingFile
              ? 'Extraindo disciplinas e tópicos do arquivo...'
              : 'Clique para enviar seu Edital Verticalizado (PDF, TXT, CSV ou MD)'}
          </div>
          <div className="text-xs text-fg-muted">
            Opcional: se não enviar arquivo agora, usaremos o edital estruturado de{' '}
            <strong>{effectiveContestName}</strong> ({parsedPreview?.disciplineCount ?? 0}{' '}
            disciplinas / {parsedPreview?.topicCount ?? 0} tópicos)
          </div>
        </button>
      )}

      {fileError && (
        <div role="alert" className="rounded-lg bg-danger-soft/30 px-3 py-2 text-xs text-danger">
          {fileError}
        </div>
      )}

      <Collapsible open={showTextEditor}>
        <div className="space-y-1.5">
          <label htmlFor={textareaId} className="block text-xs font-medium text-fg">
            Conteúdo do Edital Verticalizado (Disciplinas e Tópicos)
          </label>
          <textarea
            id={textareaId}
            rows={5}
            value={editalText}
            onChange={(e) => {
              onEditalTextChange(e.target.value);
              if (!editalFileName && e.target.value.trim()) {
                onEditalFileNameChange('edital-verticalizado-colado.txt');
              } else if (!e.target.value.trim()) {
                onEditalFileNameChange(null);
              }
            }}
            placeholder={`Exemplo:\nLíngua Portuguesa:\n1. Compreensão e interpretação de textos\n2. Ortografia oficial\n\nConhecimentos Específicos:\n1. Arquitetura de Software\n2. Banco de Dados`}
            className="field-feedback w-full rounded-lg p-2.5 text-xs text-fg"
          />
        </div>
      </Collapsible>

      {parsedPreview && (
        <div className="flex items-start gap-2 bg-surface/90 rounded-lg px-3 py-2 text-xs text-fg-muted">
          <BookOpen className="size-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-semibold text-fg">Resumo do edital:</span> As{' '}
            <strong className="text-fg">{parsedPreview.disciplineCount} disciplinas</strong> e{' '}
            <strong className="text-fg">{parsedPreview.topicCount} tópicos</strong> serão
            recomendados no ciclo contínuo conforme a divisão de 80% para específicos e 20% para básicos.
          </div>
        </div>
      )}
    </div>
  );
}
