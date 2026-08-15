import CreatePlaylistForm from '../components/CreatePlaylistForm';
import SavedItemRow from '../components/SavedItemRow';
import { STATUS_TABS, useSavedList } from '../hooks/useSavedList';

const SavedListPage = () => {
  const { status, setStatus, items, loading, loadingMore, hasMore, loadMore, error, markListened, dismiss, remove } =
    useSavedList();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">La tua lista</h1>

      <div className="flex gap-1 rounded-full bg-zinc-900 p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatus(tab.value)}
            className={`flex-1 rounded-full px-3 py-1.5 text-sm transition ${
              status === tab.value ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">{error}</p>}

      {status === 'saved' && items.length > 0 && <CreatePlaylistForm />}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-zinc-900" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-zinc-400">
          Nessun elemento in questa lista: genera scoperte dalla pagina «Scopri» e salva ciò che ti
          incuriosisce.
        </p>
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
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="rounded-full border border-zinc-700 px-4 py-2 text-sm text-zinc-200 transition hover:border-zinc-500 disabled:opacity-50"
              >
                {loadingMore ? 'Caricamento…' : 'Carica altri'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SavedListPage;
