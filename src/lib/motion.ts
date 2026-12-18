interface PointerOrigin {
  x: number;
  y: number;
  at: number;
}

let lastOrigin: PointerOrigin | null = null;
let trackingAttached = false;

function recordPointer(e: PointerEvent) {
  if (e.clientX === 0 && e.clientY === 0) return;
  lastOrigin = { x: e.clientX, y: e.clientY, at: Date.now() };
}

/** Inicia o rastreamento global do último ponto de toque/clique para animações origin-aware. */
export function ensurePointerOriginTracking(): void {
  if (trackingAttached || typeof document === 'undefined') return;
  trackingAttached = true;
  document.addEventListener('pointerdown', recordPointer, { capture: true, passive: true });
}

if (typeof document !== 'undefined') {
  ensurePointerOriginTracking();
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getRecentPointerOrigin(maxAgeMs = 800): { x: number; y: number } | null {
  if (!lastOrigin) return null;
  if (Date.now() - lastOrigin.at > maxAgeMs) return null;
  return { x: lastOrigin.x, y: lastOrigin.y };
}

/**
 * Calcula o `transform-origin` de um `<dialog>` a partir do ponto de clique
 * recente (desktop) ou da borda inferior (bottom sheet mobile).
 */
export function computeDialogOrigin(dialog: HTMLElement | null): string {
  if (typeof window === 'undefined') return 'center center';
  if (window.innerWidth < 640) return 'center bottom';
  const origin = getRecentPointerOrigin();
  if (!origin || !dialog) return 'center center';

  const rect = dialog.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return 'center center';

  const rawX = origin.x - rect.left;
  const rawY = origin.y - rect.top;
  const clampedX = Math.max(-48, Math.min(rect.width + 48, rawX));
  const clampedY = Math.max(-48, Math.min(rect.height + 48, rawY));
  return `${Math.round(clampedX)}px ${Math.round(clampedY)}px`;
}

/**
 * Calcula o `transform-origin` de um popover posicionado via `fixed` em
 * relação ao centro horizontal do gatilho e à direção de abertura.
 */
export function computePopoverOrigin(
  triggerRect: DOMRect,
  popoverLeft: number,
  popoverWidth: number,
  openUp: boolean,
): string {
  const triggerCenterX = triggerRect.left + triggerRect.width / 2;
  const relX = Math.max(12, Math.min(popoverWidth - 12, triggerCenterX - popoverLeft));
  return `${Math.round(relX)}px ${openUp ? '100%' : '0%'}`;
}

/** Copia texto para a área de transferência com fallback compatível. */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback abaixo
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
