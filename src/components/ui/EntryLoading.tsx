import { BnbLogo } from './BnbLogo';

export function ContestBackgroundGlow() {
  return <>
    <div className="contest-selector-glow contest-selector-glow-primary" aria-hidden="true" />
    <div className="contest-selector-glow contest-selector-glow-secondary" aria-hidden="true" />
  </>;
}

export function EntryLoading() {
  return (
    <div role="status" className="contest-selector-screen fixed inset-0 z-50 isolate grid place-items-center overflow-hidden bg-canvas">
      <ContestBackgroundGlow />
      <div className="grid justify-items-center gap-5">
        <BnbLogo className="entry-logo size-28 sm:size-36" />
        <div aria-hidden="true" className="h-3 w-48 rounded-full bg-fg/10 motion-safe:animate-pulse" />
      </div>
      <span className="sr-only">Carregando ambiente de estudos do estudaê...</span>
    </div>
  );
}
