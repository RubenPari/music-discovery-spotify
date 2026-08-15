import { RefreshCw, Sparkles, User } from 'lucide-react';
import GenreTag from '../components/GenreTag';
import Banner from '../components/ui/Banner';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Panel from '../components/ui/Panel';
import Skeleton from '../components/ui/Skeleton';
import { useTasteProfile } from '../hooks/useTasteProfile';

const dateFormat = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' });

const formatUpdatedAt = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date);
};

const DashboardPage = () => {
  const { profile, loading, syncing, error, sync } = useTasteProfile();

  if (loading) {
    return (
      <div className="space-y-6">
        <span className="sr-only">Caricamento del profilo…</span>
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  const updatedAt = profile?.updated_at ? formatUpdatedAt(profile.updated_at) : null;
  const hasData = Boolean(profile && profile.top_genres.length > 0);

  return (
    <div className="space-y-8">
      <Panel className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Profilo gusti
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Il tuo profilo gusti</h1>
          {updatedAt && <p className="mt-1 text-sm text-faint">Aggiornato il {updatedAt}</p>}
        </div>
        <Button variant="primary" size="md" onClick={sync} disabled={syncing}>
          <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden />
          {syncing ? 'Sincronizzazione…' : 'Sincronizza libreria'}
        </Button>
      </Panel>

      {error && <Banner tone="error">{error}</Banner>}

      {profile && !hasData && (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" aria-hidden />}
          title="Libreria non ancora importata"
          description="Nessun dato ancora: premi «Sincronizza libreria» per importare la tua musica da Spotify."
        />
      )}

      {profile && hasData && (
        <>
          <Panel className="space-y-4 p-6">
            <h2 className="text-lg font-semibold">Generi principali</h2>
            <div className="flex flex-wrap gap-2">
              {profile.top_genres.slice(0, 15).map((g) => (
                <GenreTag key={g.genre} genre={g.genre} weight={g.weight} />
              ))}
            </div>
          </Panel>

          <Panel className="space-y-4 p-6">
            <h2 className="text-lg font-semibold">Artisti top</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {profile.top_artists.map((artist) => (
                <figure key={artist.id} className="group text-center">
                  <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-2xl">
                    {artist.image_url ? (
                      <img
                        src={artist.image_url}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-white/5 text-faint">
                        <User className="h-8 w-8" aria-hidden />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                  </div>
                  <figcaption className="mt-2 truncate text-sm text-muted">
                    {artist.name}
                  </figcaption>
                </figure>
              ))}
            </div>
          </Panel>

          <Panel className="space-y-2 p-6">
            <p className="text-sm text-muted">
              Popolarità media dei tuoi brani top: {Math.round(profile.avg_popularity)}/100
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${Math.min(Math.max(profile.avg_popularity, 0), 100)}%` }}
              />
            </div>
            <p className="text-xs text-faint">
              Più il valore è basso, più il tuo ascolto pesca fuori dalle classifiche.
            </p>
          </Panel>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
