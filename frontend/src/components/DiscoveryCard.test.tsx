import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { DiscoveryItem } from '../hooks/useDiscoveryEngine';
import DiscoveryCard from './DiscoveryCard';

const ITEM: DiscoveryItem = {
  spotify_id: 'abc123',
  item_type: 'track',
  name: 'Brano Test',
  artist_name: 'Artista Test',
  image_url: 'https://img.example.com/cover.jpg',
  spotify_url: 'https://open.spotify.com/track/abc123',
  uri: 'spotify:track:abc123',
  reason: 'Perché ascolti Noto (genere: rock)',
};

describe('DiscoveryCard', () => {
  it('mostra nome, artista e motivazione', () => {
    render(<DiscoveryCard item={ITEM} onSave={() => {}} onDismiss={() => {}} />);
    expect(screen.getByText('Brano Test')).toBeInTheDocument();
    expect(screen.getByText('Artista Test')).toBeInTheDocument();
    expect(screen.getByText(/Perché ascolti Noto/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apri in Spotify' })).toHaveAttribute(
      'href',
      ITEM.spotify_url
    );
  });

  it('il toggle Ascolta mostra l’embed Spotify', async () => {
    render(<DiscoveryCard item={ITEM} onSave={() => {}} onDismiss={() => {}} />);
    expect(document.querySelector('iframe')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Ascolta' }));
    const iframe = document.querySelector('iframe');
    expect(iframe).toHaveAttribute('src', 'https://open.spotify.com/embed/track/abc123');

    await userEvent.click(screen.getByRole('button', { name: 'Nascondi player' }));
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('Salva e Scarta chiamano le callback con l’item', async () => {
    const onSave = vi.fn();
    const onDismiss = vi.fn();
    render(<DiscoveryCard item={ITEM} onSave={onSave} onDismiss={onDismiss} />);

    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(onSave).toHaveBeenCalledWith(ITEM);

    await userEvent.click(screen.getByRole('button', { name: 'Scarta' }));
    expect(onDismiss).toHaveBeenCalledWith(ITEM);
  });
});
