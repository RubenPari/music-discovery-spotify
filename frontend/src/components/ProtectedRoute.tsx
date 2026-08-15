import { Navigate, Outlet } from 'react-router-dom';
import { useSpotifyAuth } from '../hooks/useSpotifyAuth';
import Spinner from './ui/Spinner';

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useSpotifyAuth();

  if (loading) {
    return <Spinner label="Caricamento…" />;
  }
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

export default ProtectedRoute;
