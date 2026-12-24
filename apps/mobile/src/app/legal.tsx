import { useI18n } from '@/i18n';
import { Box, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function LegalScreen() {
	const { t } = useI18n();
	return (
		<Screen title={t('Правила и согласие')}>
			<Box tone="pink">
				<Text variant="strong" color="onPink">
					{t('Это черновая версия приложения')}
				</Text>
				<Text color="onPink">{t('Правила будут опубликованы после юридической проверки.')}</Text>
			</Box>
			<Text>
				{t(
					'Приложение хранит ваш телефон, имя, записи и переписку. Мастер видит ваше имя, записи, надёжность и сообщения ему. Удалить всё можно в профиле.',
				)}
			</Text>
		</Screen>
	);
}
