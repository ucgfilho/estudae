import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { BnbLogo } from '../components/ui/BnbLogo';
import { ContestBackgroundGlow } from '../components/ui/EntryLoading';
import './AuthScreen.css';

interface AuthLayoutProps {
  children: ReactNode;
  wide?: boolean;
  themeControl?: ReactNode;
}

export function AuthLayout({ children, wide = false, themeControl }: AuthLayoutProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content || typeof ResizeObserver === 'undefined') return;

    // Mede o conteúdo natural, sem realimentar a altura animada do contêiner.
    const resize = () => {
      const height = content.offsetHeight;
      if (height > 0) viewport.style.setProperty('--auth-content-height', `${height}px`);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="auth-screen contest-selector-screen relative isolate overflow-hidden text-fg" data-contest-step={wide}>
      <ContestBackgroundGlow />
      <div className="auth-access-inner">
        <header className="auth-header">
          <div className="auth-brand">
            <span aria-hidden="true"><BnbLogo className="size-8" /></span>
            <span>estudaê</span>
          </div>
          <div className="auth-theme-control">{themeControl}</div>
        </header>
        <div ref={viewportRef} className="auth-content-viewport">
          <div ref={contentRef} className="auth-content">{children}</div>
        </div>
      </div>
    </main>
  );
}
