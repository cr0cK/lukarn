import {
  SHARE_LABEL_MAX_LENGTH,
  type AdminShareLink,
  type CreateShareItemInput,
} from '@lukarn/shared';
import {
  type FormEvent,
  type ReactElement,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { errorText } from '../api/client';
import { useAddShareItems, useAdminAlbums, useAdminShares, useCreateShare } from '../api/hooks';
import { useT } from '../lib/i18n';
import { LabeledSwitch } from './FormControls';
import { FormError } from './FormError';
import { Spinner } from './Spinner';
import {
  Button,
  Field,
  FieldControl,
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
} from './ui';

interface ShareModalProps {
  albumId?: string | null;
  albumTitle?: string;
  mediaId?: string | null;
  mediaName?: string | null;
  items?: CreateShareItemInput[] | null;
  initialMode?: 'new' | 'existing';
  isOpen: boolean;
  onClose: () => void;
  openerRef?: RefObject<HTMLElement | null>;
}

type ExpiryOption = '7d' | '30d' | 'never';

/**
 * Contextual share modal: lets an administrator issue and copy a link to an album,
 * a single photograph, or a multi-photo selection, or append items to an existing share.
 */
export function ShareModal({
  albumId,
  albumTitle,
  mediaId,
  mediaName,
  items,
  initialMode = 'new',
  isOpen,
  onClose,
  openerRef,
}: ShareModalProps): ReactElement {
  const t = useT();
  const create = useCreateShare();
  const addItems = useAddShareItems();
  const { data: existingShares = [] } = useAdminShares();
  const { data: adminAlbums = [] } = useAdminAlbums();

  const activeShares = useMemo(() => {
    if (!isOpen) return [];
    const now = Date.now();
    return existingShares.filter(
      (s) => !s.revokedAt && (!s.expiresAt || new Date(s.expiresAt).getTime() > now),
    );
  }, [existingShares, isOpen]);

  const [mode, setMode] = useState<'new' | 'existing'>(initialMode);
  const [targetShareToken, setTargetShareToken] = useState<string>('');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [label, setLabel] = useState('');
  const [expiry, setExpiry] = useState<ExpiryOption>('30d');
  const [allowComments, setAllowComments] = useState(true);
  const [requireIdentity, setRequireIdentity] = useState(false);
  const [created, setCreated] = useState<AdminShareLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOpenRef = useRef(isOpen);
  const wasOpenRef = useRef(isOpen);
  const submitEpochRef = useRef(0);
  isOpenRef.current = isOpen;

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!isOpen) {
      submitEpochRef.current += 1;
      setMode(initialMode);
      setTargetShareToken('');
      setLabel('');
      setExpiry('30d');
      setAllowComments(true);
      setRequireIdentity(false);
      setCreated(null);
      setCopied(false);
      setError(null);
      return;
    }

    if (justOpened) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    if (activeShares[0] && !targetShareToken) {
      setTargetShareToken(activeShares[0].token);
    }
    if (adminAlbums[0] && !selectedAlbumId) {
      setSelectedAlbumId(adminAlbums[0].id);
    }
  }, [isOpen, activeShares, adminAlbums, targetShareToken, selectedAlbumId]);

  const isSelection = Boolean(items && items.length > 0);
  const isMedia = Boolean(mediaId);
  const hasContextTarget = Boolean(albumId || isMedia || isSelection);
  const showModeTabs = hasContextTarget && (activeShares.length > 0 || mode === 'existing');
  const effectiveMode = hasContextTarget ? mode : 'new';
  const modalTitle = t(
    isSelection
      ? 'shares.shareSelection'
      : isMedia
        ? 'shares.sharePhoto'
        : hasContextTarget
          ? 'shares.shareAlbum'
          : 'shares.createTab',
  );
  const targetName = isSelection
    ? t('shares.selectedCount', items!.length)
    : isMedia
      ? (mediaName ?? mediaId)
      : (albumTitle ?? albumId ?? null);

  const getExpiresAt = (): string | null => {
    if (expiry === '7d') return new Date(Date.now() + 7 * 86_400_000).toISOString();
    if (expiry === '30d') return new Date(Date.now() + 30 * 86_400_000).toISOString();
    return null;
  };

  const copyUrl = async (token: string): Promise<void> => {
    const url = `${window.location.origin}/s/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard access rejected by browser
    }
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    setError(null);

    if (effectiveMode === 'existing') {
      const shareToken = resolvedTargetToken;
      const selectedShare = activeShares.find((s) => s.token === shareToken);
      const isExpiredNow =
        selectedShare?.expiresAt != null &&
        new Date(selectedShare.expiresAt).getTime() <= Date.now();
      if (!shareToken || !selectedShare || selectedShare.revokedAt || isExpiredNow) {
        setError(t('shares.updateFailed'));
        return;
      }
      const body = isSelection
        ? { items: items! }
        : isMedia && albumId
          ? { items: [{ albumId, mediaId: mediaId! }] }
          : albumId
            ? { albumIds: [albumId] }
            : {};
      const requestEpoch = submitEpochRef.current;
      addItems.mutate(
        { token: shareToken, body },
        {
          onSuccess: () => {
            if (!isOpenRef.current || requestEpoch !== submitEpochRef.current) return;
            onClose();
          },
          onError: (err) => {
            if (!isOpenRef.current || requestEpoch !== submitEpochRef.current) return;
            setError(errorText(err, t('shares.updateFailed')));
          },
        },
      );
      return;
    }

    const resolvedAlbumId = albumId ?? selectedAlbumId ?? adminAlbums[0]?.id ?? '';
    const body = isSelection
      ? {
          items: items!,
          label: label.trim() || null,
          expiresAt: getExpiresAt(),
          allowComments,
          requireIdentity,
        }
      : {
          albumId: resolvedAlbumId,
          mediaId: mediaId ?? null,
          label: label.trim() || null,
          expiresAt: getExpiresAt(),
          allowComments,
          requireIdentity,
        };

    const requestEpoch = submitEpochRef.current;
    create.mutate(body, {
      onSuccess: (link) => {
        if (!isOpenRef.current || requestEpoch !== submitEpochRef.current) return;
        setCreated(link);
        void copyUrl(link.token);
      },
      onError: (err) => {
        if (!isOpenRef.current || requestEpoch !== submitEpochRef.current) return;
        setError(errorText(err, t('shares.createFailed')));
      },
    });
  };

  const isPending = create.isPending || addItems.isPending;
  const handleClose = (): void => {
    if (isPending) return;
    onClose();
  };
  const shareUrl = created ? `${window.location.origin}/s/${created.token}` : '';
  // Never silently retarget a different audience if the chosen share expires or is revoked mid-edit.
  const resolvedTargetToken = targetShareToken
    ? activeShares.some((s) => s.token === targetShareToken)
      ? targetShareToken
      : ''
    : (activeShares[0]?.token ?? '');
  const resolvedAlbumSelectId = selectedAlbumId || adminAlbums[0]?.id || '';

  return (
    <ResponsiveDialog
      open={isOpen}
      onClose={handleClose}
      openerRef={openerRef}
      title={modalTitle}
      description={targetName ?? undefined}
      maxWidthClass="md:max-w-md"
    >
      <div className="space-y-4">
        <FormError message={error} />

        {created ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-success bg-success-soft p-3 text-sm text-success-text">
              {t('shares.shareCreated')}
            </div>

            <Field>
              <FieldLabel htmlFor="share-link-url">{t('shares.title')}</FieldLabel>
              <div className="flex gap-2">
                <FieldControl>
                  <Input
                    id="share-link-url"
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.target.select()}
                    className="min-w-0 flex-1 select-all"
                  />
                </FieldControl>
                <Button
                  type="button"
                  onClick={() => void copyUrl(created.token)}
                  className="whitespace-nowrap"
                >
                  {t(copied ? 'shares.copied' : 'shares.copy')}
                </Button>
              </div>
            </Field>

            <div className="flex justify-end pt-2">
              <Button type="button" variant="outline" onClick={handleClose}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {(() => {
              const existingPanel = (
                <Field>
                  <FieldLabel htmlFor="share-modal-target">{t('shares.targetShare')}</FieldLabel>
                  <Select
                    value={resolvedTargetToken}
                    onValueChange={setTargetShareToken}
                    disabled={isPending}
                  >
                    <FieldControl>
                      <SelectTrigger id="share-modal-target">
                        <SelectValue />
                      </SelectTrigger>
                    </FieldControl>
                    <SelectContent>
                      {activeShares.map((s) => (
                        <SelectItem key={s.token} value={s.token}>
                          {s.label || s.albumTitle || t('shares.selectionDefaultTitle')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              );

              const newPanel = (
                <>
                  <p className="text-xs text-ink-400">{t('shares.shareDialogIntro')}</p>

                  {!hasContextTarget && adminAlbums.length > 0 && (
                    <Field>
                      <FieldLabel htmlFor="share-modal-album">{t('shares.album')}</FieldLabel>
                      <Select
                        value={resolvedAlbumSelectId}
                        onValueChange={setSelectedAlbumId}
                        disabled={isPending}
                      >
                        <FieldControl>
                          <SelectTrigger id="share-modal-album">
                            <SelectValue />
                          </SelectTrigger>
                        </FieldControl>
                        <SelectContent>
                          {adminAlbums.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              {a.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}

                  <Field>
                    <FieldLabel htmlFor="share-modal-label">{t('shares.label')}</FieldLabel>
                    <FieldControl>
                      <Input
                        id="share-modal-label"
                        type="text"
                        value={label}
                        onChange={(e) => setLabel(e.target.value.slice(0, SHARE_LABEL_MAX_LENGTH))}
                        placeholder={t('shares.labelHint')}
                        disabled={isPending}
                      />
                    </FieldControl>
                  </Field>

                  <Field>
                    <FieldLabel>{t('shares.expiresAt')}</FieldLabel>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['7d', 'shares.expiry7Days'],
                          ['30d', 'shares.expiry30Days'],
                          ['never', 'shares.expiryNever'],
                        ] as const
                      ).map(([key, labelKey]) => (
                        <Button
                          key={key}
                          type="button"
                          variant={expiry === key ? 'secondary' : 'outline'}
                          onClick={() => setExpiry(key)}
                          disabled={isPending}
                          aria-pressed={expiry === key}
                          className={
                            expiry === key
                              ? 'border-primary bg-primary-soft text-primary'
                              : undefined
                          }
                        >
                          {t(labelKey)}
                        </Button>
                      ))}
                    </div>
                  </Field>

                  <div className="divide-y divide-ink-800 rounded-xl border border-ink-800 bg-surface-elevated px-4 py-1">
                    <div className="py-2">
                      <LabeledSwitch
                        checked={allowComments}
                        onChange={setAllowComments}
                        label={t('shares.allowComments')}
                        hint={t('shares.allowCommentsHint')}
                        disabled={isPending}
                      />
                    </div>
                    <div className="py-2">
                      <LabeledSwitch
                        checked={requireIdentity}
                        onChange={setRequireIdentity}
                        label={t('shares.requireIdentity')}
                        hint={t('shares.requireIdentityHint')}
                        disabled={isPending}
                      />
                    </div>
                  </div>
                </>
              );

              if (showModeTabs) {
                return (
                  <Tabs value={mode} onValueChange={(next) => setMode(next as 'new' | 'existing')}>
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="new">{t('shares.modeCreateNew')}</TabsTrigger>
                      <TabsTrigger value="existing">{t('shares.modeAddToExisting')}</TabsTrigger>
                    </TabsList>
                    <TabsContent value="new" className="mt-4 space-y-4">
                      {newPanel}
                    </TabsContent>
                    <TabsContent value="existing" className="mt-4 space-y-4">
                      {existingPanel}
                    </TabsContent>
                  </Tabs>
                );
              }

              return newPanel;
            })()}

            <div className="flex justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={handleClose} disabled={isPending}>
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isPending || (effectiveMode === 'existing' && !resolvedTargetToken)}
              >
                {isPending ? (
                  <Spinner />
                ) : (
                  t(effectiveMode === 'existing' ? 'shares.addToShare' : 'shares.create')
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </ResponsiveDialog>
  );
}
