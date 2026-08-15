import type { DiscoveryFilters } from '../hooks/useDiscoveryEngine';

const DECADES = Array.from({ length: 7 }, (_, i) => `${1960 + i * 10}s`);

interface Props {
  filters: DiscoveryFilters;
  availableGenres: string[];
  onChange: (filters: DiscoveryFilters) => void;
}

const toggleInList = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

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
        className={`rounded-full px-2.5 py-1 text-xs transition ${
          selected.includes(genre) ? activeClass : 'bg-zinc-800 text-zinc-400 hover:text-white'
        }`}
      >
        {genre}
      </button>
    ))}
  </div>
);

const FilterBar = ({ filters, availableGenres, onChange }: Props) => {
  const set = (patch: Partial<DiscoveryFilters>) => onChange({ ...filters, ...patch });

  return (
    <div className="space-y-4 rounded-2xl bg-zinc-900 p-4">
      <div>
        <label className="mb-1 flex justify-between text-sm text-zinc-300">
          <span>Affinità</span>
          <span>Novità</span>
        </label>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={filters.novelty_weight}
          onChange={(e) => set({ novelty_weight: Number(e.target.value) })}
          className="w-full accent-green-500"
          aria-label="Peso novità"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-sm text-zinc-300" htmlFor="decade">
            Decennio
          </label>
          <select
            id="decade"
            value={filters.decade ?? ''}
            onChange={(e) => set({ decade: e.target.value || null })}
            className="w-full rounded-lg bg-zinc-800 px-2 py-1.5 text-sm text-white"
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
          <label className="mb-1 block text-sm text-zinc-300">
            Popolarità min: {filters.popularity_min}
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={filters.popularity_min}
            onChange={(e) =>
              set({ popularity_min: Math.min(Number(e.target.value), filters.popularity_max) })
            }
            className="w-full accent-green-500"
            aria-label="Popolarità minima"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-zinc-300">
            Popolarità max: {filters.popularity_max}
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={filters.popularity_max}
            onChange={(e) =>
              set({ popularity_max: Math.max(Number(e.target.value), filters.popularity_min) })
            }
            className="w-full accent-green-500"
            aria-label="Popolarità massima"
          />
        </div>
      </div>

      {availableGenres.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-sm text-zinc-300">Generi da includere</p>
            <GenreChips
              genres={availableGenres}
              selected={filters.genres_include}
              onToggle={(genre) =>
                set({ genres_include: toggleInList(filters.genres_include, genre) })
              }
              activeClass="bg-green-600 text-white"
            />
          </div>
          <div>
            <p className="mb-1 text-sm text-zinc-300">Generi da escludere</p>
            <GenreChips
              genres={availableGenres}
              selected={filters.genres_exclude}
              onToggle={(genre) =>
                set({ genres_exclude: toggleInList(filters.genres_exclude, genre) })
              }
              activeClass="bg-red-700 text-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default FilterBar;
