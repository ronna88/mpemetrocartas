import { Navigate, Outlet } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../services/auth';
import '../styles/letters.css';
import '../styles/drawer.css';

/** Signed-in area: waits for Firebase Auth, then shows the header and the route. */
export default function ProtectedLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <p className="page" role="status">
        Carregando…
      </p>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  return (
    <>
      <AppHeader />
      <Outlet />
    </>
  );
}
