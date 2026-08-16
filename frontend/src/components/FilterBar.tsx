import type { DiscoveryFilters } from '../hooks/useDiscoveryEngine';
import Panel from './ui/Panel';
import { cx } from './ui/cx';

const DECADES = Array.from({ length: 7 }, (_, i) => `${1960 + i * 10}s`);

interface Props {
  filters: DiscoveryFilters;
  availableGenres: string[];
  onChange: (filters: DiscoveryFilters) => void;
}

const toggleInList = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

const RANGE_CLASS = 'w-full accent-[var(--color-accent)]';

const GenreChips = ({
  genres,
  selected,
  onToggle,
  activeClass,
}: {
  genres: string[];
  selected: string[];
  onToggle: (genre: string) => void;
  activeClass: string;
}) => (
  <div className="flex flex-wrap gap-1.5">
    {genres.map((genre) => (
      <button
        key={genre}
        type="button"
        onClick={() => onToggle(genre)}
        className={cx(
          'rounded-full border px-3 py-1 text-xs transition',
          selected.includes(genre)
            ? activeClass
            : 'border-line bg-white/5 text-muted hover:border-line-strong hover:text-ink'
        )}
      >
        {genre}
      </button>
    ))}
  </div>
);

const FilterBar = ({ filters, availableGenres, onChange }: Props) => {
  const set = (patch: Partial<DiscoveryFilters>) => onChange({ ...filters, ...patch });

  return (
    <Panel className="space-y-5 p-5">
      <div>
        <label className="mb-2 flex justify-between text-sm text-muted">
          <span>Affinità</span>
          <span className="text-accent">{Math.round(filters.novelty_weight * 100)}% novità</span>
          <span>Novità</span>
        </label>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={filters.novelty_weight}
          onChange={(e) => set({ novelty_weight: Number(e.target.value) })}
          className={RANGE_CLASS}
          aria-label="Peso novità"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <label className="mb-2 block text-sm text-muted" htmlFor="decade">
            Decennio
          </label>
          <select
            id="decade"
            value={filters.decade ?? ''}
            onChange={(e) => set({ decade: e.target.value || null })}
            className="w-full rounded-full border border-line bg-white/5 px-4 py-2 text-sm text-ink transition focus:border-accent/50"
          >
            <option value="">Tutte</option>
            {DECADES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-2 block text-sm text-muted">
            Popolarità min: <span className="text-ink">{filters.popularity_min}</span>
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={filters.popularity_min}
            onChange={(e) =>
              set({ popularity_min: Math.min(Number(e.target.value), filters.popularity_max) })
            }
            className={RANGE_CLASS}
            aria-label="Popolarità minima"
          />
        </div>
        <div>
          <label className="mb-2 block text-sm text-muted">
            Popolarità max: <span className="text-ink">{filters.popularity_max}</span>
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={filters.popularity_max}
            onChange={(e) =>
              set({ popularity_max: Math.max(Number(e.target.value), filters.popularity_min) })
            }
            className={RANGE_CLASS}
            aria-label="Popolarità massima"
          />
        </div>
      </div>

      {availableGenres.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-sm text-muted">Generi da includere</p>
            <GenreChips
              genres={availableGenres}
              selected={filters.genres_include}
              onToggle={(genre) =>
                set({ genres_include: toggleInList(filters.genres_include, genre) })
              }
              activeClass="border-accent/40 bg-accent-soft text-accent"
            />
          </div>
          <div>
            <p className="mb-2 text-sm text-muted">Generi da escludere</p>
            <GenreChips
              genres={availableGenres}
              selected={filters.genres_exclude}
              onToggle={(genre) =>
                set({ genres_exclude: toggleInList(filters.genres_exclude, genre) })
              }
              activeClass="border-danger/40 bg-danger-soft text-danger"
            />
          </div>
        </div>
      )}
    </Panel>
  );
};

export default FilterBar;
