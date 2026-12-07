import type { AdminAlbum, StorageConnectionStatus, SyncStatus } from '@lukarn/shared';
import { type ReactElement, useState } from 'react';
import { Link } from 'react-router-dom';
import { errorText } from '../../api/client';
import { useDeleteAlbum, useResync, useUpdateAlbum } from '../../api/hooks';
import { formatRelative } from '../../lib/format';
import { useT, type Translate } from '../../lib/i18n';
import { Button, ConfirmDialog, toast } from '../ui';
import { AlbumForm } from './AlbumForm';
import { AdminSectionCard, ROW_ACTIONS_CLASS, ROW_CLASS } from './layout';

const SYNC_LABELS: Record<SyncStatus, { text: Parameters<Translate>[0]; className: string }> = {
  never: { text: 'adminAlbums.statusNever', className: 'text-ink-400' },
  running: { text: 'adminAlbums.statusRunning', className: 'text-accent' },
  ok: { text: 'adminAlbums.statusOk', className: 'text-success-text' },
  error: { text: 'adminAlbums.statusError', className: 'text-destructive-text' },
};

interface AlbumsSectionProps {
  albums: AdminAlbum[];
  /**
   * The instance's storages. An album can only resynchronise if **its own** is
   * connected: with several, one revoked Drive must not grey out the button of an
   * album reading a bucket that answers perfectly well.
   */
  storage: StorageConnectionStatus[];
}

