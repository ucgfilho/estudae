import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { AuthContestStep } from './AuthContestStep';
import { Button, IconButton } from '../components/ui/Button';
import { Alert } from '../components/ui/Display';
import { Field, Input, InputWithIcon } from '../components/ui/Form';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { getLocalSessionId, loginWithCredentials, registerUserAccount } from '../services/auth';
import { createAndActivateContest, type CreateContestInput } from '../services/contests';
import { errorMessage } from '../lib/utils';

interface AuthScreenProps {
  onRegistrationPending: (pending: boolean) => void;
  onAuthenticated: (mode: 'login' | 'register') => void;
}

const modes = [
  { id: 'login', label: 'Já tenho conta' },
  { id: 'register', label: 'Cadastrar conta' },
] as const;

function RegistrationFields({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <fieldset className="auth-reveal" data-open={open} disabled={!open} inert={!open} aria-hidden={!open || undefined}>
      <div className="auth-reveal-content">{children}</div>
    </fieldset>
  );
}

export function AuthScreen({ onRegistrationPending, onAuthenticated }: AuthScreenProps) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const previousStep = useRef<'account' | 'contest'>('account');
  const [step, setStep] = useState<'account' | 'contest'>('account');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [contest, setContest] = useState<CreateContestInput>({ templateId: '' });
  const [registeredSessionId, setRegisteredSessionId] = useState<string | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isRegister = mode === 'register';
  const choosingContest = step === 'contest';

  useEffect(() => {
    if (step !== previousStep.current) {
      previousStep.current = step;
      heading.current?.focus();
    }
  }, [step]);

  function changeMode(next: typeof mode) {
    if (loading || next === mode) return;
    setMode(next);
    setPasswordVisible(false);
    setError(null);
  }

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || loading) return;
    event.preventDefault();
    const next = event.key === 'Home' || (event.key !== 'End' && isRegister) ? 'login' : 'register';
    changeMode(next);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${next}"]`)?.focus();
  }

  async function handleAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    if (isRegister) {
      if (name.trim().length < 2) {
        setError('Digite seu nome completo.');
        return;
      }
      if (password !== confirmPassword) {
        setError('As senhas digitadas não conferem.');
        return;
      }
      setPasswordVisible(false);
      setStep('contest');
      return;
    }

    setLoading(true);
    try {
      await loginWithCredentials({ email, password });
      onAuthenticated('login');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleContest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || readingFile || !contest.templateId) return;
    if (contest.templateId === 'custom' && !contest.customName?.trim()) {
      setError('Digite o nome do concurso.');
      return;
    }

    setError(null);
    setLoading(true);
    onRegistrationPending(true);
    try {
      if (!registeredSessionId || registeredSessionId !== getLocalSessionId()) {
        const session = await (registeredSessionId ? loginWithCredentials({ email, password }) : registerUserAccount({ name, email, password }));
        setRegisteredSessionId(session.sessionId);
      }
      await createAndActivateContest(contest, { isInitialRegistration: true });
      onAuthenticated('register');
    } catch (err) {
      if (!getLocalSessionId()) onRegistrationPending(false);
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout wide={choosingContest} themeControl={<ThemeToggle />}>
      <div className="auth-intro">
        <div className="auth-reveal" data-open={isRegister} aria-hidden={!isRegister || undefined}>
          <div className="auth-reveal-content">
            <p key={step} className="auth-step">
              {choosingContest ? 'Etapa 2 de 2 · Concurso' : 'Etapa 1 de 2 · Seus dados'}
            </p>
          </div>
        </div>
        <h1 ref={heading} tabIndex={-1}>
          <span key={`${mode}-${step}`} className="auth-mode-title">
            {choosingContest ? 'Escolha seu concurso' : isRegister ? 'Crie sua conta' : 'Acesse sua conta'}
          </span>
        </h1>
        {choosingContest && <p className="auth-step-description">Escolha no catálogo ou cadastre seu próprio concurso.</p>}
      </div>

      <div key={step} className="auth-stage" data-stage={step}>
        {choosingContest ? (
          <form onSubmit={handleContest} className="auth-form">
            <AuthContestStep value={contest} onChange={setContest} onReadingFileChange={setReadingFile} disabled={loading || readingFile} />
            {error && <Alert tone="danger" onClose={() => setError(null)}>{error}</Alert>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              {!registeredSessionId && (
                <Button variant="ghost" icon={<ArrowLeft size={17} />} disabled={loading || readingFile} onClick={() => {
                  setError(null);
                  setStep('account');
                }}>Voltar</Button>
              )}
              <Button type="submit" variant="primary" size="lg" className="ms-auto" loading={loading} disabled={!contest.templateId || readingFile}>
                Criar conta e iniciar meu ciclo
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div role="tablist" aria-label="Acesso à plataforma" className="auth-modes" data-register={isRegister} onKeyDown={handleTabKey}>
              {modes.map(({ id: tab, label }) => (
                <button key={tab} id={`${id}-${tab}`} type="button" role="tab" data-mode={tab}
                  aria-controls={`${id}-panel`} aria-selected={mode === tab} tabIndex={mode === tab ? 0 : -1}
                  disabled={loading} onClick={() => changeMode(tab)}>{label}</button>
              ))}
            </div>
            <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${mode}`}>
              <form onSubmit={handleAccount} className="auth-account-form">
                <RegistrationFields open={isRegister}>
                  <Field label="Seu nome completo" required className="pb-4">
                    <Input name="name" autoComplete="name" minLength={2} value={name}
                      onChange={e => setName(e.target.value)} />
                  </Field>
                </RegistrationFields>
                <Field label="E-mail" required className="mb-4">
                  <Input type="email" name="email" autoComplete={isRegister ? 'email' : 'username'}
                    placeholder="seu.email@exemplo.com" value={email} onChange={e => setEmail(e.target.value)} />
                </Field>
                <Field label="Senha" required className="auth-password-field" hint={(
                  <span className="auth-reveal" data-open={isRegister} aria-hidden={!isRegister || undefined}>
                    <span className="auth-reveal-content"><span className="block pt-1">Use pelo menos 8 caracteres.</span></span>
                  </span>
                )}>
                  <InputWithIcon type={passwordVisible ? 'text' : 'password'} name="password" minLength={isRegister ? 8 : 1}
                    autoComplete={isRegister ? 'new-password' : 'current-password'} value={password}
                    onChange={e => setPassword(e.target.value)} icon={<Lock />} endAction={
                      <IconButton label={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'}
                        icon={passwordVisible ? <EyeOff className="auth-icon-swap" size={17} /> : <Eye className="auth-icon-swap" size={17} />}
                        onClick={() => setPasswordVisible(!passwordVisible)} />
                    } />
                </Field>
                <RegistrationFields open={isRegister}>
                  <Field label="Confirmar senha" required className="pt-4">
                    <Input type="password" name="confirmPassword" minLength={8} autoComplete="new-password"
                      value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
                  </Field>
                </RegistrationFields>
                {error && <div className="mt-4"><Alert tone="danger" onClose={() => setError(null)}>{error}</Alert></div>}
                <Button type="submit" variant="primary" size="lg" className="mt-4 w-full" loading={loading}>
                  <span key={mode} className="auth-submit-label">{isRegister ? 'Próximo' : 'Entrar na plataforma'}</span>
                  <ArrowRight className="auth-next-icon" size={17} aria-hidden />
                </Button>
              </form>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
