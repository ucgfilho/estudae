import type { ReactNode } from 'react';
import { BnbLogo } from '../ui/BnbLogo';
import './PdfDocument.css';

interface PdfDocumentProps {
  title: string;
  subtitle: string;
  metadata: ReactNode;
  children: ReactNode;
}

/** Identidade, tipografia e paginação compartilhadas por todos os PDFs do estudaê. */
export function PdfDocument({ title, subtitle, metadata, children }: PdfDocumentProps) {
  return (
    <article className="pdf-document" aria-label={title}>
      <header className="pdf-header">
        <div className="pdf-brand"><BnbLogo size={34} /><span>estudaê</span></div>
        <h1>{title}</h1>
        <p className="pdf-subtitle">{subtitle}</p>
        <div className="pdf-metadata">{metadata}</div>
      </header>
      {children}
    </article>
  );
}

export function PdfSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="pdf-section">
    <header className="pdf-section-heading"><h2>{title}</h2>{description && <p>{description}</p>}</header>
    {children}
  </section>;
}

export function PdfMetric({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return <div className="pdf-metric"><div className="pdf-metric-label">{label}</div><strong>{value}</strong>{detail && <p>{detail}</p>}</div>;
}

export function PdfBar({ value, color = 'blue' }: { value: number | null; color?: 'blue' | 'green' | 'red' }) {
  return <div className="pdf-bar" aria-hidden="true"><span className={`pdf-fill-${color}`} style={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%` }} /></div>;
}

export function PdfEmpty({ children }: { children: ReactNode }) {
  return <p className="pdf-empty">{children}</p>;
}
