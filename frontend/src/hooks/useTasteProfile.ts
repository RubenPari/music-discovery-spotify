import { useCallback, useEffect, useState } from 'react';
import { apiJson } from '../api/client';

export interface TasteProfile {
  top_genres: { genre: string; weight: number }[];
  top_artists: { id: string; name: string; image_url: string }[];
  avg_popularity: number;
  updated_at: string;
}

export const useTasteProfile = () => {
  const [profile, setProfile] = useState<TasteProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProfile(await apiJson<TasteProfile>('/api/library/profile'));
    } catch {
      setError('Impossibile caricare il profilo gusti.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sync = useCallback(async () => {
    setSyncing(true);
    setError(null);
    try {
      await apiJson('/api/library/sync', { method: 'POST' });
      await load();
    } catch {
      setError('Sincronizzazione fallita. Riprova tra poco.');
    } finally {
      setSyncing(false);
    }
  }, [load]);

  return { profile, loading, syncing, error, sync };
};
