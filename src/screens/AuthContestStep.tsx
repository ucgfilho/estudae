import { ChevronDown, GraduationCap, Plus, Search } from 'lucide-react';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { EditalUploadBox } from '../components/contests/EditalUploadBox';
import { Field, Input, InputWithIcon } from '../components/ui/Form';
import { CONTEST_CATALOG } from '../domain/contests';
import type { CreateContestInput } from '../services/contests';

const contests = CONTEST_CATALOG.filter(item => item.id !== 'custom');
const categories = [...new Set(contests.map(item => item.category))];

function searchable(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

interface AuthContestStepProps {
  value: CreateContestInput;
  onChange: Dispatch<SetStateAction<CreateContestInput>>;
  onReadingFileChange: (reading: boolean) => void;
  disabled: boolean;
}

export function AuthContestStep({ value, onChange, onReadingFileChange, disabled }: AuthContestStepProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const terms = searchable(query.trim()).split(/\s+/);
  const custom = value.templateId === 'custom';
  const results = contests.filter(item => {
    const text = searchable([item.name, item.sigla, item.role, item.banca, item.category].join(' '));
    return (!category || item.category === category) && terms.every(term => text.includes(term));
  });

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <legend className="sr-only">Concurso para o ciclo de estudos</legend>
      <div className="grid grid-cols-2 gap-2" aria-label="Origem do concurso" role="group">
        <button type="button" className="auth-source" aria-pressed={!custom}
          onClick={() => { if (custom) onChange({ templateId: '' }); }}>
          <GraduationCap size={18} aria-hidden /> Catálogo
        </button>
        <button type="button" className="auth-source" aria-pressed={custom}
          onClick={() => { if (!custom) onChange({ templateId: 'custom', customName: query.trim() }); }}>
          <Plus size={18} aria-hidden /> Personalizado
        </button>
      </div>

      {custom ? (
        <div key="custom" className="auth-contest-panel grid gap-3 sm:grid-cols-2">
          <Field label="Nome do concurso" required>
            <Input name="customContestName" placeholder="Ex.: Petrobras" value={value.customName ?? ''}
              onChange={e => onChange({ ...value, customName: e.target.value })} />
          </Field>
          <Field label="Cargo (opcional)">
            <Input name="customContestRole" placeholder="Ex.: Analista de sistemas" value={value.customRole ?? ''}
              onChange={e => onChange({ ...value, customRole: e.target.value })} />
          </Field>
        </div>
      ) : (
        <div key="catalog" className="auth-contest-panel space-y-4">
          <Field label="Buscar no catálogo">
            <InputWithIcon type="search" placeholder="Nome, cargo ou banca" value={query}
              onChange={e => setQuery(e.target.value)} icon={<Search />} />
          </Field>
          <div role="group" aria-label="Filtrar por área" className="auth-filters">
            {['', ...categories].map(area => (
              <button key={area} type="button" className="auth-filter" aria-pressed={area === category}
                onClick={() => setCategory(area)}>{area || 'Todas as áreas'}</button>
            ))}
          </div>
          <fieldset className="min-w-0">
            <legend className="sr-only">Concursos disponíveis</legend>
            <div className="auth-results">
              {results.length ? results.map(item => (
                <label className="auth-option" key={item.id}>
                  <input type="radio" name="contest" value={item.id} checked={value.templateId === item.id}
                    onChange={() => onChange({ templateId: item.id })} className="shrink-0 accent-primary" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{item.name}</span>
                    <span className="block text-xs leading-relaxed text-fg-muted">{item.role} · {item.banca}</span>
                  </span>
                </label>
              )) : <p role="status" className="p-4 text-sm text-fg-muted">Nenhum concurso encontrado. Busque por outro termo ou escolha Personalizado.</p>}
            </div>
          </fieldset>
          {value.templateId && (
            <p key={value.templateId} className="auth-selection text-xs text-fg-muted">Selecionado · {contests.find(item => item.id === value.templateId)?.role}</p>
          )}
        </div>
      )}

      {value.templateId && (
        <details key={value.templateId} className="auth-edital group rounded-lg border border-border">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-medium text-fg">
            {value.editalText?.trim() ? 'Edital adicionado' : 'Adicionar edital (opcional)'}
            <ChevronDown className="size-4 shrink-0 text-fg-muted group-open:rotate-180" aria-hidden />
          </summary>
          <div className="px-2 pb-2">
            <EditalUploadBox contestId={value.templateId} customContestName={value.customName}
              editalText={value.editalText ?? ''} editalFileName={value.editalFileName ?? null}
              onEditalTextChange={editalText => onChange(current => ({ ...current, editalText }))}
              onEditalFileNameChange={editalFileName => onChange(current => ({ ...current, editalFileName }))}
              onReadingFileChange={onReadingFileChange} disabled={disabled} />
          </div>
        </details>
      )}
    </fieldset>
  );
}
