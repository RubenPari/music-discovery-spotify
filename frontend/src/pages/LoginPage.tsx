import { useSearchParams } from 'react-router-dom';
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
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-zinc-900 p-8 text-center shadow-xl">
        <h1 className="mb-2 text-2xl font-bold text-white">Music Discovery</h1>
        <p className="mb-8 text-sm text-zinc-400">
          Scopri nuova musica partendo dalla tua libreria Spotify.
        </p>
        {error && (
          <p className="mb-4 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">
            {ERROR_MESSAGES[error] ?? 'Errore di accesso. Riprova.'}
          </p>
        )}
        <button
          onClick={login}
          className="w-full rounded-full bg-green-500 px-6 py-3 font-semibold text-black transition hover:bg-green-400"
        >
          Accedi con Spotify
        </button>
      </div>
    </div>
  );
};

export default LoginPage;
