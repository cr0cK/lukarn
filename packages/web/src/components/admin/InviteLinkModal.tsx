import { type ReactElement, useState } from 'react';
import { useT } from '../../lib/i18n';
import { Button, Input, ResponsiveDialog, toast } from '../ui';

interface InviteLinkModalProps {
  inviteUrl: string;
  onClose: () => void;
}

/**
 * Modal displaying a generated offline magic onboarding link with a copy button.
 */
export function InviteLinkModal({ inviteUrl, onClose }: InviteLinkModalProps): ReactElement {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const copyUrl = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success(t('adminUsers.inviteLinkCopied'));
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard access rejected by browser; user can still select and copy manually
    }
  };

  return (
    <ResponsiveDialog
      open
      onClose={onClose}
      title={t('adminUsers.offlineModalTitle')}
      description={t('adminUsers.offlineModalExplain')}
      maxWidthClass="md:max-w-md"
    >
      <div className="flex gap-2">
        <Input
          id="invite-link-input"
          type="text"
          readOnly
          value={inviteUrl}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 select-all font-mono text-xs md:text-xs"
        />
        <Button type="button" size="sm" onClick={() => void copyUrl()}>
          {copied ? t('shares.copied') : t('adminUsers.copyInviteLink')}
        </Button>
      </div>
    </ResponsiveDialog>
  );
}
