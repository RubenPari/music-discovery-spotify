import { useCallback, useState } from 'react';
import { ApiError, apiJson } from '../api/client';

export interface DiscoveryItem {
  spotify_id: string;
  item_type: 'track' | 'artist' | 'album';
  name: string;
  artist_name: string;
  image_url: string;
  spotify_url: string;
  uri: string;
  reason: string;
}

export interface DiscoveryFilters {
  novelty_weight: number;
  genres_include: string[];
  genres_exclude: string[];
  decade: string | null;
  popularity_min: number;
  popularity_max: number;
}

export const DEFAULT_FILTERS: DiscoveryFilters = {
  novelty_weight: 0.5,
  genres_include: [],
  genres_exclude: [],
  decade: null,
  popularity_min: 0,
  popularity_max: 100,
};

interface SavedItemResponse {
  id: number;
}

export const useDiscoveryEngine = () => {
  const [filters, setFilters] = useState<DiscoveryFilters>(DEFAULT_FILTERS);
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [libraryEmpty, setLibraryEmpty] = useState(false);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLibraryEmpty(false);
    try {
      const data = await apiJson<{ items: DiscoveryItem[]; message?: string }>(
        '/api/discovery/generate',
        { method: 'POST', body: JSON.stringify({ ...filters, limit: 20 }) }
      );
      setItems(data.items);
      setLibraryEmpty(data.message === 'library_empty');
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.status === 503)) {
        setError('Spotify sta limitando le richieste, riprova tra poco.');
      } else {
        setError('Generazione fallita. Riprova.');
      }
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const removeFromGrid = useCallback((item: DiscoveryItem) => {
    setItems((prev) =>
      prev.filter((i) => !(i.spotify_id === item.spotify_id && i.item_type === item.item_type))
    );
  }, []);

  const saveItem = useCallback(
    async (item: DiscoveryItem) => {
      await apiJson('/api/discovery/items', { method: 'POST', body: JSON.stringify(item) });
      removeFromGrid(item);
    },
    [removeFromGrid]
  );

  const dismissItem = useCallback(
    async (item: DiscoveryItem) => {
      // "Scarta" persiste l'item come dismissed: non verrà più riproposto.
      const saved = await apiJson<SavedItemResponse>('/api/discovery/items', {
        method: 'POST',
        body: JSON.stringify(item),
      });
      await apiJson(`/api/discovery/items/${saved.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'dismissed' }),
      });
      removeFromGrid(item);
    },
    [removeFromGrid]
  );

  return {
    filters,
    setFilters,
    items,
    loading,
    error,
    libraryEmpty,
    generate,
    saveItem,
    dismissItem,
  };
};
