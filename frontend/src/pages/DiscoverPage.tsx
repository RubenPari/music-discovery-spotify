import DiscoveryCard from '../components/DiscoveryCard';
import FilterBar from '../components/FilterBar';
import { useDiscoveryEngine } from '../hooks/useDiscoveryEngine';
import { useTasteProfile } from '../hooks/useTasteProfile';

const DiscoverPage = () => {
  const { profile } = useTasteProfile();
  const {
    filters,
    setFilters,
    items,
    loading,
    error,
    libraryEmpty,
    generate,
    saveItem,
    dismissItem,
  } = useDiscoveryEngine();

  const availableGenres = (profile?.top_genres ?? []).slice(0, 20).map((g) => g.genre);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Scopri nuova musica</h1>

      <FilterBar filters={filters} availableGenres={availableGenres} onChange={setFilters} />

      <button
        onClick={generate}
        disabled={loading}
        className="w-full rounded-full bg-green-500 px-6 py-3 font-semibold text-black transition hover:bg-green-400 disabled:opacity-50 sm:w-auto"
      >
        {loading ? 'Generazione…' : 'Genera scoperte'}
      </button>

      {error && <p className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">{error}</p>}

      {libraryEmpty && (
        <p className="rounded-lg bg-zinc-900 px-4 py-3 text-zinc-300">
          Nessuna scoperta: sincronizza prima la libreria dalla Dashboard.
        </p>
      )}

      {loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-zinc-900" />
          ))}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <DiscoveryCard
              key={`${item.item_type}-${item.spotify_id}`}
              item={item}
              onSave={(i) => saveItem(i).catch(() => {})}
              onDismiss={(i) => dismissItem(i).catch(() => {})}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default DiscoverPage;
