import { Compass, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useState } from 'react';
import DiscoveryCard from '../components/DiscoveryCard';
import FilterBar from '../components/FilterBar';
import Banner from '../components/ui/Banner';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { DEFAULT_FILTERS, useDiscoveryEngine } from '../hooks/useDiscoveryEngine';
import type { DiscoveryFilters } from '../hooks/useDiscoveryEngine';
import { useTasteProfile } from '../hooks/useTasteProfile';

const GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

// Riassunto dei filtri diversi dal default, mostrato come chip nella barra compatta.
const activeSummary = (f: DiscoveryFilters) => {
  const chips: string[] = [];
  if (f.novelty_weight !== DEFAULT_FILTERS.novelty_weight) {
    chips.push(`${Math.round(f.novelty_weight * 100)}% novità`);
  }
  if (f.decade) chips.push(f.decade);
  if (f.popularity_min !== DEFAULT_FILTERS.popularity_min) chips.push(`pop ≥ ${f.popularity_min}`);
  if (f.popularity_max !== DEFAULT_FILTERS.popularity_max) chips.push(`pop ≤ ${f.popularity_max}`);
  chips.push(...f.genres_include.map((g) => `+${g}`));
  chips.push(...f.genres_exclude.map((g) => `−${g}`));
  return chips;
};

const DiscoverPage = () => {
  const { profile } = useTasteProfile();
  const [showFilters, setShowFilters] = useState(false);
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
  const chips = activeSummary(filters);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-accent">
            <Compass className="h-3.5 w-3.5" aria-hidden />
            Discovery
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Scopri nuova musica</h1>
        </div>
        <Button variant="primary" size="md" onClick={generate} disabled={loading}>
          <Sparkles className="h-4 w-4" aria-hidden />
          {loading ? 'Generazione…' : 'Genera scoperte'}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          icon={<SlidersHorizontal className="h-4 w-4" aria-hidden />}
        >
          Filtri
        </Button>
        {chips.length === 0 ? (
          <span className="text-xs text-faint">Nessun filtro attivo</span>
        ) : (
          chips.map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-line bg-white/5 px-3 py-1 text-xs text-muted"
            >
              {chip}
            </span>
          ))
        )}
      </div>

      {showFilters && (
        <FilterBar filters={filters} availableGenres={availableGenres} onChange={setFilters} />
      )}

      {error && <Banner tone="error">{error}</Banner>}

      {libraryEmpty && (
        <Banner tone="info">
          Nessuna scoperta: sincronizza prima la libreria dalla Dashboard.
        </Banner>
      )}

      {loading && (
        <div className={GRID}>
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-80" />
          ))}
        </div>
      )}

      {!loading && items.length === 0 && !libraryEmpty && (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" aria-hidden />}
          title="Pronto quando vuoi"
          description="Regola i filtri e premi «Genera scoperte»: il motore pesca dai tuoi generi e ti propone nuovi ascolti."
        />
      )}

      {!loading && items.length > 0 && (
        <div className={GRID}>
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
