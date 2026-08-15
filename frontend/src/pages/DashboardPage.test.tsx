import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStore } from '../api/client';
import DashboardPage from './DashboardPage';

const PROFILE = {
  top_genres: [
    { genre: 'rock', weight: 0.55 },
    { genre: 'jazz', weight: 0.11 },
  ],
  top_artists: [{ id: 'a1', name: 'Artista Uno', image_url: 'https://img/a1' }],
  avg_popularity: 55,
  updated_at: '2026-08-15T10:00:00Z',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('DashboardPage', () => {
  beforeEach(() => {
    tokenStore.set('access', 'refresh');
    vi.restoreAllMocks();
  });

  it('mostra generi, artisti e popolarità dal profilo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(PROFILE)));

    render(<DashboardPage />);

    expect(await screen.findByText('rock')).toBeInTheDocument();
    expect(screen.getByText('55%')).toBeInTheDocument();
    expect(screen.getByText('Artista Uno')).toBeInTheDocument();
    expect(screen.getByText(/Popolarità media/)).toBeInTheDocument();
  });

  it('il bottone sync fa POST e ricarica il profilo', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(PROFILE)) // GET iniziale
      .mockResolvedValueOnce(jsonResponse({ synced: { saved_tracks: 10 } })) // POST sync
      .mockResolvedValueOnce(jsonResponse(PROFILE)); // GET dopo sync
    vi.stubGlobal('fetch', fetchMock);

    render(<DashboardPage />);
    const button = await screen.findByRole('button', { name: 'Sincronizza libreria' });
    await userEvent.click(button);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(fetchMock.mock.calls[1][0]).toBe('/api/library/sync');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
  });

  it('con profilo vuoto invita a sincronizzare', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ top_genres: [], top_artists: [], avg_popularity: 0, updated_at: '' })
        )
    );

    render(<DashboardPage />);
    expect(await screen.findByText(/Nessun dato ancora/)).toBeInTheDocument();
  });
});
