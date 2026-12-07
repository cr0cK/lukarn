import { type FormEvent, type ReactElement, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useConsumeInvite, useUpdateProfile } from '../api/hooks';
import { Brand } from '../components/Brand';
import { Spinner } from '../components/Spinner';
import {
  Button,
  Card,
  CardContent,
  Field,
  FieldControl,
  FieldLabel,
  Input,
} from '../components/ui';
import { useT } from '../lib/i18n';

/**
 * Onboarding page reached via magic invitation links (/invite/:token).
 * Consumes the token, sets the session cookie, offers a display name prompt if missing,
 * and navigates directly to the user's albums.
 */
export default function InvitePage(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const { token } = useParams<{ token: string }>();
  const consume = useConsumeInvite();
  const updateProfile = useUpdateProfile();

  const [displayName, setDisplayName] = useState('');
  const [promptName, setPromptName] = useState(false);
  const consumedRef = useRef(false);

  useEffect(() => {
    if (!token || consumedRef.current) return;
    consumedRef.current = true;
    consume.mutate(token, {
      onSuccess: (data) => {
        // If display name is already populated, proceed directly to home
        if (data.user.identity?.displayName) {
          navigate('/', { replace: true });
        } else {
          // Display name not set, prompt the user
          setPromptName(true);
        }
      },
    });
  }, [token]);

  const submitName = (event: FormEvent): void => {
    event.preventDefault();
    const name = displayName.trim();
    if (!name) {
      navigate('/', { replace: true });
      return;
    }

    updateProfile.mutate(
      { displayName: name },
      {
        onSettled: () => {
          navigate('/', { replace: true });
        },
      },
    );
  };

  const skip = (): void => {
    navigate('/', { replace: true });
  };

  if (consume.isPending || (!consume.isError && !promptName)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <Brand className="mb-5" />
        <Spinner label={t('invitePage.validating')} />
      </div>
    );
  }

  if (consume.isError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <Card className="w-full max-w-sm shadow-xl">
          <CardContent className="p-8">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive-soft text-destructive-text">
              <svg
                className="size-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <h1 className="mt-4 text-base font-semibold text-ink-100">
              {t('invitePage.invalidOrExpired')}
            </h1>
            <p className="mt-2 text-xs text-ink-400">{t('invitePage.requestNew')}</p>
            <div className="mt-6">
              <Button
                type="button"
                onClick={() => navigate('/login', { replace: true })}
                className="w-full"
              >
                {t('invitePage.goToLogin')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Brand className="mb-5" />
        <h1 className="mb-1 text-2xl font-semibold tracking-tight">
          {t('invitePage.welcomeTitle')}
        </h1>
        <p className="mb-6 text-sm text-ink-400">{t('invitePage.welcomeSubtitle')}</p>

        <form onSubmit={submitName} className="space-y-4">
          <Field>
            <FieldLabel htmlFor="invite-display-name">
              {t('invitePage.promptDisplayName')}
            </FieldLabel>
            <FieldControl>
              <Input
                id="invite-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('invitePage.displayNamePlaceholder')}
                autoFocus
              />
            </FieldControl>
          </Field>

          <Button type="submit" disabled={updateProfile.isPending} className="w-full">
            {updateProfile.isPending ? t('common.saving') : t('invitePage.continueToGallery')}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={skip}
            disabled={updateProfile.isPending}
            className="w-full"
          >
            {t('invitePage.skipAndContinue')}
          </Button>
        </form>
      </div>
    </div>
  );
}
