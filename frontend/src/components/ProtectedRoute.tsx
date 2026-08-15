import { Navigate, Outlet } from 'react-router-dom';
import { useSpotifyAuth } from '../hooks/useSpotifyAuth';

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useSpotifyAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <p className="text-zinc-400">Caricamento…</p>
      </div>
    );
  }
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

export default ProtectedRoute;
