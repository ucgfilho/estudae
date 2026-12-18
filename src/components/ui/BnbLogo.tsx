import { useId } from 'react';
import { cn } from '../../lib/utils';

interface BnbLogoProps {
  className?: string;
  size?: number;
}

/**
 * Logomarca oficial da plataforma "estudaê" mantendo a paleta de cores característica:
 * - Fundo Azul (#1E40AF)
 * - Moldura e Acento Circunflexo (^) Âmbar (#D97706)
 * - Livro aberto estilizado em Branco (#FFFFFF) simbolizando qualquer edital e aprovação
 */
export function BnbLogo({ className = 'size-8', size }: BnbLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width={size}
      height={size}
      aria-label="estudaê"
      role="img"
    >
      <rect width="64" height="64" rx="14" fill="#1E40AF" />
      <rect x="5.5" y="5.5" width="53" height="53" rx="11" stroke="#D97706" strokeWidth={3.5} />
      {/* Acento circunflexo (^) do "estudaê" / Seta de aprovação */}
      <path
        d="M20 24 L32 14 L44 24 L40.5 27.5 L32 20.5 L23.5 27.5 Z"
        fill="#D97706"
      />
      <circle cx="32" cy="25.5" r="2.6" fill="#FFFFFF" />
      {/* Livro aberto estilizado (Edital Verticalizado / Estudos) */}
      <path
        d="M15 31 C21 31 27 33 30.5 36.5 L30.5 48.5 C27 45.5 21 43.8 15 43.8 Z"
        fill="#FFFFFF"
      />
      <path
        d="M49 31 C43 31 37 33 33.5 36.5 L33.5 48.5 C37 45.5 43 43.8 49 43.8 Z"
        fill="#FFFFFF"
      />
      <path
        d="M18 47.5 C23 47.5 28 49 32 51.5 C36 49 41 47.5 46 47.5"
        stroke="#D97706"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Versão animada da logomarca oficial para telas de carregamento:
 * coreografa individualmente a moldura âmbar, páginas esquerda/direita do livro,
 * berço curvo inferior, ponto focal e acento circunflexo (^).
 */
export function AnimatedBnbLogo({ className = 'size-20 sm:size-24', size }: BnbLogoProps) {
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('estudae-loader-svg select-none', className)}
      width={size}
      height={size}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="64" height="64" rx="14" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" rx="14" fill="#1E40AF" />
        <rect
          className="estudae-logo-sheen"
          x="-24"
          y="-8"
          width="22"
          height="80"
          fill="#FFFFFF"
          fillOpacity={0.14}
        />
      </g>

      {/* Trilha base + traçado vivo da moldura âmbar */}
      <rect
        x="5.5"
        y="5.5"
        width="53"
        height="53"
        rx="11"
        stroke="#D97706"
        strokeOpacity={0.28}
        strokeWidth={3.5}
      />
      <rect
        className="estudae-logo-frame"
        x="5.5"
        y="5.5"
        width="53"
        height="53"
        rx="11"
        pathLength={100}
        stroke="#F59E0B"
        strokeWidth={3.5}
        strokeLinecap="round"
      />

      {/* Acento circunflexo (^) com micro-antecipação e impulso ascendente */}
      <path
        className="estudae-logo-caret"
        d="M20 24 L32 14 L44 24 L40.5 27.5 L32 20.5 L23.5 27.5 Z"
        fill="#D97706"
      />

      {/* Ponto focal branco emergindo da lombada */}
      <circle className="estudae-logo-dot" cx="32" cy="25.5" r="2.6" fill="#FFFFFF" />

      {/* Páginas esquerda e direita abrindo a partir da lombada central */}
      <path
        className="estudae-logo-page-left"
        d="M15 31 C21 31 27 33 30.5 36.5 L30.5 48.5 C27 45.5 21 43.8 15 43.8 Z"
        fill="#FFFFFF"
      />
      <path
        className="estudae-logo-page-right"
        d="M49 31 C43 31 37 33 33.5 36.5 L33.5 48.5 C37 45.5 43 43.8 49 43.8 Z"
        fill="#FFFFFF"
      />

      {/* Base curva âmbar sustentando a abertura das páginas */}
      <path
        d="M18 47.5 C23 47.5 28 49 32 51.5 C36 49 41 47.5 46 47.5"
        stroke="#D97706"
        strokeOpacity={0.3}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path
        className="estudae-logo-cradle"
        d="M18 47.5 C23 47.5 28 49 32 51.5 C36 49 41 47.5 46 47.5"
        pathLength={100}
        stroke="#F59E0B"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </svg>
  );
}

export const EstudaeLogo = BnbLogo;
