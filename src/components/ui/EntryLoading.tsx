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
      <BnbLogo className="entry-logo size-28 sm:size-36" />
      <span className="sr-only">Carregando ambiente de estudos do estudaê...</span>
    </div>
  );
}
