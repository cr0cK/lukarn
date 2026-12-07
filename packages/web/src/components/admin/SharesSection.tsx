import {
  SHARE_LABEL_MAX_LENGTH,
  type AdminAlbum,
  type AdminShareLink,
  type CreateShareItemInput,
} from '@lukarn/shared';
import { type FormEvent, type ReactElement, useMemo, useState } from 'react';
import { Star, X } from 'lucide-react';
import { albumScope, errorText, mediaUrl } from '../../api/client';
import {
  useAddShareItems,
  useAdminShares,
  useAlbum,
  useAlbumItems,
  useCreateShare,
  useDeleteShare,
  useRemoveShareItems,
  useRestoreShare,
  useRevokeShare,
  useUpdateShare,
} from '../../api/hooks';
import { formatLocalDateTime, formatRelative } from '../../lib/format';
import { useT, type MessageKey, type Translate } from '../../lib/i18n';
import { DateTimePicker } from '../DateTimePicker';
import { LabeledSwitch, SettingSelectField, SettingTextField } from '../FormControls';
import { FormError } from '../FormError';
import { Spinner } from '../Spinner';
import {
  Badge,
  Button,
  ConfirmDialog,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  Input,
  ResponsiveDialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from '../ui';
import { AdminSectionCard, ROW_ACTIONS_CLASS, ROW_CLASS } from './layout';

/** What the confirmation dialog is about, since revoking and deleting differ (D260825b). */
type Pending = { link: AdminShareLink; action: 'revoke' | 'delete' };

/**
 * "Shares" section: every share link this instance has issued.
 *
 * Organized into collapsible share cards with inline album/photo management,
 * comment/identification switches, and lifecycle actions.
 */
export function SharesSection({ albums }: { albums: AdminAlbum[] }): ReactElement {
  const t = useT();
  const links = useAdminShares();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [addingPhotosFor, setAddingPhotosFor] = useState<AdminShareLink | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminShareLink | null>(null);
  const [restoring, setRestoring] = useState<AdminShareLink | null>(null);
  const revoke = useRevokeShare();
  const remove = useDeleteShare();
  const updateShare = useUpdateShare();
  const addItems = useAddShareItems();
  const removeItems = useRemoveShareItems();

  const toggleExpanded = (id: string): void => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const confirm = (): void => {
    if (!pending) return;
    setConfirmError(null);
    const done = {
      onSuccess: () => setPending(null),
      onError: (err: unknown) => setConfirmError(errorText(err, t('common.saveFailed'))),
    };
    if (pending.action === 'revoke') revoke.mutate(pending.link.token, done);
    else remove.mutate(pending.link.token, done);
  };

  const filteredLinks = useMemo(() => {
    if (!links.data) return [];
    if (!search.trim()) return links.data;
    const q = search.trim().toLowerCase();
    return links.data.filter((link) => {
      const label = (link.label ?? describe(link, t)).toLowerCase();
      const album = (link.albumTitle ?? link.albumId ?? '').toLowerCase();
      const media = (link.mediaName ?? '').toLowerCase();
      const token = link.token.toLowerCase();
      return label.includes(q) || album.includes(q) || media.includes(q) || token.includes(q);
    });
  }, [links.data, search, t]);

  const albumsById = useMemo(() => new Map(albums.map((album) => [album.id, album])), [albums]);

  return (
    <AdminSectionCard
      title={t('shares.title')}
      description={t('shares.intro')}
      action={
        <Button type="button" size="sm" onClick={() => setCreating(true)} disabled={creating}>
          {t('shares.new')}
        </Button>
      }
    >
      {creating && (
        <ShareForm
          albums={albums}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setSearch('');
            setCreating(false);
          }}
        />
      )}

      {links.data && links.data.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-b border-ink-850 px-4 py-3">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('shares.searchPlaceholder')}
            aria-label={t('shares.searchPlaceholder')}
            className="min-w-0 sm:w-56"
          />
        </div>
      )}

      {links.isPending && (
        <div className="px-4 py-6">
          <Spinner />
        </div>
      )}
      {links.error && (
        <div className="px-4 py-4">
          <FormError message={errorText(links.error, t('shares.createFailed'))} />
        </div>
      )}

      {links.data?.length === 0 && (
        <p className="px-4 py-6 text-sm text-ink-400">{t('shares.none')}</p>
      )}

      {links.data && links.data.length > 0 && filteredLinks.length === 0 && (
        <p className="px-4 py-6 text-sm text-ink-400">{t('shares.noSearchResults')}</p>
      )}

      {filteredLinks.map((link) => {
        const isExpanded = expandedIds.has(link.token);
        const includedAlbumIds =
          link.albumIds && link.albumIds.length > 0
            ? link.albumIds
            : link.albumId && !link.mediaId
              ? [link.albumId]
              : [];
        const photoCount = link.itemCount ?? (link.mediaId ? 1 : 0);
        const availableAlbumsToAdd = albums.filter((a) => !includedAlbumIds.includes(a.id));

        return (
          <div key={link.token} className="border-t border-ink-850">
            <div
              onClick={() => toggleExpanded(link.token)}
              className={`${ROW_CLASS} cursor-pointer px-4 py-4 transition-colors hover:bg-tint/40`}
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-100">
                  <span className="truncate">{link.label ?? describe(link, t)}</span>
                  <StateBadge state={link.state} />
                  {link.requireIdentity && (
                    <span className="rounded-full bg-ink-800 px-2 py-0.5 text-xs text-ink-300">
                      {t('shares.requireIdentity')}
                    </span>
                  )}
                </p>
                <p className="mt-1 truncate text-xs text-ink-400">
                  {t(
                    'shares.summaryStats',
                    includedAlbumIds.length,
                    photoCount,
                    link.openingCount,
                    link.subscriberCount ?? 0,
                  )}{' '}
                  ·{' '}
                  {link.kind === 'selection'
                    ? t('shares.selectionItemCount', link.itemCount ?? 0)
                    : `${link.albumTitle ?? link.albumId ?? ''}${link.mediaName ? ` — ${link.mediaName}` : ''}`}
                </p>
                <p className="mt-1 text-xs text-ink-400">
                  {t('shares.issuedBy', link.createdBy, formatLocalDateTime(link.createdAt, t))}
                  {link.expiresAt
                    ? ` · ${t('shares.expiresOn', formatLocalDateTime(link.expiresAt, t))}`
                    : ''}
                </p>
                <p className="mt-1 text-xs text-ink-400">
                  {link.openings.length === 0
                    ? t('shares.neverOpened')
                    : `${t('shares.lastOpened', formatRelative(link.openings[0]!.openedAt, t) ?? '')} · ${t('shares.openings', link.openingCount)}`}
                </p>
              </div>

              <div className={ROW_ACTIONS_CLASS} onClick={(event) => event.stopPropagation()}>
                <CopyButton token={link.token} />

                {link.state === 'live' && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditing(link)}
                    >
                      {t('shares.edit')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setConfirmError(null);
                        setPending({ link, action: 'revoke' });
                      }}
                    >
                      {t('shares.revoke')}
                    </Button>
                  </>
                )}

                {link.state === 'revoked' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRestoring(link)}
                  >
                    {t('shares.restore')}
                  </Button>
                )}

                {link.state === 'expired' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(link)}
                  >
                    {t('shares.extend')}
                  </Button>
                )}

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    setConfirmError(null);
                    setPending({ link, action: 'delete' });
                  }}
                >
                  {t('shares.delete')}
                </Button>

                <button
                  type="button"
                  onClick={() => toggleExpanded(link.token)}
                  aria-expanded={isExpanded}
                  aria-label={t(isExpanded ? 'section.collapse' : 'section.expand')}
                  className="rounded-lg p-1.5 text-ink-400 transition-colors hover:bg-tint hover:text-ink-100"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className={`size-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>
            </div>

            {isExpanded && (
              <div className="space-y-4 border-t border-ink-800/80 bg-ink-900/40 px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-800 bg-surface-base px-3 py-2">
                  <code className="truncate text-xs text-ink-300">
                    {`${window.location.origin}/s/${link.token}`}
                  </code>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`/s/${link.token}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-lg border border-ink-700 px-3 py-1.5 text-sm font-medium text-ink-200 transition-colors hover:bg-tint"
                    >
                      {t('shares.preview')}
                    </a>
                    <CopyButton token={link.token} />
                  </div>
                </div>

                {/* Included Albums */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold tracking-wider text-ink-400 uppercase">
                      {t('shares.includedAlbums')} ({includedAlbumIds.length})
                    </p>
                    {availableAlbumsToAdd.length > 0 && (
                      <Select
                        value={null}
                        onValueChange={(albumIdToAdd) => {
                          if (!albumIdToAdd) return;
                          addItems.mutate({
                            token: link.token,
                            body: { albumIds: [albumIdToAdd] },
                          });
                        }}
                      >
                        <SelectTrigger
                          aria-label={t('shares.addAlbum')}
                          className="w-auto min-w-40"
                        >
                          <SelectValue placeholder={t('shares.addAlbum')} />
                        </SelectTrigger>
                        <SelectContent>
                          {availableAlbumsToAdd.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              {a.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  {includedAlbumIds.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {includedAlbumIds.map((id) => {
                        const albumObj = albumsById.get(id);
                        const title = albumObj?.title ?? link.albumTitle ?? id;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 bg-surface-elevated px-2.5 py-1 text-sm text-ink-200"
                          >
                            <span>{title}</span>
                            <button
                              type="button"
                              aria-label={t('shares.removeAlbum', title)}
                              onClick={() =>
                                removeItems.mutate({
                                  token: link.token,
                                  body: { albumIds: [id] },
                                })
                              }
                              className="rounded p-0.5 text-ink-400 hover:bg-ink-700 hover:text-ink-100"
                            >
                              <X className="size-3.5" aria-hidden="true" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Individual Photos */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold tracking-wider text-ink-400 uppercase">
                      {t('shares.individualPhotos')} ({photoCount})
                    </p>
                    {albums.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setAddingPhotosFor(link)}
                      >
                        {t('shares.addPhotos')}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Permissions & Privacy Switches */}
                <div className="divide-y divide-ink-800 rounded-xl border border-ink-800 bg-surface-base px-4 py-1">
                  <div className="py-2">
                    <LabeledSwitch
                      checked={link.allowComments ?? true}
                      onChange={(next) =>
                        updateShare.mutate({
                          token: link.token,
                          body: { allowComments: next },
                        })
                      }
                      label={t('shares.allowComments')}
                      hint={t('shares.allowCommentsHint')}
                      disabled={updateShare.isPending}
                    />
                  </div>
                  <div className="py-2">
                    <LabeledSwitch
                      checked={link.requireIdentity ?? false}
                      onChange={(next) =>
                        updateShare.mutate({
                          token: link.token,
                          body: { requireIdentity: next },
                        })
                      }
                      label={t('shares.requireIdentity')}
                      hint={t('shares.requireIdentityHint')}
                      disabled={updateShare.isPending}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {addingPhotosFor && (
        <AddPhotosToShareModal
          link={addingPhotosFor}
          albums={albums}
          onClose={() => setAddingPhotosFor(null)}
        />
      )}

      {editing && <EditShareDialog link={editing} onClose={() => setEditing(null)} />}

      {restoring && <RestoreShareDialog link={restoring} onClose={() => setRestoring(null)} />}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !revoke.isPending && !remove.isPending) {
            setPending(null);
            setConfirmError(null);
          }
        }}
        title={pending ? (pending.link.label ?? describe(pending.link, t)) : ''}
        confirmLabel={
          pending ? t(pending.action === 'revoke' ? 'shares.revoke' : 'shares.delete') : ''
        }
        pending={revoke.isPending || remove.isPending}
        error={confirmError}
        onConfirm={confirm}
      >
        {pending && (
          <p className="text-sm text-ink-300">
            {t(pending.action === 'revoke' ? 'shares.confirmRevoke' : 'shares.confirmDelete')}
          </p>
        )}
      </ConfirmDialog>
    </AdminSectionCard>
  );
}

function AddPhotosToShareModal({
  link,
  albums,
  onClose,
}: {
  link: AdminShareLink;
  albums: AdminAlbum[];
  onClose: () => void;
}): ReactElement {
  const t = useT();
  const addItems = useAddShareItems();
  const [filterAlbumId, setFilterAlbumId] = useState(albums[0]?.id ?? '');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedItems, setSelectedItems] = useState<CreateShareItemInput[]>([]);

  const filterScope = useMemo(() => albumScope(filterAlbumId), [filterAlbumId]);
  const albumDetail = useAlbum(filterAlbumId);
  const favoriteIds = useMemo(
    () => new Set(albumDetail.data?.favoriteMediaIds ?? []),
    [albumDetail.data?.favoriteMediaIds],
  );
  const { items: albumPhotos, isPending: loadingPhotos } = useAlbumItems(
    filterScope,
    'desc',
    Boolean(filterAlbumId),
  );

  const displayedPhotos = useMemo(
    () => (onlyFavorites ? albumPhotos.filter((photo) => favoriteIds.has(photo.id)) : albumPhotos),
    [albumPhotos, onlyFavorites, favoriteIds],
  );

  const selectedMediaIds = useMemo(
    () => new Set(selectedItems.map((item) => item.mediaId)),
    [selectedItems],
  );

  const togglePhoto = (mediaId: string): void => {
    setSelectedItems((current) => {
      if (current.some((item) => item.mediaId === mediaId)) {
        return current.filter((item) => item.mediaId !== mediaId);
      }
      return [...current, { albumId: filterAlbumId, mediaId }];
    });
  };

  return (
    <ResponsiveDialog
      open
      onClose={onClose}
      title={t('shares.addPhotos')}
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={selectedItems.length === 0 || addItems.isPending}
            onClick={() => {
              addItems.mutate(
                { token: link.token, body: { items: selectedItems } },
                { onSuccess: onClose },
              );
            }}
          >
            {t('shares.addToShare')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Select value={filterAlbumId} onValueChange={setFilterAlbumId}>
            <SelectTrigger aria-label={t('shares.filterAlbum')} className="w-auto min-w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {albums.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant={onlyFavorites ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setOnlyFavorites((v) => !v)}
            aria-pressed={onlyFavorites}
            className={
              onlyFavorites ? 'border-warning text-warning-text bg-warning-soft' : undefined
            }
          >
            <Star
              className="size-4"
              fill={onlyFavorites ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {t('shares.filterFavoritesOnly')}
          </Button>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-xl border border-ink-800 bg-ink-900/50 p-3">
          {loadingPhotos && <Spinner />}
          {!loadingPhotos && displayedPhotos.length === 0 && (
            <p className="py-6 text-center text-xs text-ink-400">{t('shares.noPhotosInAlbum')}</p>
          )}
          {!loadingPhotos && displayedPhotos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {displayedPhotos.map((photo) => {
                const isSelected = selectedMediaIds.has(photo.id);
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => togglePhoto(photo.id)}
                    className={`group relative aspect-square overflow-hidden rounded-lg bg-ink-800 ${
                      isSelected ? 'ring-2 ring-accent' : ''
                    }`}
                  >
                    <img
                      src={mediaUrl.thumb(photo.id, 320, photo.version, filterScope)}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ResponsiveDialog>
  );
}

function RestoreShareDialog({
  link,
  onClose,
}: {
  link: AdminShareLink;
  onClose: () => void;
}): ReactElement {
  const t = useT();
  const restore = useRestoreShare();

  const isPastExpiry = Boolean(link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now());
  const [expiresAt, setExpiresAt] = useState<string | null>(() => {
    if (isPastExpiry) {
      const d = new Date(Date.now() + 30 * 86_400_000);
      d.setSeconds(0, 0);
      return d.toISOString();
    }
    return link.expiresAt;
  });

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    restore.mutate(
      {
        token: link.token,
        body: { expiresAt },
      },
      {
        onSuccess: () => {
          toast.success(t('shares.restoreSuccess'));
          onClose();
        },
        onError: (error) => {
          toast.error(errorText(error, t('shares.restoreFailed')));
        },
      },
    );
  };

  return (
    <ResponsiveDialog
      open
      onClose={() => {
        if (!restore.isPending) onClose();
      }}
      title={t('shares.restoreTitle')}
      description={`${link.label ?? describe(link, t)} · ${
        link.kind === 'selection'
          ? t('shares.selectionItemCount', link.itemCount ?? 0)
          : (link.albumTitle ?? link.albumId ?? '')
      }`}
      maxWidthClass="md:max-w-md"
    >
      <form onSubmit={submit} className="space-y-4">
        <p className="text-xs text-ink-300">
          {isPastExpiry ? t('shares.restoreExpiredWarning') : t('shares.confirmRestore')}
        </p>

        <DateTimePicker
          id="restore-share-expires"
          label={t('shares.expiresAt')}
          value={expiresAt}
          onChange={setExpiresAt}
          hint={t('shares.expiresHint')}
          disabled={restore.isPending}
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={restore.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" size="sm" disabled={restore.isPending}>
            {t('shares.restore')}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}

function EditShareDialog({
  link,
  onClose,
}: {
  link: AdminShareLink;
  onClose: () => void;
}): ReactElement {
  const t = useT();
  const update = useUpdateShare();

  const [label, setLabel] = useState(link.label ?? '');
  const [expiresAt, setExpiresAt] = useState<string | null>(link.expiresAt);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    update.mutate(
      {
        token: link.token,
        body: {
          label: label.trim() || null,
          expiresAt,
        },
      },
      {
        onSuccess: () => {
          onClose();
        },
        onError: (error) => {
          toast.error(errorText(error, t('shares.updateFailed')));
        },
      },
    );
  };

  return (
    <ResponsiveDialog
      open
      onClose={() => {
        if (!update.isPending) onClose();
      }}
      title={t('shares.editTitle')}
      description={
        link.kind === 'selection'
          ? t('shares.selectionItemCount', link.itemCount ?? 0)
          : `${link.albumTitle ?? link.albumId ?? ''}${link.mediaName ? ` — ${link.mediaName}` : ''}`
      }
      maxWidthClass="md:max-w-md"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field>
          <FieldLabel htmlFor="edit-share-label">{t('shares.label')}</FieldLabel>
          <FieldControl>
            <Input
              id="edit-share-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value.slice(0, SHARE_LABEL_MAX_LENGTH))}
              disabled={update.isPending}
            />
          </FieldControl>
          <FieldDescription>{t('shares.labelHint')}</FieldDescription>
        </Field>

        <DateTimePicker
          id="edit-share-expires"
          label={t('shares.expiresAt')}
          value={expiresAt}
          onChange={setExpiresAt}
          hint={t('shares.expiresHint')}
          disabled={update.isPending}
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={update.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" size="sm" disabled={update.isPending}>
            {t('shares.save')}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}

type ShareMode = 'album' | 'selection';

function ShareForm({
  albums,
  onClose,
  onCreated,
}: {
  albums: AdminAlbum[];
  onClose?: () => void;
  onCreated?: () => void;
}): ReactElement {
  const t = useT();
  const create = useCreateShare();
  const [mode, setMode] = useState<ShareMode>('album');
  const [albumId, setAlbumId] = useState(albums[0]?.id ?? '');
  const [mediaId, setMediaId] = useState('');
  const [label, setLabel] = useState('');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [allowComments, setAllowComments] = useState(true);
  const [requireIdentity, setRequireIdentity] = useState(false);

  // Selection mode state
  const [filterAlbumId, setFilterAlbumId] = useState(albums[0]?.id ?? '');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedItems, setSelectedItems] = useState<CreateShareItemInput[]>([]);

  const filterScope = useMemo(() => albumScope(filterAlbumId), [filterAlbumId]);
  const albumDetail = useAlbum(filterAlbumId);
  const favoriteIds = useMemo(
    () => new Set(albumDetail.data?.favoriteMediaIds ?? []),
    [albumDetail.data?.favoriteMediaIds],
  );
  const {
    items: albumPhotos,
    isPending: loadingPhotos,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useAlbumItems(filterScope, 'desc', mode === 'selection' && Boolean(filterAlbumId));

  const displayedPhotos = useMemo(
    () => (onlyFavorites ? albumPhotos.filter((photo) => favoriteIds.has(photo.id)) : albumPhotos),
    [albumPhotos, onlyFavorites, favoriteIds],
  );

  const selectedMediaIds = useMemo(
    () => new Set(selectedItems.map((item) => item.mediaId)),
    [selectedItems],
  );

  const togglePhoto = (mediaIdToToggle: string): void => {
    setSelectedItems((current) => {
      if (current.some((item) => item.mediaId === mediaIdToToggle)) {
        return current.filter((item) => item.mediaId !== mediaIdToToggle);
      }
      return [...current, { albumId: filterAlbumId, mediaId: mediaIdToToggle }];
    });
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const payload =
      mode === 'selection'
        ? {
            items: selectedItems,
            label: label.trim() || null,
            expiresAt,
            allowComments,
            requireIdentity,
          }
        : {
            albumId,
            mediaId: mediaId.trim() || null,
            label: label.trim() || null,
            expiresAt,
            allowComments,
            requireIdentity,
          };

    create.mutate(payload, {
      onSuccess: () => {
        setMediaId('');
        setLabel('');
        setExpiresAt(null);
        setSelectedItems([]);
        toast.success(t('shares.createSuccess'));
        onCreated?.();
      },
      onError: (error) => toast.error(errorText(error, t('shares.createFailed'))),
    });
  };

  const canSubmit = mode === 'selection' ? selectedItems.length > 0 : Boolean(albumId);

  return (
    <form
      onSubmit={submit}
      className="grid gap-4 border-b border-ink-850 bg-ink-900/40 px-4 py-4 sm:grid-cols-2"
    >
      <Tabs
        value={mode}
        onValueChange={(next) => setMode(next as ShareMode)}
        className="sm:col-span-2"
      >
        <TabsList>
          <TabsTrigger value="album">{t('shares.modeWholeAlbum')}</TabsTrigger>
          <TabsTrigger value="selection">{t('shares.modePhotoSelection')}</TabsTrigger>
        </TabsList>

        <TabsContent value="album" className="mt-4 grid gap-4 sm:grid-cols-2">
          <SettingSelectField
            id="share-album"
            label={t('shares.album')}
            value={albumId}
            options={albums.map((album) => ({ value: album.id, label: album.title }))}
            onChange={setAlbumId}
            disabled={create.isPending}
          />
          <SettingTextField
            id="share-media"
            label={t('shares.mediaId')}
            value={mediaId}
            onChange={setMediaId}
            hint={t('shares.mediaHint')}
            disabled={create.isPending}
          />
        </TabsContent>

        <TabsContent value="selection" className="mt-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-wrap items-end gap-2">
              <Field className="w-full min-w-0 sm:w-64">
                <FieldLabel htmlFor="share-filter-album">{t('shares.filterAlbum')}</FieldLabel>
                <Select
                  value={filterAlbumId}
                  onValueChange={setFilterAlbumId}
                  disabled={create.isPending}
                >
                  <FieldControl>
                    <SelectTrigger id="share-filter-album">
                      <SelectValue />
                    </SelectTrigger>
                  </FieldControl>
                  <SelectContent>
                    {albums.map((album) => (
                      <SelectItem key={album.id} value={album.id}>
                        {album.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Button
                type="button"
                variant={onlyFavorites ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setOnlyFavorites((v) => !v)}
                aria-pressed={onlyFavorites}
                className={
                  onlyFavorites ? 'border-warning bg-warning-soft text-warning-text' : undefined
                }
              >
                <Star
                  className="size-4"
                  fill={onlyFavorites ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                {t('shares.filterFavoritesOnly')}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2 pb-1 sm:justify-end">
              <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
                {t('shares.selectedCount', selectedItems.length)}
              </span>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedItems([])}
                  className="text-xs text-ink-400 transition-colors hover:text-ink-200"
                >
                  {t('shares.clearSelection')}
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-ink-400">{t('shares.selectPhotosHint')}</p>

          <div className="max-h-80 overflow-y-auto rounded-xl border border-ink-800 bg-ink-900/50 p-3">
            {loadingPhotos && (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            )}
            {!loadingPhotos && displayedPhotos.length === 0 && (
              <p className="py-8 text-center text-xs text-ink-400">{t('shares.noPhotosInAlbum')}</p>
            )}
            {!loadingPhotos && displayedPhotos.length > 0 && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {displayedPhotos.map((photo) => {
                  const isSelected = selectedMediaIds.has(photo.id);
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => togglePhoto(photo.id)}
                      className={`group relative aspect-square overflow-hidden rounded-lg bg-ink-800 transition-all ${
                        isSelected
                          ? 'ring-2 ring-accent ring-offset-2 ring-offset-ink-900'
                          : 'hover:opacity-90'
                      }`}
                    >
                      <img
                        src={mediaUrl.thumb(photo.id, 320, photo.version, filterScope)}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                      <div
                        className={`absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full transition-colors ${
                          isSelected
                            ? 'bg-accent text-accent-ink shadow'
                            : 'border border-white/80 bg-black/40 opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {isSelected && (
                          <svg
                            className="size-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            {hasNextPage && (
              <div className="flex justify-center pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void fetchNextPage()}
                  disabled={isFetchingNextPage}
                >
                  {isFetchingNextPage ? t('common.loading') : t('shares.loadMorePhotos')}
                </Button>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <SettingTextField
        id="share-label"
        label={t('shares.label')}
        value={label}
        onChange={(value) => setLabel(value.slice(0, SHARE_LABEL_MAX_LENGTH))}
        hint={t('shares.labelHint')}
        disabled={create.isPending}
      />
      <div className="sm:col-span-2">
        <DateTimePicker
          id="share-expires"
          label={t('shares.expiresAt')}
          value={expiresAt}
          onChange={setExpiresAt}
          hint={t('shares.expiresHint')}
          disabled={create.isPending}
        />
      </div>
      <div className="divide-y divide-ink-800 rounded-xl border border-ink-800 bg-ink-900/50 px-4 py-1 sm:col-span-2">
        <div className="py-2">
          <LabeledSwitch
            checked={allowComments}
            onChange={setAllowComments}
            label={t('shares.allowComments')}
            hint={t('shares.allowCommentsHint')}
            disabled={create.isPending}
          />
        </div>
        <div className="py-2">
          <LabeledSwitch
            checked={requireIdentity}
            onChange={setRequireIdentity}
            label={t('shares.requireIdentity')}
            hint={t('shares.requireIdentityHint')}
            disabled={create.isPending}
          />
        </div>
      </div>
      <div className="flex items-center gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={!canSubmit || create.isPending}>
          {t('shares.create')}
        </Button>
        {onClose && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={create.isPending}
          >
            {t('common.cancel')}
          </Button>
        )}
      </div>
    </form>
  );
}

function CopyButton({ token }: { token: string }): ReactElement {
  const t = useT();
  const [copied, setCopied] = useState(false);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        void navigator.clipboard.writeText(`${window.location.origin}/s/${token}`).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        });
      }}
    >
      {t(copied ? 'shares.copied' : 'shares.copy')}
    </Button>
  );
}

const STATE_LABEL: Record<AdminShareLink['state'], MessageKey> = {
  live: 'shares.stateLive',
  revoked: 'shares.stateRevoked',
  expired: 'shares.stateExpired',
};

function StateBadge({ state }: { state: AdminShareLink['state'] }): ReactElement {
  const t = useT();
  return (
    <Badge
      variant={state === 'live' ? 'default' : 'secondary'}
      className={state === 'live' ? 'bg-primary-soft text-primary' : undefined}
    >
      {t(STATE_LABEL[state])}
    </Badge>
  );
}

function describe(link: AdminShareLink, t: Translate): string {
  if (link.kind === 'selection') {
    return link.itemCount
      ? t('shares.selectionItemCount', link.itemCount)
      : t('shares.kindSelection');
  }
  return t(link.kind === 'album' ? 'shares.kindAlbum' : 'shares.kindMedia');
}
