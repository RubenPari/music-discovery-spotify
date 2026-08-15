import { Disc3 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Banner from '../components/ui/Banner';
import Button from '../components/ui/Button';
import Panel from '../components/ui/Panel';
import { useSpotifyAuth } from '../hooks/useSpotifyAuth';

const ERROR_MESSAGES: Record<string, string> = {
  spotify_denied: 'Accesso negato: hai rifiutato l’autorizzazione su Spotify.',
  spotify_exchange: 'Errore durante il login con Spotify. Riprova.',
};

const LoginPage = () => {
  const { login } = useSpotifyAuth();
  const [params] = useSearchParams();
  const error = params.get('error');

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Panel className="w-full max-w-sm space-y-6 p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Disc3 className="h-7 w-7" aria-hidden />
        </span>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Music Discovery</h1>
          <p className="text-sm text-muted">
            Scopri nuova musica partendo dalla tua libreria Spotify.
          </p>
        </div>

        {error && (
          <Banner tone="error">{ERROR_MESSAGES[error] ?? 'Errore di accesso. Riprova.'}</Banner>
        )}

        <Button variant="primary" size="md" onClick={login} className="w-full">
          Accedi con Spotify
        </Button>
      </Panel>
    </div>
  );
};

export default LoginPage;
