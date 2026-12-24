import { useDebouncedSearch } from '../../hooks/useDebouncedSearch';
import { usePresence } from '../../lib/usePresence';
import {
  lazy,
  Suspense,
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  useId,
  type ReactNode,
  type ReactElement,
  isValidElement,
  Children,
  type SelectHTMLAttributes,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search } from 'lucide-react';
import { cn } from '../../lib/utils';

const VirtualOptions = lazy(() => import('./VirtualOptions'));

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: 'sm' | 'md';
  placeholder?: string;
  searchPlaceholder?: string;
  options?: SelectOption[];
  onValueChange?: (value: string) => void;
  valueClassName?: (value: string) => string | undefined;
  valueIndicatorClassName?: (value: string) => string | undefined;
}

function normalizeSearch(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Extrai recursivamente opções passadas via <option> children para construir a lista customizada. */
function parseChildrenOptions(children: ReactNode): SelectOption[] {
  const result: SelectOption[] = [];

  const traverse = (node: ReactNode) => {
    if (node === null || node === undefined || typeof node === 'boolean') return;

    if (Array.isArray(node)) {
      node.forEach(traverse);
      return;
    }

    if (isValidElement(node)) {
      const element = node as ReactElement<{
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      }>;

      if (element.type === 'option') {
        const val = element.props.value !== undefined ? String(element.props.value) : '';
        let label: string;
        const c = element.props.children;
        if (typeof c === 'string' || typeof c === 'number') {
          label = String(c);
        } else if (Array.isArray(c)) {
          label = c.map((part) => (typeof part === 'string' || typeof part === 'number' ? part : '')).join('');
        } else {
          label = val;
        }

        result.push({
          value: val,
          label: label || val,
          disabled: !!element.props.disabled,
        });
      } else if (element.props && element.props.children) {
        Children.forEach(element.props.children, traverse);
      }
    }
  };

  Children.forEach(children, traverse);
  return result;
}

/**
 * Dropdown customizado oficial da plataforma (UI-UX Pro Max).
 * Substitui o template nativo do navegador por um popover estilizado de acordo
 * com a paleta, tipografia, contraste e microinterações do app, com acessibilidade WAI-ARIA
 * e compatibilidade total com formulários e testes.
 */
export function Select({
  className,
  children,
  options: explicitOptions,
  value,
  defaultValue,
  onChange,
  onValueChange,
  valueClassName,
  valueIndicatorClassName,
  placeholder,
  searchPlaceholder,
  size = 'md',
  disabled = false,
  required = false,
  id: customId,
  name,
  title,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = customId || generatedId;
  const listboxId = `${selectId}-listbox`;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const popover = usePresence(isOpen, 120);
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(
    defaultValue !== undefined ? String(defaultValue) : ''
  );
  const [highlightedOptionIndex, setHighlightedIndex] = useState<number | null>(null);
  const [query, setQuery] = useState('');

  // Valor ativo (controlado ou não-controlado)
  const currentValue = value !== undefined ? String(value) : uncontrolledValue;

  // Lista consolidada de opções (memoizada para evitar disparos espúrios de efeitos)
  const parsedOptions = useMemo(() => parseChildrenOptions(children), [children]);
  const allOptions = explicitOptions || parsedOptions;
  const settled = useDebouncedSearch(query);
  const searching = query !== settled;
  const normalizedQuery = normalizeSearch(settled);
  const visibleOptions = useMemo(() => searchPlaceholder && normalizedQuery
    ? allOptions.filter(({ label }) => normalizeSearch(label).includes(normalizedQuery))
    : allOptions, [allOptions, normalizedQuery, searchPlaceholder]);
  const listRef = useRef<HTMLDivElement>(null);
  const virtual = visibleOptions.length > 80;
  const highlightedIndex = highlightedOptionIndex ?? visibleOptions.findIndex((opt) => !opt.disabled);

  // Encontra a opção selecionada atualmente
  const selectedOption = allOptions.find((opt) => opt.value === currentValue);

  // Posição flutuante do popover
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    openUp: boolean;
  }>({ left: 0, width: 0, openUp: false });

  const prevIsOpenRef = useRef(false);

  const scrollItemIntoView = useCallback((index: number) => {
    requestAnimationFrame(() => {
      if (virtual) return;
      const itemEl = popoverRef.current?.querySelector(`[data-index="${index}"]`);
      if (itemEl && typeof itemEl.scrollIntoView === 'function') {
        itemEl.scrollIntoView({ block: 'nearest' });
      }
    });
  }, [virtual]);

  const updateCoords = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Se espaço abaixo for menor que 220px e houver mais espaço acima, inverte para cima
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;

    let left = rect.left;
    const minWidth = viewportWidth < 1024 ? Math.min(viewportWidth - 16, 220) : 160;
    const width = Math.min(viewportWidth - 16, Math.max(rect.width, minWidth));
    if (left + width > viewportWidth - 8) {
      left = Math.max(8, viewportWidth - 8 - width);
    }

    setCoords({
      top: openUp ? undefined : rect.bottom + 4,
      bottom: openUp ? viewportHeight - rect.top + 4 : undefined,
      left,
      width,
      openUp,
    });
  }, []);

  // Atualiza posição e fecha em clique fora ou scroll do modal
  useEffect(() => {
    if (!isOpen) return;

    updateCoords();

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleScroll = (e: Event) => {
      // Se scroll ocorrer dentro do próprio popover, ignora completamente para não interferir no scroll
      const targetNode = e.target as Node | null;
      if (
        popoverRef.current &&
        (popoverRef.current === targetNode || popoverRef.current.contains(targetNode))
      ) {
        return;
      }
      updateCoords();
    };

    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', handleScroll, true);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, updateCoords]);

  // Sincroniza índice destacado e rola até a opção selecionada uma única vez ao abrir
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      const idx = allOptions.findIndex((opt) => opt.value === currentValue);
      const targetIdx = idx >= 0 ? idx : 0;
      setHighlightedIndex(targetIdx);
      scrollItemIntoView(targetIdx);
      searchRef.current?.focus({ preventScroll: true });
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, currentValue, allOptions, scrollItemIntoView]);

  const handleSelectValue = (newValue: string) => {
    if (disabled) return;

    if (value === undefined) {
      setUncontrolledValue(newValue);
    }

    onChange?.({
      target: { value: newValue, name: name || '' },
      currentTarget: { value: newValue, name: name || '' },
    } as unknown as ChangeEvent<HTMLSelectElement>);

    onValueChange?.(newValue);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const openPopover = () => {
    setQuery('');
    setIsOpen(true);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement | HTMLInputElement>) => {
    if (disabled || e.nativeEvent.isComposing) return;
    const isSearchInput = e.currentTarget === searchRef.current;
    const isActivation = e.key === 'Enter' || (!isSearchInput && e.key === ' ');

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || isActivation) {
      e.preventDefault();
      if (!isOpen) {
        openPopover();
        return;
      }
    }

    if (!isOpen) return;
    if (isSearchInput && searching && (isActivation || e.key.startsWith('Arrow'))) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      if (isSearchInput) triggerRef.current?.focus();
      return;
    }

    if (e.key === 'Tab') {
      // O portal fica fora da ordem do formulário. Retoma o Tab a partir do gatilho.
      if (isSearchInput) triggerRef.current?.focus();
      setIsOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      let next = highlightedIndex + 1;
      while (next < visibleOptions.length && visibleOptions[next].disabled) next++;
      if (next < visibleOptions.length) {
        setHighlightedIndex(next);
        scrollItemIntoView(next);
      }
    } else if (e.key === 'ArrowUp') {
      let next = Math.min(highlightedIndex, visibleOptions.length) - 1;
      while (next >= 0 && visibleOptions[next].disabled) next--;
      if (next >= 0) {
        setHighlightedIndex(next);
        scrollItemIntoView(next);
      }
    } else if (isActivation) {
      const opt = visibleOptions[highlightedIndex];
      if (opt && !opt.disabled) handleSelectValue(opt.value);
    } else if (!isSearchInput && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const char = e.key.toLowerCase();
      const matchIdx = allOptions.findIndex(
        (opt, i) => i > highlightedIndex && opt.label.toLowerCase().startsWith(char) && !opt.disabled
      );
      const fallbackIdx =
        matchIdx >= 0
          ? matchIdx
          : allOptions.findIndex((opt) => opt.label.toLowerCase().startsWith(char) && !opt.disabled);
      if (fallbackIdx >= 0) {
        setHighlightedIndex(fallbackIdx);
        scrollItemIntoView(fallbackIdx);
      }
    }
  };

  // Texto exibido no botão gatilho
  const displayText = selectedOption
    ? selectedOption.label
    : placeholder || (allOptions.length > 0 && allOptions[0].value === '' ? allOptions[0].label : 'Selecione...');

  const isPlaceholderSelected = !selectedOption || selectedOption.value === '';

  const sizeClasses = {
    sm: 'control-height-sm px-3 text-sm',
    md: 'control-height px-3 text-sm',
  };

  function renderOption(index: number) {
    const opt = visibleOptions[index];
    const isSelected = opt.value === currentValue;
    const isHighlighted = index === highlightedIndex;
    const isItemPlaceholder = opt.value === '';

    return (
      <button
        key={`${opt.value}-${index}`}
        type="button"
        id={`${listboxId}-option-${index}`}
        aria-posinset={index + 1}
        aria-setsize={visibleOptions.length}
        data-index={index}
        role="option"
        tabIndex={-1}
        aria-selected={isSelected}
        disabled={opt.disabled}
        onClick={() => {
          if (opt.disabled) return;
          handleSelectValue(opt.value);
        }}
        onMouseEnter={() => {
          if (!opt.disabled) setHighlightedIndex(index);
        }}
        className={cn(
          'group flex w-full items-center justify-between rounded-md text-left cursor-pointer select-none transition-colors',
          size === 'sm' ? 'px-2 py-1 text-xs' : 'px-2 py-1 text-sm',
          'max-lg:min-h-11 max-lg:px-3 max-lg:text-sm',
          isSelected
            ? cn('font-medium', valueClassName?.(opt.value) ?? 'bg-primary/15 text-primary')
            : isHighlighted
            ? cn('bg-surface-muted text-fg', valueClassName?.(opt.value))
            : isItemPlaceholder
            ? 'text-fg-subtle italic'
            : cn('hover:brightness-95', valueClassName?.(opt.value) ?? 'text-fg'),
          opt.disabled && 'opacity-40 cursor-not-allowed pointer-events-none'
        )}
      >
        <span className="wrap-anywhere">{opt.label}</span>
        {isSelected && (
          <Check
            className={cn(
              'shrink-0 text-primary ml-2',
              size === 'sm' ? 'size-3.5' : 'size-4'
            )}
            aria-hidden="true"
          />
        )}
      </button>
    );
  }

  return (
    <div className="relative min-w-0 w-full">
      {/* Select nativo mantido oculto mas presente para compatibilidade com formulários e testes */}
      <select
        id={`${selectId}-native`}
        name={name}
        value={currentValue}
        onChange={(e) => {
          if (value === undefined) setUncontrolledValue(e.target.value);
          onChange?.(e);
          onValueChange?.(e.target.value);
        }}
        tabIndex={-1}
        aria-hidden="true"
        required={required}
        disabled={disabled}
        className="sr-only"
        onFocus={() => triggerRef.current?.focus()}
        {...rest}
      >
        {allOptions.length > 80 || explicitOptions ? (
          <option value={currentValue}>{selectedOption?.label}</option>
        ) : children}
      </select>

      {/* Gatilho oficial da plataforma */}
      <button
        ref={triggerRef}
        type="button"
        id={selectId}
        role={searchPlaceholder ? undefined : 'combobox'}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={!searchPlaceholder && isOpen && visibleOptions[highlightedIndex]
          ? `${listboxId}-option-${highlightedIndex}` : undefined}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        title={title ?? displayText}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (isOpen) setIsOpen(false);
          else openPopover();
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          'input-base flex w-full items-center justify-between text-left cursor-pointer select-none',
          sizeClasses[size],
          valueClassName?.(currentValue),
          className
        )}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate mr-2',
            isPlaceholderSelected ? 'text-field-hint font-normal' : cn('font-medium', valueClassName?.(currentValue) ?? 'text-fg')
          )}
        >
          {displayText}
        </span>
        <ChevronDown
          className={cn(
            'shrink-0 text-fg-subtle transition-transform duration-200',
            size === 'sm' ? 'size-3.5' : 'size-4',
            isOpen && 'rotate-180',
            valueIndicatorClassName?.(currentValue) ?? (isOpen && 'text-primary')
          )}
          aria-hidden="true"
        />
      </button>

      {/* Menu Popover Oficial Renderizado em Portal */}
      {popover.render &&
        createPortal(
          <div
            ref={popoverRef}
            data-state={popover.state}
            inert={searchPlaceholder ? !isOpen : undefined}
            style={{
              position: 'fixed',
              top: coords.top !== undefined ? `${coords.top}px` : 'auto',
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : 'auto',
              left: `${coords.left}px`,
              width: `${coords.width}px`,
            }}
            className={cn(
              'z-50 flex max-h-60 max-lg:max-h-[min(20rem,50dvh)] flex-col rounded-lg bg-surface shadow-xl shadow-black/30',
              popover.state === 'open' ? 'animate-popover-in' : 'animate-popover-out pointer-events-none'
            )}
          >
            {searchPlaceholder && (
              <div className="relative mt-1 shrink-0 px-1">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" />
                <input
                  ref={searchRef}
                  type="text"
                  role="combobox"
                  aria-label={searchPlaceholder}
                  aria-expanded={isOpen}
                  aria-autocomplete="list"
                  aria-controls={listboxId}
                  aria-activedescendant={!searching && visibleOptions[highlightedIndex] ? `${listboxId}-option-${highlightedIndex}` : undefined}
                  autoComplete="off"
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setHighlightedIndex(null);
                    scrollItemIntoView(0);
                  }}
                  onKeyDown={handleKeyDown}
                  className="input-base control-height w-full pl-8 text-sm"
                />
              </div>
            )}
            {!searching && visibleOptions.length === 0 && (
              <div role="status" className="px-3 py-2 text-xs text-fg-subtle text-center">
                {normalizedQuery ? 'Nenhuma opção encontrada' : 'Nenhuma opção disponível'}
              </div>
            )}
            <div ref={listRef} aria-busy={searching} id={listboxId} role="listbox" aria-label={ariaLabel || 'Opções'} className="flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain p-1">
              {searching ? <div className="px-3 py-2 text-sm text-fg-muted">Buscando…</div> : virtual ? (
                <Suspense fallback={<div role="status">Carregando opções…</div>}>
                  <VirtualOptions container={listRef} active={highlightedIndex} count={visibleOptions.length} renderOption={renderOption} />
                </Suspense>
              ) : visibleOptions.map((_, index) => renderOption(index))}
            </div>
          </div>,
          // Dentro de um <dialog> modal o popover precisa ficar na mesma camada (top layer).
          triggerRef.current?.closest('dialog') ?? document.body
        )}
    </div>
  );
}
