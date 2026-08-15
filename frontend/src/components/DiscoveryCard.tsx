import { useState } from 'react';
import type { DiscoveryItem } from '../hooks/useDiscoveryEngine';

interface Props {
  item: DiscoveryItem;
  onSave: (item: DiscoveryItem) => void;
  onDismiss: (item: DiscoveryItem) => void;
}

const DiscoveryCard = ({ item, onSave, onDismiss }: Props) => {
  const [showEmbed, setShowEmbed] = useState(false);

  return (
    <div className="flex flex-col rounded-2xl bg-zinc-900 p-4">
      {item.image_url ? (
        <img
          src={item.image_url}
          alt={item.name}
          className="mb-3 aspect-square w-full rounded-xl object-cover"
        />
      ) : (
        <div className="mb-3 aspect-square w-full rounded-xl bg-zinc-800" />
      )}

      <p className="truncate font-semibold text-white" title={item.name}>
        {item.name}
      </p>
      {item.artist_name && <p className="truncate text-sm text-zinc-400">{item.artist_name}</p>}
      <p className="mt-2 rounded-lg bg-zinc-800 px-2 py-1 text-xs text-zinc-400">{item.reason}</p>

      {showEmbed && (
        <iframe
          src={`https://open.spotify.com/embed/${item.item_type}/${item.spotify_id}`}
          title={`Anteprima di ${item.name}`}
          className="mt-3 h-20 w-full rounded-xl border-0"
          allow="encrypted-media"
          loading="lazy"
        />
      )}

      <div className="mt-3 flex items-center gap-2 text-xs">
        <button
          onClick={() => setShowEmbed((v) => !v)}
          className="rounded-full border border-zinc-700 px-2.5 py-1 text-zinc-300 transition hover:border-zinc-500"
        >
          {showEmbed ? 'Nascondi player' : 'Ascolta'}
        </button>
        <a
          href={item.spotify_url}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-zinc-700 px-2.5 py-1 text-zinc-300 transition hover:border-zinc-500"
        >
          Apri in Spotify
        </a>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          onClick={() => onSave(item)}
          className="flex-1 rounded-full bg-green-500 px-3 py-1.5 text-sm font-semibold text-black transition hover:bg-green-400"
        >
          Salva
        </button>
        <button
          onClick={() => onDismiss(item)}
          className="flex-1 rounded-full bg-zinc-800 px-3 py-1.5 text-sm text-zinc-300 transition hover:bg-zinc-700"
        >
          Scarta
        </button>
      </div>
    </div>
  );
};

export default DiscoveryCard;
