import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { tokenStore } from '../api/client';
import Spinner from '../components/ui/Spinner';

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

  return <Spinner label="Accesso in corso…" />;
};

export default AuthCallbackPage;
