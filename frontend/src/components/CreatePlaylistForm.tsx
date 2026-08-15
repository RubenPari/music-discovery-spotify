import { useState } from 'react';
import { ApiError, apiJson } from '../api/client';

interface CreatedPlaylist {
  spotify_playlist_id: string;
  spotify_url: string;
  tracks_added: number;
}

const CreatePlaylistForm = () => {
  const [name, setName] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedPlaylist | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setCreated(null);
    try {
      setCreated(
        await apiJson<CreatedPlaylist>('/api/discovery/playlists', {
          method: 'POST',
          body: JSON.stringify({ name, public: isPublic }),
        })
      );
      setName('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError('Nessun brano salvato da aggiungere alla playlist.');
      } else {
        setError('Creazione playlist fallita. Riprova.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl bg-zinc-900 p-4">
      <h2 className="text-lg font-semibold">Crea playlist Spotify</h2>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome della playlist"
          required
          className="flex-1 rounded-lg bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500"
        />
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="accent-green-500"
          />
          Pubblica
        </label>
        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="rounded-full bg-green-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-green-400 disabled:opacity-50"
        >
          {loading ? 'Creazione…' : 'Crea playlist'}
        </button>
      </div>

      {error && <p className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">{error}</p>}
      {created && (
        <p className="rounded-lg bg-green-950 px-3 py-2 text-sm text-green-300">
          Playlist creata con {created.tracks_added} brani:{' '}
          <a
            href={created.spotify_url}
            target="_blank"
            rel="noreferrer"
            className="font-semibold underline"
          >
            aprila in Spotify
          </a>
        </p>
      )}
    </form>
  );
};

export default CreatePlaylistForm;
