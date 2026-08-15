import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStore } from '../api/client';
import SavedListPage from './SavedListPage';

const ITEM = {
  id: 7,
  spotify_id: 't1',
  item_type: 'track',
  name: 'Brano Salvato',
  artist_name: 'Artista',
  image_url: '',
  spotify_url: 'https://open.spotify.com/track/t1',
  uri: 'spotify:track:t1',
  reason: 'Perché ascolti X',
  status: 'saved',
  created_at: '2026-08-15T10:00:00Z',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('SavedListPage', () => {
  beforeEach(() => {
    tokenStore.set('access', 'refresh');
    vi.restoreAllMocks();
  });

  it('carica gli item salvati e li mostra', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [ITEM] }));
    vi.stubGlobal('fetch', fetchMock);

    render(<SavedListPage />);

    expect(await screen.findByText('Brano Salvato')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/discovery/items?status=saved');
  });

  it('cambiando tab cambia lo status richiesto', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [] }));
    vi.stubGlobal('fetch', fetchMock);

    render(<SavedListPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ascoltati' }));

    await waitFor(() =>
      expect(fetchMock.mock.calls[1][0]).toBe('/api/discovery/items?status=listened')
    );
  });

  it('«Segna come ascoltato» fa PATCH e toglie l’item dalla lista', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [ITEM] }))
      .mockResolvedValueOnce(jsonResponse({ ...ITEM, status: 'listened' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<SavedListPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Segna come ascoltato' }));

    await waitFor(() => expect(screen.queryByText('Brano Salvato')).not.toBeInTheDocument());
    expect(fetchMock.mock.calls[1][0]).toBe('/api/discovery/items/7');
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({
      status: 'listened',
    });
  });

  it('«Rimuovi» fa DELETE e toglie l’item', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [ITEM] }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    render(<SavedListPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Rimuovi' }));

    await waitFor(() => expect(screen.queryByText('Brano Salvato')).not.toBeInTheDocument());
    expect(fetchMock.mock.calls[1][0]).toBe('/api/discovery/items/7');
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE');
  });
});
