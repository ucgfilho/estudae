import { ThemeToggle } from '../components/ui/ThemeToggle';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { AuthHero } from './AuthHero';
import { Button, IconButton } from '../components/ui/Button';
import { Alert } from '../components/ui/Display';
import { Field, InputWithIcon } from '../components/ui/Form';
import { ContestSearchSelect } from '../components/contests/ContestSearchSelect';
import { EditalUploadBox } from '../components/contests/EditalUploadBox';
import { loginWithCredentials, registerUserAccount } from '../services/auth';
import { createAndActivateContest } from '../services/contests';
import { errorMessage } from '../lib/utils';
import { usePresence } from '../lib/usePresence';
import './AuthScreen.css';

interface AuthScreenProps {
  onAuthenticated: (mode: 'login' | 'register') => void;
}

const accessModes = [
  { id: 'login', label: 'Já tenho conta', Icon: LogIn },
  { id: 'register', label: 'Cadastrar conta', Icon: UserPlus },
] as const;

/** Coordena montagem, dois frames para disparar transições CSS e liberação de overflow após abrir. */
function useExpandPresence(open: boolean, exitMs = 280) {
  const { render } = usePresence(open, exitMs);
  const [entered, setEntered] = useState(open);
  const [settled, setSettled] = useState(open);

  if (!render && entered) setEntered(false);
  if (!open && settled) setSettled(false);

  useEffect(() => {
    if (!open || entered) return;
    let frame2 = 0;
    const frame1 = requestAnimationFrame(() => {
      frame2 = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(frame1);
      cancelAnimationFrame(frame2);
    };
  }, [open, entered]);

  useEffect(() => {
    if (!open || !entered || settled) return;
    const timer = setTimeout(() => setSettled(true), 420);
    return () => clearTimeout(timer);
  }, [open, entered, settled]);

  const phase = !open ? ('closing' as const) : entered ? ('open' as const) : ('entering' as const);
  return { render, phase, settled };
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const accessId = useId();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');

  // Campos de escolha de concurso e envio do Edital Verticalizado no momento do cadastro
  const [selectedContestId, setSelectedContestId] = useState('');
  const [customContestName, setCustomContestName] = useState('');
  const [customContestRole, setCustomContestRole] = useState('');
  const [editalText, setEditalText] = useState('');
  const [editalFileName, setEditalFileName] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRegister = mode === 'register';
  const registerPresence = useExpandPresence(isRegister, 280);

  const changeMode = (nextMode: typeof mode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setPasswordVisible(false);
    setError(null);
  };

  const handleTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();

    const nextMode = event.key === 'Home' || (event.key !== 'End' && isRegister)
      ? 'login'
      : 'register';
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${nextMode}"]`)?.focus();
    changeMode(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError('As senhas digitadas não conferem.');
        return;
      }
      if (!selectedContestId) {
        setError('Escolha o concurso para liberar o envio do edital.');
        return;
      }
      if (selectedContestId === 'custom' && !customContestName.trim()) {
        setError('Digite o nome do concurso.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithCredentials({ email, password });
        onAuthenticated('login');
      } else {
        await registerUserAccount({ name, email, password });
        await createAndActivateContest(
          {
            templateId: selectedContestId,
            customName: customContestName.trim() || undefined,
            customRole: customContestRole.trim() || undefined,
            editalText: editalText.trim() || undefined,
            editalFileName,
          },
          { isInitialRegistration: true },
        );
        onAuthenticated('register');
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen text-fg">
      <AuthHero />
      <div className="auth-access">
        <div className="auth-access-inner">
          <div className="mb-3 flex justify-end"><ThemeToggle /></div>
          <div className="auth-intro" key={mode}>
            <h1>{isRegister ? 'Crie sua conta' : 'Acesse sua conta'}</h1>
            <p>
              {isRegister
                ? 'Preencha seus dados e escolha o concurso para iniciar seu ciclo.'
                : 'Acesse sua conta para continuar seus estudos.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Acesso à plataforma"
            className="auth-modes"
            data-register={isRegister}
            onKeyDown={handleTabKey}
          >
            {accessModes.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`${accessId}-${id}`}
                data-mode={id}
                aria-controls={`${accessId}-panel`}
                aria-selected={mode === id}
                tabIndex={mode === id ? 0 : -1}
                disabled={loading}
                onClick={() => changeMode(id)}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`${accessId}-panel`} aria-labelledby={`${accessId}-${mode}`}>
            <form onSubmit={handleSubmit} className="auth-form @container">
              {registerPresence.render && (
                <div
                  className="auth-collapse auth-collapse-name"
                  data-phase={registerPresence.phase}
                  aria-hidden={!isRegister || undefined}
                  inert={!isRegister || undefined}
                >
                  <div className="auth-collapse-inner">
                    <div className="auth-collapse-item pb-3">
                      <Field label="Seu nome completo" required={isRegister}>
                        <InputWithIcon
                          type="text"
                          name="name"
                          autoComplete="name"
                          minLength={2}
                          placeholder="Ex.: Maria Oliveira"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          icon={<User />}
                        />
                      </Field>
                    </div>
                  </div>
                </div>
              )}

              <Field label="E-mail" required>
                <InputWithIcon
                  type="email"
                  name="email"
                  autoComplete={isRegister ? 'email' : 'username'}
                  placeholder="seu.email@exemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  icon={<Mail />}
                />
              </Field>

              <div
                className="auth-password-row mt-4"
                data-phase={registerPresence.phase}
                data-register={isRegister}
                data-presence={registerPresence.render ? 'mounted' : 'unmounted'}
              >
                <Field
                  label="Senha"
                  required
                  hint={
                    registerPresence.render ? (
                      <span className="auth-hint-collapse" data-phase={registerPresence.phase}>
                        <span className="auth-hint-inner">
                          <span className="block">Use pelo menos 8 caracteres.</span>
                        </span>
                      </span>
                    ) : undefined
                  }
                >
                  <InputWithIcon
                    type={passwordVisible ? 'text' : 'password'}
                    name="password"
                    minLength={isRegister ? 8 : 1}
                    autoComplete={
                      // Token HTML de preenchimento automático. safe-anything:ignore secret.hardcoded-password
                      isRegister ? 'new-password' : 'current-password'
                    }
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    icon={<Lock />}
                    endAction={
                      <IconButton
                        className="auth-password-toggle"
                        label={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'}
                        icon={passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                        onClick={() => setPasswordVisible(!passwordVisible)}
                      />
                    }
                  />
                </Field>

                {registerPresence.render && (
                  <div
                    className="auth-confirm-collapse"
                    data-phase={registerPresence.phase}
                    aria-hidden={!isRegister || undefined}
                    inert={!isRegister || undefined}
                  >
                    <div className="auth-confirm-inner">
                      <div className="auth-confirm-item pt-4 @min-[28rem]:pt-0">
                        <Field label="Confirmar senha" required={isRegister}>
                          <InputWithIcon
                            type="password"
                            name="confirmPassword"
                            minLength={8}
                            autoComplete="new-password"
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            icon={<Lock />}
                          />
                        </Field>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {registerPresence.render && (
                <div
                  className="auth-collapse auth-collapse-contest"
                  data-phase={registerPresence.phase}
                  data-settled={registerPresence.settled || undefined}
                  aria-hidden={!isRegister || undefined}
                  inert={!isRegister || undefined}
                >
                  <div className="auth-collapse-inner">
                    <div className="auth-contest">
                      <div className="auth-contest-item auth-contest-select">
                        <ContestSearchSelect
                          value={selectedContestId}
                          onChange={(id) => {
                            setSelectedContestId(id);
                            setError(null);
                          }}
                          customName={customContestName}
                          onCustomNameChange={setCustomContestName}
                          customRole={customContestRole}
                          onCustomRoleChange={setCustomContestRole}
                          disabled={loading}
                          label="Qual concurso você vai fazer?"
                        />
                      </div>

                      <div className="auth-contest-item auth-contest-edital">
                        <EditalUploadBox
                          contestId={selectedContestId}
                          customContestName={customContestName}
                          editalText={editalText}
                          onEditalTextChange={setEditalText}
                          editalFileName={editalFileName}
                          onEditalFileNameChange={setEditalFileName}
                          disabled={loading}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="mt-4">
                  <Alert tone="danger" onClose={() => setError(null)}>
                    {error}
                  </Alert>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" className="auth-submit" loading={loading}>
                <span key={mode} className="auth-submit-content">
                  {isRegister ? 'Criar conta e iniciar meu ciclo' : 'Entrar na plataforma'}
                  {!loading && <ArrowRight size={18} className="auth-submit-arrow" aria-hidden="true" />}
                </span>
              </Button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
