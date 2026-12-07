import type { AdminStatus } from '@lukarn/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { api, errorText } from '../../api/client';
import { queryKeys } from '../../api/hooks';
import { formatBytes } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { Button, toast } from '../ui';
import { AdminSectionCard, ROW_ACTIONS_CLASS, ROW_CLASS } from './layout';

/** "Maintenance" section: cache usage and purge. */
export function MaintenanceSection({ status }: { status: AdminStatus }): ReactElement {
  const t = useT();
  const queryClient = useQueryClient();

  const clearCache = useMutation({
    mutationFn: api.clearCache,
    onSuccess: () => {
      toast.success(t('maintenance.cleared'));
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminStatus });
    },
    onError: (error) => toast.error(errorText(error, t('maintenance.clearFailed'))),
  });

  return (
    <AdminSectionCard title={t('maintenance.title')}>
      <div className={`${ROW_CLASS} px-4 py-4 xl:items-center`}>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-200">
            {t(
              'maintenance.cache',
              formatBytes(status.cache.bytes, t),
              formatBytes(status.cache.maxBytes, t),
            )}
          </p>
          <p className="text-xs text-ink-400">
            {t('maintenance.entries', status.cache.entryCount)}
          </p>
        </div>

        <div className={ROW_ACTIONS_CLASS}>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => clearCache.mutate()}
            disabled={clearCache.isPending}
          >
            {t('maintenance.clear')}
          </Button>
        </div>
      </div>
    </AdminSectionCard>
  );
}
