import { useDebouncedSearch } from '../../hooks/useDebouncedSearch';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, GraduationCap, Plus, Search, X } from 'lucide-react';
import {
  CONTEST_CATALOG,
  getContestCatalogItem,
  type ContestCatalogItem,
} from '../../domain/contests';
import { cn } from '../../lib/utils';
import { usePresence } from '../../lib/usePresence';
import { Field, Input } from '../ui/Form';

interface ContestSearchSelectProps {
  value: string;
  onChange: (contestId: string, template: ContestCatalogItem | undefined) => void;
  customName?: string;
  onCustomNameChange?: (name: string) => void;
  customRole?: string;
  onCustomRoleChange?: (role: string) => void;
  disabled?: boolean;
  label?: string;
  required?: boolean;
}

function badgeForeground(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.175 ? '#101b37' : '#ffffff';
}

export function ContestSearchSelect({
  value,
  onChange,
  customName = '',
  onCustomNameChange,
  customRole = '',
  onCustomRoleChange,
  disabled = false,
  label = 'Qual concurso você vai prestar?',
  required = true,
}: ContestSearchSelectProps) {
  const uid = useId();
  const labelId = `${uid}-label`;
  const triggerId = `${uid}-trigger`;
  const listboxId = `${uid}-listbox`;
  const [open, setOpen] = useState(false);
  const popover = usePresence(open, 120);
  const [query, setQuery] = useState('');
  const settled = useDebouncedSearch(query);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedTemplate = useMemo(
    () => (value ? getContestCatalogItem(value) : undefined),
    [value],
  );

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  const filteredContests = useMemo(() => {
    const q = settled.trim().toLowerCase();
    if (!q) return CONTEST_CATALOG;
    return CONTEST_CATALOG.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.sigla.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.banca.toLowerCase().includes(q),
    );
  }, [settled]);

  const groupedContests = useMemo(() => {
    const map = new Map<string, ContestCatalogItem[]>();
    for (const item of filteredContests) {
      const group = map.get(item.category) ?? [];
      group.push(item);
      map.set(item.category, group);
    }
    return Array.from(map.entries());
  }, [filteredContests]);

  const handlePopupKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const listbox = containerRef.current?.querySelector<HTMLElement>('[role="listbox"]');
    if (!listbox) return;
    const options = Array.from(listbox.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    if (options.length === 0) return;
    e.preventDefault();
    const activeIndex = options.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') {
      const nextIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % options.length;
      options[nextIndex]?.focus();
    } else {
      if (activeIndex <= 0) {
        searchInputRef.current?.focus();
      } else {
        options[activeIndex - 1]?.focus();
      }
    }
  };

  const triggerBadgeColor = selectedTemplate ? selectedTemplate.color : '#1e40af';

  return (
    <div ref={containerRef} className="space-y-2" onKeyDown={handlePopupKeyDown}>
      <div className="flex items-center justify-between gap-2">
        <label id={labelId} htmlFor={triggerId} className="block text-sm font-medium text-fg">
          {label} {required && <span className="text-danger" aria-hidden="true">*</span>}
        </label>
        {selectedTemplate && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
            <Check className="size-3.5" aria-hidden="true" />
            Selecionado
          </span>
        )}
      </div>

      <div className="relative">
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-labelledby={`${labelId} ${triggerId}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          data-selected={!!selectedTemplate}
          data-testid="contest-dropdown-trigger"
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            'field-feedback w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm',
            selectedTemplate ? 'text-fg' : 'text-fg-muted',
            disabled && 'opacity-60 cursor-not-allowed',
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="min-w-8 h-8 px-1 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 shadow-xs"
              style={{
                backgroundColor: triggerBadgeColor,
                color: badgeForeground(triggerBadgeColor),
              }}
            >
              {selectedTemplate ? (
                selectedTemplate.sigla.slice(0, 4)
              ) : (
                <GraduationCap className="size-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              {selectedTemplate ? (
                <>
                  <div className="font-semibold text-fg line-clamp-2 sm:truncate text-xs sm:text-sm" title={selectedTemplate.name}>
                    {selectedTemplate.name}
                  </div>
                  <div className="text-xs text-fg-muted line-clamp-1" title={`${selectedTemplate.role} · Banca ${selectedTemplate.banca}`}>
                    {selectedTemplate.role} · Banca {selectedTemplate.banca}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-medium text-fg line-clamp-1 text-xs sm:text-sm" title="Selecione ou pesquise o seu concurso...">
                    Selecione ou pesquise o seu concurso...
                  </div>
                  <div
                    className="text-xs text-fg-subtle line-clamp-1"
                    title="Bancários, TI, Policiais, Fiscais, Tribunais, Administrativos ou Personalizado"
                  >
                    Bancários, TI, Policiais, Fiscais, Tribunais ou Personalizado
                  </div>
                </>
              )}
            </div>
          </div>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'size-4 text-fg-subtle shrink-0 transition-transform duration-240 ease-emphasized',
              open && 'rotate-180 text-primary',
            )}
          />
        </button>

        {popover.render && (
          <div
            data-state={popover.state}
            className={cn(
              'absolute z-50 mt-1 w-full rounded-xl bg-surface-elevated shadow-lg overflow-hidden ring-1 ring-border',
              popover.state === 'open' ? 'animate-popover-in' : 'animate-popover-out pointer-events-none',
            )}
          >
            <div className="p-2 bg-surface-muted/40">
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex w-9 items-center justify-center text-fg-subtle">
                  <Search className="size-4" aria-hidden="true" />
                </span>
                <input
                  ref={searchInputRef}
                  type="text"
                  aria-label="Pesquisar concurso, cargo ou banca"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Pesquisar concurso, cargo ou banca..."
                  data-testid="contest-search-input"
                  className="input-base control-height pl-8 pr-10 text-sm"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute inset-y-0 right-0 flex w-9 max-lg:w-11 items-center justify-center text-fg-subtle hover:text-fg"
                    aria-label="Limpar busca"
                  >
                    <X className="size-3.5 max-lg:size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div
              id={listboxId}
              role="listbox"
              aria-labelledby={labelId}
              className="max-h-64 overflow-y-auto overscroll-contain p-1 space-y-2"
            >
              {query !== settled ? <p className="p-3 text-sm text-fg-muted">Buscando…</p> : groupedContests.length === 0 ? (
                <div className="p-3 text-center space-y-2">
                  <p className="text-xs text-fg-muted">
                    Nenhum concurso pré-cadastrado encontrado para &ldquo;{query}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const customTpl = getContestCatalogItem('custom');
                      onChange('custom', customTpl);
                      if (onCustomNameChange && query.trim()) {
                        onCustomNameChange(query.trim());
                      }
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-brand px-3 py-1 max-lg:py-2 max-lg:min-h-11 text-xs font-medium text-primary-fg hover:bg-primary-hover"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Usar &ldquo;{query.trim()}&rdquo; como Concurso Personalizado
                  </button>
                </div>
              ) : (
                groupedContests.map(([category, items]) => (
                  <div key={category} className="space-y-1">
                    <div className="px-2 py-1 text-xs font-semibold text-fg-subtle">
                      {category}
                    </div>
                    {items.map((item) => {
                      const isSelected = item.id === value;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          data-testid={`contest-option-${item.id}`}
                          onClick={() => {
                            onChange(item.id, item);
                            setOpen(false);
                            triggerRef.current?.focus();
                          }}
                          className={cn(
                            'w-full flex items-center justify-between gap-2 rounded-lg px-2 py-2 max-lg:py-2 max-lg:min-h-11 text-left text-xs transition-colors',
                            isSelected
                              ? 'bg-primary-soft text-primary font-semibold'
                              : 'text-fg hover:bg-surface-muted',
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="min-w-7 h-6 px-1 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0"
                              style={{
                                backgroundColor: item.color,
                                color: badgeForeground(item.color),
                              }}
                            >
                              {item.sigla.slice(0, 4)}
                            </span>
                            <div className="min-w-0">
                              <div className="wrap-anywhere font-medium">{item.name}</div>
                              <div className="text-xs text-fg-muted wrap-anywhere">
                                {item.role} · {item.banca}
                              </div>
                            </div>
                          </div>
                          {isSelected && <Check className="size-4 text-primary shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {value === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-fade-in">
          <Field label="Nome do Concurso / Órgão" required>
            <Input
              type="text"
              value={customName}
              onChange={(e) => onCustomNameChange?.(e.target.value)}
              placeholder="Ex: Petrobras, Sefaz-CE, MP-SP..."
            />
          </Field>
          <Field label="Cargo / Área Pretendida">
            <Input
              type="text"
              value={customRole}
              onChange={(e) => onCustomRoleChange?.(e.target.value)}
              placeholder="Ex: Analista de Sistemas, Auditor..."
            />
          </Field>
        </div>
      )}
    </div>
  );
}
