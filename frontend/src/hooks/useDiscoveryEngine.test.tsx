import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStore } from '../api/client';
import type { DiscoveryItem } from './useDiscoveryEngine';
import { useDiscoveryEngine } from './useDiscoveryEngine';

const ITEM: DiscoveryItem = {
  spotify_id: 't1',
  item_type: 'track',
  name: 'Brano',
  artist_name: 'Artista',
  image_url: '',
  spotify_url: 'https://open.spotify.com/track/t1',
  uri: 'spotify:track:t1',
  reason: 'Perché ascolti X',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('useDiscoveryEngine', () => {
  beforeEach(() => {
    tokenStore.set('access', 'refresh');
    vi.restoreAllMocks();
  });

  it('generate invia i filtri e popola gli item', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [ITEM] }));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useDiscoveryEngine());
    act(() => {
      result.current.setFilters({
        ...result.current.filters,
        decade: '1980s',
        popularity_max: 40,
      });
    });
    await act(() => result.current.generate());

    expect(result.current.items).toHaveLength(1);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ decade: '1980s', popularity_max: 40, novelty_weight: 0.5 });
  });

  it('library_empty imposta il flag e lista vuota', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ items: [], message: 'library_empty' }))
    );
    const { result } = renderHook(() => useDiscoveryEngine());
    await act(() => result.current.generate());
    expect(result.current.items).toEqual([]);
    expect(result.current.libraryEmpty).toBe(true);
  });

  it('saveItem fa POST e rimuove la card dalla griglia', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [ITEM] }))
      .mockResolvedValueOnce(jsonResponse({ id: 7 }, 201));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useDiscoveryEngine());
    await act(() => result.current.generate());
    await act(() => result.current.saveItem(ITEM));

    expect(fetchMock.mock.calls[1][0]).toBe('/api/discovery/items');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
    expect(result.current.items).toEqual([]);
  });

  it('dismissItem persiste come dismissed e rimuove dalla griglia con una sola POST', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [ITEM] }))
      .mockResolvedValueOnce(jsonResponse({ id: 7, status: 'dismissed' }, 201));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useDiscoveryEngine());
    await act(() => result.current.generate());
    await act(() => result.current.dismissItem(ITEM));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/discovery/items');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toMatchObject({
      spotify_id: 't1',
      status: 'dismissed',
    });
    await waitFor(() => expect(result.current.items).toEqual([]));
  });
});
