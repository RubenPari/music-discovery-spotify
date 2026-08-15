import { useState } from 'react';
import type { SavedItem } from '../hooks/useSavedList';

interface Props {
  item: SavedItem;
  onMarkListened: (item: SavedItem) => void;
  onDismiss: (item: SavedItem) => void;
  onRemove: (item: SavedItem) => void;
}

const SavedItemRow = ({ item, onMarkListened, onDismiss, onRemove }: Props) => {
  const [showEmbed, setShowEmbed] = useState(false);

  return (
    <div className="rounded-2xl bg-zinc-900 p-4">
      <div className="flex items-center gap-4">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="h-16 w-16 rounded-xl object-cover" />
        ) : (
          <div className="h-16 w-16 rounded-xl bg-zinc-800" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-white">{item.name}</p>
          {item.artist_name && <p className="truncate text-sm text-zinc-400">{item.artist_name}</p>}
          <p className="mt-1 truncate text-xs text-zinc-500">{item.reason}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 text-xs">
          <button
            onClick={() => setShowEmbed((v) => !v)}
            className="rounded-full border border-zinc-700 px-2.5 py-1 text-zinc-300 transition hover:border-zinc-500"
          >
            {showEmbed ? 'Nascondi' : 'Ascolta'}
          </button>
          <a
            href={item.spotify_url}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-zinc-700 px-2.5 py-1 text-zinc-300 transition hover:border-zinc-500"
          >
            Spotify
          </a>
          {item.status === 'saved' && (
            <>
              <button
                onClick={() => onMarkListened(item)}
                className="rounded-full bg-green-600 px-2.5 py-1 text-white transition hover:bg-green-500"
              >
                Segna come ascoltato
              </button>
              <button
                onClick={() => onDismiss(item)}
                className="rounded-full bg-zinc-800 px-2.5 py-1 text-zinc-300 transition hover:bg-zinc-700"
              >
                Scarta
              </button>
            </>
          )}
          <button
            onClick={() => onRemove(item)}
            className="rounded-full bg-zinc-800 px-2.5 py-1 text-red-400 transition hover:bg-zinc-700"
          >
            Rimuovi
          </button>
        </div>
      </div>
      {showEmbed && (
        <iframe
          src={`https://open.spotify.com/embed/${item.item_type}/${item.spotify_id}`}
          title={`Anteprima di ${item.name}`}
          className="mt-3 h-20 w-full rounded-xl border-0"
          allow="encrypted-media"
          loading="lazy"
        />
      )}
    </div>
  );
};

export default SavedItemRow;
