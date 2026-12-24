import { createPortal } from 'react-dom';

const block = 'rounded-xl bg-fg/8';

export function ScreenLoading() {
  return createPortal(
    <div role="status" aria-label="Carregando tela" className="fixed inset-0 z-[70] overflow-hidden bg-canvas text-fg">
      <div aria-hidden="true" className="grid h-full grid-rows-[auto_1fr_2fr] gap-3 p-4 motion-safe:animate-pulse sm:gap-5 sm:p-8">
        <div className="space-y-3 self-start">
          <div className={`h-7 w-2/5 sm:max-w-sm ${block}`} />
          <div className={`h-3 w-3/5 sm:max-w-lg ${block}`} />
        </div>
        <div className="grid min-h-0 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
          <div className={block} />
          <div className={block} />
          <div className={`hidden sm:block ${block}`} />
        </div>
        <div className="grid min-h-0 gap-3 lg:grid-cols-[2fr_1fr] lg:gap-5">
          <div className={`flex min-h-0 flex-col gap-4 p-4 sm:p-6 ${block}`}>
            <div className="h-4 w-2/5 rounded-full bg-fg/8" />
            <div className="min-h-0 flex-1 rounded-lg bg-fg/5" />
          </div>
          <div className={`hidden lg:block ${block}`} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
