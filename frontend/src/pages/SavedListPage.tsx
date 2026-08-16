import { ListMusic } from 'lucide-react';
import CreatePlaylistForm from '../components/CreatePlaylistForm';
import SavedItemRow from '../components/SavedItemRow';
import Banner from '../components/ui/Banner';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { cx } from '../components/ui/cx';
import { STATUS_TABS, useSavedList } from '../hooks/useSavedList';

const SavedListPage = () => {
  const {
    status,
    setStatus,
    items,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    error,
    markListened,
    dismiss,
    remove,
  } = useSavedList();

  return (
    <div className="space-y-6">
      <div>
        <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-accent">
          <ListMusic className="h-3.5 w-3.5" aria-hidden />
          Libreria personale
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">La tua lista</h1>
      </div>

      <div className="glass flex gap-1 p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={status === tab.value}
            onClick={() => setStatus(tab.value)}
            className={cx(
              'flex-1 rounded-full px-3 py-2 text-sm transition',
              status === tab.value
                ? 'bg-accent-soft font-semibold text-accent'
                : 'text-muted hover:text-ink'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      {status === 'saved' && items.length > 0 && <CreatePlaylistForm />}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ListMusic className="h-5 w-5" aria-hidden />}
          title="Lista vuota"
          description="Nessun elemento in questa lista: genera scoperte dalla pagina «Scopri» e salva ciò che ti incuriosisce."
        />
      ) : (
        <>
          <div className="space-y-3">
            {items.map((item) => (
              <SavedItemRow
                key={item.id}
                item={item}
                onMarkListened={(i) => markListened(i).catch(() => {})}
                onDismiss={(i) => dismiss(i).catch(() => {})}
                onRemove={(i) => remove(i).catch(() => {})}
              />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center">
              <Button size="md" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? 'Caricamento…' : 'Carica altri'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SavedListPage;
