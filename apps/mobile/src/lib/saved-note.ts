import { useCallback } from 'react';
import { useI18n } from '@/i18n';
import { useToast } from '@/ui/Toast';
import { storage } from './storage';

const KEY = 'favorites-explained';

/** Confirms saving. The very first time it says where the saved things are kept. */
export function useSavedNote() {
  const { t } = useI18n();
  const toast = useToast();
  return useCallback(
    async (added: boolean) => {
      if (!added) return toast(t('Убрали из избранного'));
      const explained = await storage.get(KEY).catch(() => 'yes');
      toast(t(explained ? 'Добавили в избранное' : 'Избранное хранится в профиле'));
      if (!explained) await storage.set(KEY, 'yes').catch(() => undefined);
    },
    [t, toast],
  );
}
