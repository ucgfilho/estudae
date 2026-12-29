import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Bold, Code, Italic, List, ListOrdered, Quote, Strikethrough, Underline, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { IconButton } from './Button';

/*
 * Formatação leve (estilo Markdown) para textos como o diagnóstico de erros:
 *   **negrito**  *itálico*  ++sublinhado++  ~~tachado~~  `código`
 *   - lista, 1. lista numerada, > citação
 * Os dados permanecem salvos nesse formato leve, mas o editor exibe e edita
 * o conteúdo já formatado (WYSIWYG).
 */

// ---------- Renderização ----------

const INLINE_RE = /(\*\*[^*\n]+?\*\*|\+\+[^+\n]+?\+\+|~~[^~\n]+?~~|`[^`\n]+?`|\*[^*\n]+?\*)/g;

function renderInline(text: string): ReactNode[] {
  return text.split(INLINE_RE).map((part, i) => {
    if (part.length > 3 && part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{renderInline(part.slice(2, -2))}</strong>;
    if (part.length > 3 && part.startsWith('++') && part.endsWith('++')) return <u key={i}>{renderInline(part.slice(2, -2))}</u>;
    if (part.length > 3 && part.startsWith('~~') && part.endsWith('~~')) return <s key={i}>{renderInline(part.slice(2, -2))}</s>;
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`'))
      return (
        <code key={i} className="rounded bg-surface-muted px-1 py-1 text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{renderInline(part.slice(1, -1))}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

type Block =
  | { type: 'p'; lines: string[] }
  | { type: 'ul' | 'ol'; items: string[] }
  | { type: 'quote'; lines: string[] };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const ul = line.match(/^\s*[-•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const q = line.match(/^\s*>\s?(.*)$/);
    const last = blocks[blocks.length - 1];
    if (ul) {
      if (last?.type === 'ul') last.items.push(ul[1]);
      else blocks.push({ type: 'ul', items: [ul[1]] });
    } else if (ol) {
      if (last?.type === 'ol') last.items.push(ol[1]);
      else blocks.push({ type: 'ol', items: [ol[1]] });
    } else if (q) {
      if (last?.type === 'quote') last.lines.push(q[1]);
      else blocks.push({ type: 'quote', lines: [q[1]] });
    } else if (line.trim() === '') {
      blocks.push({ type: 'p', lines: [] }); // separador de parágrafo
    } else if (last?.type === 'p' && last.lines.length > 0) {
      last.lines.push(line);
    } else {
      blocks.push({ type: 'p', lines: [line] });
    }
  }
  return blocks.filter((b) => b.type !== 'p' || b.lines.length > 0);
}

/** Exibe o texto formatado, preservando a organização escrita pelo usuário. */
export function FormattedText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('space-y-1 leading-relaxed break-words', className)}>
      {parseBlocks(text).map((b, i) => {
        if (b.type === 'ul' || b.type === 'ol') {
          const Tag = b.type;
          return (
            <Tag key={i} className={cn('space-y-1 pl-4', b.type === 'ul' ? 'list-disc' : 'list-decimal')}>
              {b.items.map((it, j) => (
                <li key={j}>{renderInline(it)}</li>
              ))}
            </Tag>
          );
        }
        if (b.type === 'quote') {
          return (
            <blockquote key={i} className="rounded-md bg-surface-muted px-3 py-1 text-fg-muted italic">
              {b.lines.map((l, j) => (
                <div key={j}>{renderInline(l)}</div>
              ))}
            </blockquote>
          );
        }
        if (b.type !== 'p') return null;
        return (
          <p key={i}>
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {renderInline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

// ---------- Conversão Markdown <-> HTML ----------

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInlineHtml(text: string): string {
  return text
    .split(INLINE_RE)
    .map((part) => {
      if (part.length > 3 && part.startsWith('**') && part.endsWith('**')) return `<strong>${renderInlineHtml(part.slice(2, -2))}</strong>`;
      if (part.length > 3 && part.startsWith('++') && part.endsWith('++')) return `<u>${renderInlineHtml(part.slice(2, -2))}</u>`;
      if (part.length > 3 && part.startsWith('~~') && part.endsWith('~~')) return `<s>${renderInlineHtml(part.slice(2, -2))}</s>`;
      if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return `<em>${renderInlineHtml(part.slice(1, -1))}</em>`;
      return escapeHtml(part);
    })
    .join('');
}

function markdownToHtml(text: string): string {
  if (!text.trim()) return '';
  return parseBlocks(text)
    .map((b) => {
      if (b.type === 'ul' || b.type === 'ol') {
        const items = b.items.map((it) => `<li>${renderInlineHtml(it) || '<br>'}</li>`).join('');
        return `<${b.type}>${items}</${b.type}>`;
      }
      if (b.type === 'quote') {
        const lines = b.lines.map((l) => `<div>${renderInlineHtml(l) || '<br>'}</div>`).join('');
        return `<blockquote>${lines}</blockquote>`;
      }
      if (b.type !== 'p') return '';
      return `<p>${b.lines.map((l) => renderInlineHtml(l)).join('<br>')}</p>`;
    })
    .join('');
}

function wrapMarker(marker: string, inner: string): string {
  if (!inner || /^\s+$/.test(inner)) return inner;
  const match = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return inner;
  const [, lead, core, trail] = match;
  if (!core) return inner;
  const wrapped = core
    .split('\n')
    .map((line) => (line ? `${marker}${line}${marker}` : ''))
    .join('\n');
  return `${lead}${wrapped}${trail}`;
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.nodeValue ?? '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName;
  if (tag === 'BR') return '\n';

  const children = Array.from(el.childNodes).map(serializeInline).join('');
  if (tag === 'STRONG' || tag === 'B') return wrapMarker('**', children);
  if (tag === 'EM' || tag === 'I') return wrapMarker('*', children);
  if (tag === 'U') return wrapMarker('++', children);
  if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') return wrapMarker('~~', children);
  if (tag === 'CODE') return wrapMarker('`', children);

  let out = children;
  const fw = el.style.fontWeight;
  if (fw === 'bold' || Number(fw) >= 600) out = wrapMarker('**', out);
  if (el.style.fontStyle === 'italic') out = wrapMarker('*', out);
  const td = el.style.textDecorationLine || el.style.textDecoration;
  if (td.includes('underline')) out = wrapMarker('++', out);
  if (td.includes('line-through')) out = wrapMarker('~~', out);
  return out;
}

function trimSentinelBr(el: HTMLElement, serialized: string): string {
  if (el.lastChild?.nodeName === 'BR' && serialized.endsWith('\n')) {
    return serialized.slice(0, -1);
  }
  return serialized;
}

type SerializedBlock = { kind: 'p' | 'ul' | 'ol' | 'quote' | 'empty'; text: string };

const BLOCK_TAGS = new Set(['P', 'DIV', 'UL', 'OL', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

function serializeElementBlocks(el: HTMLElement): SerializedBlock[] {
  const tag = el.tagName;
  if (tag === 'UL' || tag === 'OL') {
    const items: string[] = [];
    for (const child of Array.from(el.children)) {
      if (child.tagName === 'LI') {
        const text = trimSentinelBr(child as HTMLElement, Array.from(child.childNodes).map(serializeInline).join(''));
        items.push(tag === 'UL' ? `- ${text}` : `${items.length + 1}. ${text}`);
      }
    }
    return items.length ? [{ kind: tag === 'UL' ? 'ul' : 'ol', text: items.join('\n') }] : [];
  }
  if (tag === 'BLOCKQUOTE') {
    const subBlocks = collectBlocks(el);
    const lines = (subBlocks.length ? subBlocks.flatMap((b) => b.text.split('\n')) : ['']).map((l) => (l ? `> ${l}` : '>'));
    return [{ kind: 'quote', text: lines.join('\n') }];
  }
  if (Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName))) {
    return collectBlocks(el);
  }
  const text = trimSentinelBr(el, Array.from(el.childNodes).map(serializeInline).join(''));
  if (!text.replace(/\n/g, '').trim() && text.length === 0) return [{ kind: 'empty', text: '' }];
  return [{ kind: 'p', text }];
}

function collectBlocks(container: Node): SerializedBlock[] {
  const blocks: SerializedBlock[] = [];
  let inlineBuf = '';

  const flushInline = () => {
    if (!inlineBuf) return;
    const cleaned = inlineBuf.endsWith('\n') && inlineBuf.trim() === '' ? '' : inlineBuf;
    if (cleaned) blocks.push({ kind: 'p', text: cleaned });
    inlineBuf = '';
  };

  for (const child of Array.from(container.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((child as HTMLElement).tagName)) {
      flushInline();
      blocks.push(...serializeElementBlocks(child as HTMLElement));
    } else {
      inlineBuf += serializeInline(child);
    }
  }
  flushInline();
  return blocks;
}

function htmlToMarkdown(root: HTMLElement): string {
  const blocks = collectBlocks(root);
  while (blocks.length && blocks[0].kind === 'empty') blocks.shift();
  while (blocks.length && blocks[blocks.length - 1].kind === 'empty') blocks.pop();
  if (!blocks.length) return '';

  let out = '';
  let prevKind: SerializedBlock['kind'] | null = null;
  for (const block of blocks) {
    if (block.kind === 'empty') {
      prevKind = 'empty';
      continue;
    }
    if (out) {
      out += prevKind === 'empty' || (prevKind === 'p' && block.kind === 'p') ? '\n\n' : '\n';
    }
    out += block.text;
    prevKind = block.kind;
  }
  return out;
}

// ---------- Editor ----------

interface RichTextEditorProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  required?: boolean;
}

interface Tool {
  key: string;
  label: string;
  shortcut?: string;
  icon: LucideIcon;
  tag: string;
  execCmd?: string;
}

const TOOLS: Tool[] = [
  { key: 'bold', label: 'Negrito', shortcut: 'Ctrl+B', icon: Bold, tag: 'STRONG', execCmd: 'bold' },
  { key: 'italic', label: 'Itálico', shortcut: 'Ctrl+I', icon: Italic, tag: 'EM', execCmd: 'italic' },
  { key: 'underline', label: 'Sublinhado', shortcut: 'Ctrl+U', icon: Underline, tag: 'U', execCmd: 'underline' },
  { key: 'strike', label: 'Tachado', shortcut: 'Ctrl+Shift+X', icon: Strikethrough, tag: 'S', execCmd: 'strikeThrough' },
  { key: 'code', label: 'Código', shortcut: 'Ctrl+E', icon: Code, tag: 'CODE' },
  { key: 'ul', label: 'Lista com marcadores', shortcut: 'Ctrl+Shift+8', icon: List, tag: 'UL', execCmd: 'insertUnorderedList' },
  { key: 'ol', label: 'Lista numerada', shortcut: 'Ctrl+Shift+7', icon: ListOrdered, tag: 'OL', execCmd: 'insertOrderedList' },
  { key: 'quote', label: 'Citação', shortcut: 'Ctrl+Shift+9', icon: Quote, tag: 'BLOCKQUOTE' },
];

const INLINE_TAG_ALIASES: Record<string, string[]> = {
  STRONG: ['STRONG', 'B'],
  EM: ['EM', 'I'],
  U: ['U'],
  S: ['S', 'DEL', 'STRIKE'],
  CODE: ['CODE'],
};

function findAncestorTag(node: Node | null, root: HTMLElement, tags: string[]): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur.nodeType === Node.ELEMENT_NODE && tags.includes((cur as HTMLElement).tagName)) {
      return cur as HTMLElement;
    }
    cur = cur.parentNode;
  }
  return null;
}

function unwrapElement(el: HTMLElement) {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
}

function toggleInlineRange(root: HTMLElement, tagName: string) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return;

  const aliases = INLINE_TAG_ALIASES[tagName] ?? [tagName];
  const existing = findAncestorTag(range.commonAncestorContainer, root, aliases);
  if (existing && (range.collapsed || existing.textContent === range.toString())) {
    const bookmark = document.createRange();
    bookmark.selectNodeContents(existing);
    unwrapElement(existing);
    sel.removeAllRanges();
    sel.addRange(bookmark);
    return;
  }

  if (range.collapsed) return;
  const wrapper = document.createElement(tagName.toLowerCase());
  wrapper.appendChild(range.extractContents());
  range.insertNode(wrapper);
  const nextRange = document.createRange();
  nextRange.selectNodeContents(wrapper);
  sel.removeAllRanges();
  sel.addRange(nextRange);
}

