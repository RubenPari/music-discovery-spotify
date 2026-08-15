import { useCallback, useEffect, useState } from 'react';
import { apiFetch, apiJson } from '../api/client';
import type { DiscoveryItem } from './useDiscoveryEngine';

export type SavedStatus = 'saved' | 'listened' | 'dismissed';

export interface SavedItem extends DiscoveryItem {
  id: number;
  status: SavedStatus;
  created_at: string;
}

export const STATUS_TABS: { value: SavedStatus; label: string }[] = [
  { value: 'saved', label: 'Da ascoltare' },
  { value: 'listened', label: 'Ascoltati' },
  { value: 'dismissed', label: 'Scartati' },
];

export const useSavedList = () => {
  const PAGE_SIZE = 12;
  const [status, setStatus] = useState<SavedStatus>('saved');
  const [items, setItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (s: SavedStatus, nextOffset = 0, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const qs = new URLSearchParams({ status: s });
        if (append) {
          qs.set('limit', String(PAGE_SIZE));
          qs.set('offset', String(nextOffset));
        }
        const data = await apiJson<{
          items: SavedItem[];
          count: number;
          has_more: boolean;
        }>(`/api/discovery/items?${qs.toString()}`);
        setItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setHasMore(data.has_more);
      } catch {
        setError('Impossibile caricare la lista.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    setItems([]);
    load(status);
  }, [status, load]);

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;
    load(status, items.length, true);
  }, [hasMore, items.length, loadingMore, load, status]);

  // Dopo un cambio di stato l'item esce dalla tab corrente.
  const updateStatus = useCallback(async (item: SavedItem, newStatus: SavedStatus) => {
    await apiJson(`/api/discovery/items/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    if (items.length <= 1 && hasMore) {
      load(status, 0, false);
    }
  }, [hasMore, items.length, load, status]);

  const remove = useCallback(async (item: SavedItem) => {
    await apiFetch(`/api/discovery/items/${item.id}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    if (items.length <= 1 && hasMore) {
      load(status, 0, false);
    }
  }, [hasMore, items.length, load, status]);

  return {
    status,
    setStatus,
    items,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    error,
    markListened: (item: SavedItem) => updateStatus(item, 'listened'),
    dismiss: (item: SavedItem) => updateStatus(item, 'dismissed'),
    restore: (item: SavedItem) => updateStatus(item, 'saved'),
    remove,
  };
};
