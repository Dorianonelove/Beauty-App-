import { useCallback } from 'react';
import { useI18n } from '@/i18n';
import { useToast } from '@/ui/Toast';
import { storage } from './storage';

const KEY = 'favorites-explained';

export function useSavedNote() {
	const { t } = useI18n();
	const toast = useToast();
	return useCallback(
		async (added: boolean) => {
			if (!added) return toast(t('Удалено из избранного'));
			const explained = await storage.get(KEY).catch(() => 'yes');
			toast(t(explained ? 'Добавлено в избранное' : 'Избранное хранится в профиле'));
			if (!explained) await storage.set(KEY, 'yes').catch(() => undefined);
		},
		[t, toast],
	);
}