function toggleBlockquote(root: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return;

  const existingQuote = findAncestorTag(range.commonAncestorContainer, root, ['BLOCKQUOTE']);
  if (existingQuote) {
    const frag = document.createDocumentFragment();
    const children = Array.from(existingQuote.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE && ['DIV', 'P'].includes((child as HTMLElement).tagName)) {
        const p = document.createElement('p');
        while (child.firstChild) p.appendChild(child.firstChild);
        frag.appendChild(p);
      } else {
        const p = document.createElement('p');
        p.appendChild(child);
        frag.appendChild(p);
      }
    }
    const parent = existingQuote.parentNode;
    if (parent) {
      const firstInserted = frag.firstChild;
      parent.replaceChild(frag, existingQuote);
      if (firstInserted) {
        const r = document.createRange();
        r.selectNodeContents(firstInserted);
        r.collapse(false);
        sel.removeAllRanges();
        sel.addRange(r);
      }
    }
    return;
  }

  const block = findAncestorTag(range.startContainer, root, ['P', 'DIV', 'LI']);
  const quote = document.createElement('blockquote');
  if (block && block !== root && block.parentNode) {
    const div = document.createElement('div');
    while (block.firstChild) div.appendChild(block.firstChild);
    if (!div.firstChild) div.appendChild(document.createElement('br'));
    quote.appendChild(div);
    block.parentNode.replaceChild(quote, block);
    const r = document.createRange();
    r.selectNodeContents(div);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
    return;
  }

  const div = document.createElement('div');
  if (!range.collapsed) {
    div.appendChild(range.extractContents());
  } else {
    while (root.firstChild) div.appendChild(root.firstChild);
  }
  if (!div.firstChild) div.appendChild(document.createElement('br'));
  quote.appendChild(div);
  range.insertNode(quote);
  const r = document.createRange();
  r.selectNodeContents(div);
  r.collapse(false);
  sel.removeAllRanges();
  sel.addRange(r);
}

