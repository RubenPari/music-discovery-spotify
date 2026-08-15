import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { tokenStore } from '../api/client';

// Il backend redirige qui con i JWT nel fragment (#access=…&refresh=…):
// il fragment non finisce nei log né nei Referer.
const AuthCallbackPage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const access = params.get('access');
    const refresh = params.get('refresh');
    if (access && refresh) {
      tokenStore.set(access, refresh);
      navigate('/', { replace: true });
    } else {
      navigate('/login?error=spotify_exchange', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950">
      <p className="text-zinc-400">Accesso in corso…</p>
    </div>
  );
};

export default AuthCallbackPage;
