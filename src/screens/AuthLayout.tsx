import type { ReactNode } from 'react';
import { BnbLogo } from '../components/ui/BnbLogo';
import { ContestBackgroundGlow } from '../components/ui/EntryLoading';
import './AuthScreen.css';

interface AuthLayoutProps {
  children: ReactNode;
  wide?: boolean;
  themeControl?: ReactNode;
}

export function AuthLayout({ children, wide = false, themeControl }: AuthLayoutProps) {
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
        {children}
      </div>
    </main>
  );
}
