import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import logo from '../assets/logo-mpe.jpg';
import { ARCHIVE_DIRECTIONS, DIRECTIONS } from '../config/directions';
import { useAuth } from '../services/auth';

const SECTIONS = [
  { key: 'current', label: 'Cartas', to: DIRECTIONS.mpe.path },
  { key: 'archive', label: 'Arquivo', to: ARCHIVE_DIRECTIONS.mpe.path },
];

/** Top bar: MPE logo, system name, Cartas / Arquivo, signed-in user, role and sign-out. */
export default function AppHeader() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const activeSection = pathname.startsWith(ARCHIVE_DIRECTIONS.mpe.path) ? 'archive' : 'current';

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
        <nav className="sections" aria-label="Seção">
          {SECTIONS.map((section) => {
            const isActive = section.key === activeSection;
            return (
              <Link
                key={section.key}
                to={section.to}
                className={isActive ? 'sections__link active' : 'sections__link'}
                aria-current={isActive ? 'page' : undefined}
              >
                {section.label}
              </Link>
            );
          })}
        </nav>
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
