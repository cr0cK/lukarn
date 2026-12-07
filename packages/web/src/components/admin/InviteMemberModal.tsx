import { isLocale, type AdminAlbum, type Locale } from '@lukarn/shared';
import { type FormEvent, type ReactElement, useState } from 'react';
import { errorText } from '../../api/client';
import { useInviteMember } from '../../api/hooks';
import { validateEmail } from '../../lib/adminForm';
import { localeOptions, useT } from '../../lib/i18n';
import { FormError } from '../FormError';
import {
  Button,
  Checkbox,
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  ResponsiveDialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from '../ui';
import { InviteLinkModal } from './InviteLinkModal';

interface InviteMemberModalProps {
  albums: AdminAlbum[];
  onClose: () => void;
}

/**
 * Modal dialog for inviting a member without a password.
 * Captures email, optional display name, album access list, and preferred language.
 */
export function InviteMemberModal({ albums, onClose }: InviteMemberModalProps): ReactElement {
  const t = useT();
  const invite = useInviteMember();

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [locale, setLocale] = useState<Locale>(t.locale);
  const [selectedAlbums, setSelectedAlbums] = useState<string[]>(albums.map((a) => a.id));
  const [touched, setTouched] = useState(false);
  const [offlineUrl, setOfflineUrl] = useState<string | null>(null);

  const emailError = validateEmail(email, t);

  const selectAll = (): void => {
    setSelectedAlbums(albums.map((a) => a.id));
  };

  const clearAll = (): void => {
    setSelectedAlbums([]);
  };

  const toggleAlbum = (id: string, checked: boolean): void => {
    if (checked) {
      setSelectedAlbums((prev) => [...prev, id]);
    } else {
      setSelectedAlbums((prev) => prev.filter((aId) => aId !== id));
    }
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    setTouched(true);
    if (emailError) return;

    invite.mutate(
      {
        email: email.trim(),
        displayName: displayName.trim() || undefined,
        albums: selectedAlbums,
        locale,
      },
      {
        onSuccess: (result) => {
          if (result.inviteUrl) {
            setOfflineUrl(result.inviteUrl);
          } else {
            toast.success(t('adminUsers.memberInvited', email.trim()));
            onClose();
          }
        },
      },
    );
  };

  if (offlineUrl) {
    return <InviteLinkModal inviteUrl={offlineUrl} onClose={onClose} />;
  }

  return (
    <ResponsiveDialog
      open
      onClose={() => {
        if (!invite.isPending) onClose();
      }}
      title={t('adminUsers.inviteMemberTitle')}
      description={t('adminUsers.inviteMemberExplain')}
      maxWidthClass="md:max-w-lg"
    >
      <div className="space-y-4">
        {invite.error && (
          <FormError message={errorText(invite.error, t('adminUsers.inviteFailed'))} />
        )}

        <form onSubmit={submit} className="space-y-4">
          <Field error={touched ? emailError : null}>
            <FieldLabel htmlFor="member-email">{t('adminUsers.memberEmail')}</FieldLabel>
            <FieldControl>
              <Input
                id="member-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoFocus
                disabled={invite.isPending}
                placeholder={t('adminUsers.memberEmailPlaceholder')}
              />
            </FieldControl>
            <FieldError />
          </Field>

          <Field>
            <FieldLabel htmlFor="member-display-name">
              {t('adminUsers.memberDisplayName')}
            </FieldLabel>
            <FieldControl>
              <Input
                id="member-display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                disabled={invite.isPending}
                placeholder={t('adminUsers.memberDisplayNamePlaceholder')}
              />
            </FieldControl>
          </Field>

          <Field>
            <FieldLabel htmlFor="member-locale">{t('userForm.locale')}</FieldLabel>
            <Select
              value={locale}
              onValueChange={(value) => isLocale(value) && setLocale(value)}
              disabled={invite.isPending}
            >
              <FieldControl>
                <SelectTrigger id="member-locale">
                  <SelectValue />
                </SelectTrigger>
              </FieldControl>
              <SelectContent>
                {localeOptions().map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>{t('userForm.localeHint')}</FieldDescription>
          </Field>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-300">{t('access.legend')}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={selectAll}
                  className="text-xs text-accent hover:underline"
                >
                  {t('adminUsers.selectAll')}
                </button>
                <span className="text-xs text-ink-600">·</span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs text-ink-400 hover:underline"
                >
                  {t('adminUsers.clearAll')}
                </button>
              </div>
            </div>

            {albums.length === 0 ? (
              <p className="rounded-lg border border-dashed border-ink-700 px-3 py-4 text-xs text-ink-400">
                {t('access.noAlbum')}
              </p>
            ) : (
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-ink-700 p-2">
                {albums.map((album) => {
                  const checked = selectedAlbums.includes(album.id);
                  return (
                    <label
                      key={album.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-tint"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(state) => toggleAlbum(album.id, Boolean(state))}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-ink-200">{album.title}</p>
                        <p className="text-xs text-ink-400">
                          {t('access.albumDetail', album.id, album.itemCount)}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-ink-800 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={invite.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={invite.isPending}>
              {invite.isPending ? t('common.sending') : t('adminUsers.sendMemberInvite')}
            </Button>
          </div>
        </form>
      </div>
    </ResponsiveDialog>
  );
}
