import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import logo from '../assets/logo-mpe.jpg';
import { useAuth } from '../services/auth';

/** Top bar: MPE logo, system name, signed-in user, role and sign-out. */
export default function AppHeader() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Erro ao sair:', error);
      toast.error('Não foi possível sair. Tente de novo.');
    }
  };

  return (
    <header className="app-header">
      <div className="page app-header__inner">
        <div className="app-header__brand">
          <img className="app-header__logo" src={logo} alt="MPE Engenharia" />
          <span className="app-header__divider" aria-hidden="true" />
          <span className="app-header__name">CONTROLE DE CARTAS</span>
        </div>
        <div className="app-header__user">
          <span>{user?.email}</span>
          <span className="badge">{role === 'editor' ? 'EDITOR' : 'LEITURA'}</span>
          <button type="button" className="btn btn--link" onClick={handleLogout}>
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}
