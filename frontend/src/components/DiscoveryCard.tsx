import { Check, ExternalLink, Music, Play, X } from 'lucide-react';
import { useState } from 'react';
import type { DiscoveryItem } from '../hooks/useDiscoveryEngine';
import Button, { buttonClass } from './ui/Button';
import Panel from './ui/Panel';

interface Props {
  item: DiscoveryItem;
  onSave: (item: DiscoveryItem) => void;
  onDismiss: (item: DiscoveryItem) => void;
}

const DiscoveryCard = ({ item, onSave, onDismiss }: Props) => {
  const [showEmbed, setShowEmbed] = useState(false);

  return (
    <Panel className="group flex flex-col overflow-hidden">
      <div className="relative aspect-square w-full overflow-hidden">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-white/5 text-faint">
            <Music className="h-10 w-10" aria-hidden />
          </div>
        )}

        {/* Il titolo poggia sulla cover: overlay scuro per il contrasto. */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-3 pt-10">
          <p className="truncate font-semibold text-white" title={item.name}>
            {item.name}
          </p>
          {item.artist_name && <p className="truncate text-sm text-white/70">{item.artist_name}</p>}
        </div>

        {/* Su touch niente hover: le azioni restano visibili sotto sm. */}
        <div className="absolute right-2 top-2 flex gap-1.5 transition focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
          <Button
            onClick={() => setShowEmbed((v) => !v)}
            aria-label={showEmbed ? 'Nascondi player' : 'Ascolta'}
            title={showEmbed ? 'Nascondi player' : 'Ascolta'}
            className="bg-black/50 backdrop-blur"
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
            aria-label="Apri in Spotify"
            title="Apri in Spotify"
            className={`${buttonClass('ghost', 'sm', true)} bg-black/50 backdrop-blur`}
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3">
        <p className="line-clamp-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-muted">
          {item.reason}
        </p>

        {showEmbed && (
          <iframe
            src={`https://open.spotify.com/embed/${item.item_type}/${item.spotify_id}`}
            title={`Anteprima di ${item.name}`}
            className="h-20 w-full rounded-xl border-0"
            allow="encrypted-media"
            loading="lazy"
          />
        )}

        <div className="mt-auto flex gap-2">
          <Button
            variant="primary"
            onClick={() => onSave(item)}
            className="flex-1"
            icon={<Check className="h-4 w-4" aria-hidden />}
          >
            Salva
          </Button>
          <Button
            onClick={() => onDismiss(item)}
            className="flex-1"
            icon={<X className="h-4 w-4" aria-hidden />}
          >
            Scarta
          </Button>
        </div>
      </div>
    </Panel>
  );
};

export default DiscoveryCard;
