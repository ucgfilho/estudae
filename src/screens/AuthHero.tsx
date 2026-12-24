import { memo } from 'react';
import { BookOpen, Check, Clock3, Layers3, RotateCw } from 'lucide-react';
import { BnbLogo } from '../components/ui/BnbLogo';

function StudyCyclePreview() {
  return (
    <div className="auth-preview" aria-hidden="true">
      <div className="auth-preview-card">
        <div className="auth-preview-header">
          <span className="auth-preview-icon"><RotateCw size={18} /></span>
          <div>
            <strong>Ciclo de estudos</strong>
            <small>Exemplo de ciclo</small>
          </div>
        </div>
        <div className="auth-preview-progress">
          <span /><span /><span />
        </div>
        <div className="auth-preview-row">
          <span className="auth-preview-check"><Check size={14} /></span>
          Língua Portuguesa
          <small>Concluída</small>
        </div>
        <div className="auth-preview-row auth-preview-current">
          <span className="auth-preview-book"><BookOpen size={14} /></span>
          Raciocínio Lógico
          <small>Próxima</small>
        </div>
        <div className="auth-preview-row">
          <span className="auth-preview-book"><Layers3 size={14} /></span>
          Informática
          <small>Na fila</small>
        </div>
      </div>
      <div className="auth-preview-note">
        <span className="auth-preview-icon"><Clock3 size={17} /></span>
        <div>
          <small>Próxima sessão</small>
          <strong>30 min de estudo</strong>
        </div>
      </div>
    </div>
  );
}

export const AuthHero = memo(function AuthHero() {
  return (
    <div className="auth-hero">
      <div className="auth-hero-content">
        <div className="auth-brand">
          <span aria-hidden="true"><BnbLogo className="size-11 rounded-xl" /></span>
          estudaê
        </div>

        <div className="auth-pitch">
          <p className="auth-eyebrow">Planejamento para concursos</p>
          <p className="auth-display">Transforme seu edital em um <span>ciclo de estudos.</span></p>
          <p className="auth-description">
            Transforme os tópicos do seu edital em sessões sequenciais de estudo e acompanhe
            cada concurso no seu próprio painel.
          </p>
        </div>

        <StudyCyclePreview />
      </div>
    </div>
  );
});