/** Editor visual formatado (WYSIWYG) com barra de ferramentas, atalhos e persistência em Markdown leve. */
export function RichTextEditor({
  value,
  onChange,
  className,
  rows = 6,
  placeholder,
  disabled = false,
  required,
  ...rest
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [activeTools, setActiveTools] = useState<Set<string>>(() => new Set());

  const syncEmptyAttr = useCallback((el: HTMLDivElement, md: string) => {
    if (md.length === 0) el.dataset.empty = 'true';
    else delete el.dataset.empty;
  }, []);

  const refreshActiveTools = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      setActiveTools((prev) => (prev.size ? new Set() : prev));
      return;
    }
    savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    const next = new Set<string>();
    for (const t of TOOLS) {
      const tags = INLINE_TAG_ALIASES[t.tag] ?? [t.tag];
      if (findAncestorTag(sel.anchorNode, el, tags)) next.add(t.key);
    }
    setActiveTools(next);
  }, []);

  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmittedRef.current) {
      syncEmptyAttr(el, value);
      return;
    }
    el.innerHTML = markdownToHtml(value);
    lastEmittedRef.current = value;
    savedRangeRef.current = null;
    syncEmptyAttr(el, value);
  }, [value, syncEmptyAttr]);

  useEffect(() => {
    const onSelectionChange = () => refreshActiveTools();
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [refreshActiveTools]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const md = htmlToMarkdown(el);
    lastEmittedRef.current = md;
    syncEmptyAttr(el, md);
    onChange(md);
    refreshActiveTools();
  }, [onChange, refreshActiveTools, syncEmptyAttr]);

  const ensureSelectionInside = useCallback((el: HTMLDivElement) => {
    const sel = window.getSelection();
    if (!sel) return;
    if (sel.rangeCount > 0 && el.contains(sel.anchorNode)) return;
    if (savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }, []);

  const apply = (tool: Tool) => {
    const el = editorRef.current;
    if (!el || disabled) return;
    const sel = window.getSelection();
    const activeRange =
      sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)
        ? sel.getRangeAt(0).cloneRange()
        : savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)
          ? savedRangeRef.current.cloneRange()
          : null;
    el.focus();
    if (activeRange && sel) {
      sel.removeAllRanges();
      sel.addRange(activeRange);
    } else {
      ensureSelectionInside(el);
    }

    if (tool.key === 'quote') {
      toggleBlockquote(el);
      emitChange();
      return;
    }

    if (tool.key === 'code') {
      toggleInlineRange(el, 'CODE');
      emitChange();
      return;
    }

    const canExec = typeof document.execCommand === 'function';
    let executed = false;
    if (tool.execCmd && canExec) {
      try {
        executed = document.execCommand(tool.execCmd, false);
      } catch {
        executed = false;
      }
    }

    if (!executed) {
      if (tool.key === 'ul' || tool.key === 'ol') {
        const list = document.createElement(tool.key);
        const li = document.createElement('li');
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed) {
          li.appendChild(sel.getRangeAt(0).extractContents());
        } else {
          li.appendChild(document.createElement('br'));
        }
        list.appendChild(li);
        if (sel && sel.rangeCount > 0) sel.getRangeAt(0).insertNode(list);
        else el.appendChild(list);
      } else {
        toggleInlineRange(el, tool.tag);
      }
    }

    emitChange();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    let key: string | undefined;
    if (!e.shiftKey) key = { b: 'bold', i: 'italic', u: 'underline', e: 'code' }[k];
    else key = { x: 'strike', '8': 'ul', '*': 'ul', '7': 'ol', '&': 'ol', '9': 'quote', '(': 'quote' }[k];
    const tool = TOOLS.find((t) => t.key === key);
    if (!tool) return;
    e.preventDefault();
    apply(tool);
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const el = editorRef.current;
    if (!el || disabled) return;
    const plain = e.clipboardData?.getData('text/plain');
    if (plain === undefined) return;
    e.preventDefault();
    ensureSelectionInside(el);

    const normalized = plain.replace(/\r\n/g, '\n');
    const html = markdownToHtml(normalized);
    if (typeof document.execCommand === 'function') {
      try {
        if (html) {
          document.execCommand('insertHTML', false, html);
          emitChange();
          return;
        }
      } catch {
        // segue para inserção via Range
      }
    }

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      if (html) {
        const template = document.createElement('template');
        template.innerHTML = html;
        const last = template.content.lastChild;
        range.insertNode(template.content);
        if (last) {
          const next = document.createRange();
          next.setStartAfter(last);
          next.collapse(true);
          sel.removeAllRanges();
          sel.addRange(next);
        }
      } else {
        const textNode = document.createTextNode(normalized);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
      }
    }
    emitChange();
  };

  return (
    <div className="field-feedback min-w-0 rounded-lg" aria-invalid={rest['aria-invalid']}>
      <div role="toolbar" aria-label="Formatação de texto" className="flex flex-wrap items-center gap-1 rounded-t-lg bg-surface-muted p-1">
        {TOOLS.map((t) => {
          const active = activeTools.has(t.key);
          return (
            <IconButton
              key={t.key}
              size="sm"
              label={t.label}
              aria-pressed={active}
              className={active ? 'bg-primary-soft text-primary' : undefined}
              icon={<t.icon className="size-4" aria-hidden />}
              title={t.shortcut ? `${t.label} (${t.shortcut})` : t.label}
              // evita que o editor perca a seleção ao clicar no botão
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => apply(t)}
            />
          );
        })}
      </div>
      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-required={required || undefined}
        aria-placeholder={placeholder}
        contentEditable={!disabled}
        suppressContentEditableWarning
        {...(placeholder ? ({ placeholder } as HTMLAttributes<HTMLDivElement>) : {})}
        data-empty={value.length === 0 ? 'true' : undefined}
        onInput={emitChange}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        style={{ minHeight: `${rows * 1.35 + 1}rem` }}
        className={cn(
          'rich-editor-content block w-full max-h-[45vh] overflow-y-auto resize-y bg-transparent px-3 py-2 text-sm text-fg leading-relaxed break-words',
          className,
        )}
        {...rest}
      />
    </div>
  );
}
