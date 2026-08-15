import GenreTag from '../components/GenreTag';
import { useTasteProfile } from '../hooks/useTasteProfile';

const DashboardPage = () => {
  const { profile, loading, syncing, error, sync } = useTasteProfile();

  if (loading) {
    return <p className="text-zinc-400">Caricamento del profilo…</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Il tuo profilo gusti</h1>
        <button
          onClick={sync}
          disabled={syncing}
          className="rounded-full bg-green-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-green-400 disabled:opacity-50"
        >
          {syncing ? 'Sincronizzazione…' : 'Sincronizza libreria'}
        </button>
      </div>

      {error && <p className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">{error}</p>}

      {profile && profile.top_genres.length === 0 && (
        <p className="text-zinc-400">
          Nessun dato ancora: premi «Sincronizza libreria» per importare la tua musica da Spotify.
        </p>
      )}

      {profile && profile.top_genres.length > 0 && (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Generi principali</h2>
            <div className="flex flex-wrap gap-2">
              {profile.top_genres.slice(0, 15).map((g) => (
                <GenreTag key={g.genre} genre={g.genre} weight={g.weight} />
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Artisti top</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {profile.top_artists.map((artist) => (
                <div key={artist.id} className="rounded-xl bg-zinc-900 p-3 text-center">
                  {artist.image_url ? (
                    <img
                      src={artist.image_url}
                      alt={artist.name}
                      className="mx-auto mb-2 h-24 w-24 rounded-full object-cover"
                    />
                  ) : (
                    <div className="mx-auto mb-2 h-24 w-24 rounded-full bg-zinc-800" />
                  )}
                  <p className="truncate text-sm text-zinc-200">{artist.name}</p>
                </div>
              ))}
            </div>
          </section>

          <p className="text-sm text-zinc-500">
            Popolarità media dei tuoi brani top: {Math.round(profile.avg_popularity)}/100
          </p>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
