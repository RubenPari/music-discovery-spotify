import { ListPlus } from 'lucide-react';
import { useState } from 'react';
import { ApiError, apiJson } from '../api/client';
import Banner from './ui/Banner';
import Button from './ui/Button';
import Panel from './ui/Panel';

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
    <Panel className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          <ListPlus className="h-4 w-4 text-accent" aria-hidden />
          Crea playlist Spotify
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome della playlist"
            required
            className="flex-1 rounded-full border border-line bg-white/5 px-4 py-2.5 text-sm text-ink placeholder-faint transition focus:border-accent/50"
          />
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            Pubblica
          </label>
          <Button type="submit" variant="primary" size="md" disabled={loading || !name.trim()}>
            {loading ? 'Creazione…' : 'Crea playlist'}
          </Button>
        </div>

        {error && <Banner tone="error">{error}</Banner>}
        {created && (
          <Banner tone="success">
            Playlist creata con {created.tracks_added} brani:{' '}
            <a
              href={created.spotify_url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline"
            >
              aprila in Spotify
            </a>
          </Banner>
        )}
      </form>
    </Panel>
  );
};

export default CreatePlaylistForm;
