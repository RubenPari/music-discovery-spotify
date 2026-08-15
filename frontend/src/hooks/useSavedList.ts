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
  const [status, setStatus] = useState<SavedStatus>('saved');
  const [items, setItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (s: SavedStatus) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<{ items: SavedItem[] }>(`/api/discovery/items?status=${s}`);
      setItems(data.items);
    } catch {
      setError('Impossibile caricare la lista.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(status);
  }, [status, load]);

  // Dopo un cambio di stato l'item esce dalla tab corrente.
  const updateStatus = useCallback(async (item: SavedItem, newStatus: SavedStatus) => {
    await apiJson(`/api/discovery/items/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  }, []);

  const remove = useCallback(async (item: SavedItem) => {
    await apiFetch(`/api/discovery/items/${item.id}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  }, []);

  return {
    status,
    setStatus,
    items,
    loading,
    error,
    markListened: (item: SavedItem) => updateStatus(item, 'listened'),
    dismiss: (item: SavedItem) => updateStatus(item, 'dismissed'),
    restore: (item: SavedItem) => updateStatus(item, 'saved'),
    remove,
  };
};
