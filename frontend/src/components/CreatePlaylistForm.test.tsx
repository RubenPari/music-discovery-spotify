import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStore } from '../api/client';
import CreatePlaylistForm from './CreatePlaylistForm';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('CreatePlaylistForm', () => {
  beforeEach(() => {
    tokenStore.set('access', 'refresh');
    vi.restoreAllMocks();
  });

  it('crea la playlist e mostra il link', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          spotify_playlist_id: 'pl-1',
          spotify_url: 'https://open.spotify.com/playlist/pl-1',
          tracks_added: 3,
        },
        201
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<CreatePlaylistForm />);
    await userEvent.type(screen.getByPlaceholderText('Nome della playlist'), 'Scoperte');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Crea playlist' }));

    expect(await screen.findByText(/Playlist creata con 3 brani/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'aprila in Spotify' })).toHaveAttribute(
      'href',
      'https://open.spotify.com/playlist/pl-1'
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
      name: 'Scoperte',
      public: true,
    });
  });

  it('su 400 mostra il messaggio "nessun brano salvato"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ detail: 'no_saved_tracks' }, 400))
    );

    render(<CreatePlaylistForm />);
    await userEvent.type(screen.getByPlaceholderText('Nome della playlist'), 'X');
    await userEvent.click(screen.getByRole('button', { name: 'Crea playlist' }));

    expect(await screen.findByText(/Nessun brano salvato/)).toBeInTheDocument();
  });
});
