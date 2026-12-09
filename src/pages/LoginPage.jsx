import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { toast } from 'react-toastify';
import logo from '../assets/logo-mpe.jpg';
import { auth } from '../services/firebase';
import { useAuth } from '../services/auth';
import '../styles/login.css';

const AUTH_MESSAGES = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Digite um e-mail válido.',
  'auth/missing-password': 'Digite a senha.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Verifique a internet e tente de novo.',
};

/**
 * @param {unknown} error
 * @returns {string} message in Portuguese for the user
 */
const describeAuthError = (error) =>
  AUTH_MESSAGES[error?.code] ?? 'Não foi possível entrar. Tente de novo.';

const AlertIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </svg>
);

const EyeIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export default function LoginPage() {
  const { user, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (signInError) {
      console.error('Erro no login:', signInError);
      setError(describeAuthError(signInError));
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    const address = email.trim();
    if (!address) {
      setError('Digite seu e-mail para receber o link de redefinição.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, address);
      setError('');
      toast.success(`Se houver uma conta para ${address}, enviamos o link de redefinição.`);
    } catch (resetError) {
      console.error('Erro ao pedir redefinição de senha:', resetError);
      setError(describeAuthError(resetError));
    }
  };

  return (
    <div className="login">
      <section className="login__hero">
        <div className="login__kicker">MPE ENGENHARIA</div>
        <div className="login__headline">Controle de Cartas</div>
        <p className="login__lead">
          Correspondência oficial entre a MPE Engenharia e o METRÔ, nos dois sentidos,
          em um só lugar.
        </p>
        <div className="login__chips">
          <span className="login__chip">MPE → METRÔ</span>
          <span className="login__chip">METRÔ → MPE</span>
        </div>
      </section>

      <section className="login__panel">
        <form className="login__form" onSubmit={handleSubmit} noValidate>
          <img className="login__logo" src={logo} alt="MPE Engenharia" />
          <div>
            <h1 className="login__title">Entrar</h1>
            <p className="login__subtitle">Use o e-mail e a senha da sua conta.</p>
          </div>

          {error && (
            <div className="login__error" role="alert">
              <AlertIcon />
              {error}
            </div>
          )}

          <label className="field">
            E-mail
            <input className="field__input" type="email" autoComplete="username"
              placeholder="nome@mpe.com.br" value={email}
              onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="field">
            Senha
            <span className="login__password">
              <input type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button type="button" className="login__toggle"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}>
                <EyeIcon />
              </button>
            </span>
          </label>
          <button type="button" className="login__forgot" onClick={handlePasswordReset}>
            Esqueci minha senha
          </button>
          <button type="submit" className="btn btn--primary login__submit" disabled={isSubmitting}>
            {isSubmitting ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </section>
    </div>
  );
}