/** "Albums" section: list, create, edit, delete and resynchronise. */
export function AlbumsSection({ albums, storage }: AlbumsSectionProps): ReactElement {
  const t = useT();
  const resync = useResync();
  const remove = useDeleteAlbum();
  const update = useUpdateAlbum();

  const connected = new Set(
    storage.filter((connection) => connection.connected).map((connection) => connection.id),
  );
  const anyConnected = connected.size > 0;
  // An album is a folder of a storage, so with none declared there is nothing to
  // point at: the form would fill in completely and the server would answer
  // `unknown_storage` on the last click. Send the reader upstream instead.
  const noStorage = storage.length === 0;

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<AdminAlbum | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const startResync = (albumId?: string): void => {
    resync.mutate(albumId, {
      onSuccess: ({ started }) =>
        toast.success(
          started.length
            ? t('adminAlbums.syncStarted', started.join(', '))
            : t('adminAlbums.nothingToSync'),
        ),
      onError: (error) => toast.error(errorText(error, t('adminAlbums.syncFailed'))),
    });
  };

  /**
   * Returns cover selection to automatic. The reverse action — choosing a photo
   * — happens in the album on the photo itself: a picker here would reproduce the
   * grid without adding anything, and a cover is chosen while viewing it large.
   */
  const clearCover = (album: AdminAlbum): void => {
    update.mutate(
      { albumId: album.id, body: { coverId: null } },
      {
        onSuccess: () => toast.success(t('adminAlbums.coverCleared', album.title)),
        onError: (error) => toast.error(errorText(error, t('adminAlbums.updateFailed'))),
      },
    );
  };

  const confirmDelete = (album: AdminAlbum): void => {
    setDeleteError(null);
    remove.mutate(album.id, {
      onSuccess: () => {
        toast.success(t('adminAlbums.deleted', album.title));
        setConfirming(null);
      },
      onError: (error) => {
        setDeleteError(errorText(error, t('adminAlbums.deleteFailed')));
      },
    });
  };

  return (
    <AdminSectionCard
      title={t('adminAlbums.title')}
      description={t('adminAlbums.description')}
      action={
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => startResync(undefined)}
            disabled={!anyConnected || resync.isPending}
            title={anyConnected ? undefined : t('adminAlbums.noStorage')}
          >
            {t('adminAlbums.resyncAll')}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditing(null);
              setCreating(true);
            }}
            disabled={creating || noStorage}
            title={noStorage ? t('adminAlbums.noStorageYet') : undefined}
          >
            {t('adminAlbums.new')}
          </Button>
        </div>
      }
    >
      {creating && <AlbumForm storage={storage} onClose={() => setCreating(false)} />}

      {/* Upstream first: a reader who has connected nothing is told what to do,
          rather than left with a form whose last click cannot succeed. */}
      {noStorage ? (
        <div className="px-4 py-6 text-sm text-ink-400">
          <p>{t('adminAlbums.noStorageYet')}</p>
          <Link
            to="/admin/storage"
            className="mt-2 inline-block text-accent underline underline-offset-2"
          >
            {t('adminAlbums.noStorageLink')}
          </Link>
        </div>
      ) : (
        albums.length === 0 &&
        !creating && <p className="px-4 py-6 text-sm text-ink-400">{t('adminAlbums.none')}</p>
      )}

      {albums.map((album) =>
        editing === album.id ? (
          <AlbumForm
            key={album.id}
            album={album}
            storage={storage}
            onClose={() => setEditing(null)}
          />
        ) : (
          <div
            key={album.id}
            className={`${ROW_CLASS} border-b border-ink-850 px-4 py-3 last:border-b-0 xl:items-center`}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink-100">{album.title}</p>
              <p className="truncate text-xs text-ink-400">
                <code>{album.id}</code> · {t('adminAlbums.itemCount', album.itemCount)}
                {/* Named only when there is a choice: on a single-storage instance
                    it would be the same word under every album. */}
                {storage.length > 1
                  ? ` · ${storage.find((c) => c.id === album.connectionId)?.label ?? album.connectionId}`
                  : ''}
                {album.recursive ? ` · ${t('adminAlbums.recursive')}` : ''}
                {formatRelative(album.lastSyncAt, t)
                  ? ` · ${t('adminAlbums.syncedAgo', formatRelative(album.lastSyncAt, t)!)}`
                  : ''}
              </p>
              <p className="truncate text-xs text-ink-400">
                {album.members.length > 0
                  ? t('adminAlbums.assignedTo', album.members.join(', '))
                  : t('adminAlbums.assignedToNobody')}
              </p>
              {album.syncError && (
                <p className="mt-1 text-xs break-words text-destructive-text">{album.syncError}</p>
              )}
            </div>

            {/* Sync status opens the action group rather than closing metadata:
                it is read before deciding to resynchronise, and thus stays next
                to the button it prompts once the row stacks. */}
            <div className={ROW_ACTIONS_CLASS}>
              <span className={`mr-1 text-xs ${SYNC_LABELS[album.syncStatus].className}`}>
                {t(SYNC_LABELS[album.syncStatus].text)}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => startResync(album.id)}
                disabled={album.syncStatus === 'running' || !connected.has(album.connectionId)}
                aria-label={t('adminAlbums.resyncAlbum', album.title)}
              >
                {t('adminAlbums.resync')}
              </Button>

              {/* Its presence alone says a cover was selected: the metadata row
                  above is truncated as the window narrows, and an unseen
                  indicator is no indicator. */}
              {album.coverId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => clearCover(album)}
                  disabled={update.isPending}
                  title={t('adminAlbums.automaticCoverHint')}
                  aria-label={t('adminAlbums.automaticCoverLabel', album.title)}
                >
                  {t('adminAlbums.automaticCover')}
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCreating(false);
                  setEditing(album.id);
                }}
                aria-label={t('adminAlbums.editAlbum', album.title)}
              >
                {t('adminAlbums.edit')}
              </Button>

              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setDeleteError(null);
                  setConfirming(album);
                }}
                aria-label={t('adminAlbums.deleteAlbum', album.title)}
              >
                {t('adminAlbums.delete')}
              </Button>
            </div>
          </div>
        ),
      )}

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) {
            setConfirming(null);
            setDeleteError(null);
          }
        }}
        title={confirming ? t('adminAlbums.confirmTitle', confirming.title) : ''}
        confirmLabel={t('adminAlbums.confirmButton')}
        pending={remove.isPending}
        error={deleteError}
        onConfirm={() => {
          if (confirming) confirmDelete(confirming);
        }}
      >
        {confirming && (
          <>
            <p>{t('adminAlbums.confirmMedia', confirming.itemCount)}</p>
            {/* An album may read the whole of what its storage declares, in which case
                there is no folder to name — and naming Drive here stopped being right
                the day a bucket could serve an album. */}
            <p className="break-all text-ink-200">
              {confirming.folderId
                ? t('adminAlbums.confirmKeeps', confirming.folderId)
                : t('adminAlbums.confirmKeepsAll')}
            </p>
          </>
        )}
      </ConfirmDialog>
    </AdminSectionCard>
  );
}
