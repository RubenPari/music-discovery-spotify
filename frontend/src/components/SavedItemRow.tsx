import { Check, ExternalLink, Music, Play, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { SavedItem } from '../hooks/useSavedList';
import Button, { buttonClass } from './ui/Button';
import Panel from './ui/Panel';

interface Props {
  item: SavedItem;
  onMarkListened: (item: SavedItem) => void;
  onDismiss: (item: SavedItem) => void;
  onRemove: (item: SavedItem) => void;
}

const dateFormat = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });

const formatDate = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date);
};

const SavedItemRow = ({ item, onMarkListened, onDismiss, onRemove }: Props) => {
  const [showEmbed, setShowEmbed] = useState(false);
  const addedOn = formatDate(item.created_at);

  return (
    <Panel className="p-3">
      {/* Sotto sm le azioni vanno a capo, altrimenti schiacciano il titolo. */}
      <div className="flex flex-wrap items-center gap-3">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt=""
            loading="lazy"
            className="h-14 w-14 shrink-0 rounded-xl object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/5 text-faint">
            <Music className="h-5 w-5" aria-hidden />
          </div>
        )}

        <div className="min-w-0 flex-1 basis-40">
          <p className="truncate font-semibold text-ink">{item.name}</p>
          {item.artist_name && <p className="truncate text-sm text-muted">{item.artist_name}</p>}
          <p className="mt-0.5 truncate text-xs text-faint">
            {item.reason}
            {addedOn && <span> · salvato il {addedOn}</span>}
          </p>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Button
            onClick={() => setShowEmbed((v) => !v)}
            aria-label={showEmbed ? 'Nascondi' : 'Ascolta'}
            title={showEmbed ? 'Nascondi' : 'Ascolta'}
            icon={
              showEmbed ? (
                <X className="h-4 w-4" aria-hidden />
              ) : (
                <Play className="h-4 w-4" aria-hidden />
              )
            }
          />
          <a
            href={item.spotify_url}
            target="_blank"
            rel="noreferrer"
            aria-label="Spotify"
            title="Apri in Spotify"
            className={buttonClass('ghost', 'sm', true)}
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
          {item.status === 'saved' && (
            <>
              <Button
                variant="primary"
                onClick={() => onMarkListened(item)}
                aria-label="Segna come ascoltato"
                title="Segna come ascoltato"
                icon={<Check className="h-4 w-4" aria-hidden />}
              />
              <Button
                onClick={() => onDismiss(item)}
                aria-label="Scarta"
                title="Scarta"
                icon={<X className="h-4 w-4" aria-hidden />}
              />
            </>
          )}
          <Button
            variant="danger"
            onClick={() => onRemove(item)}
            aria-label="Rimuovi"
            title="Rimuovi"
            icon={<Trash2 className="h-4 w-4" aria-hidden />}
          />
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
    </Panel>
  );
};

export default SavedItemRow;
