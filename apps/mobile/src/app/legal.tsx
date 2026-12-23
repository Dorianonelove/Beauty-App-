import { useI18n } from '@/i18n';
import { Box, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';

/** The final texts depend on the launch country and must come from a lawyer before release. */
export default function LegalScreen() {
  const { t } = useI18n();
  return (
    <Screen title={t('Правила и согласие')}>
      <Box tone="pink">
        <Text variant="strong" color="onPink">
          {t('Это черновая версия приложения')}
        </Text>
        <Text color="onPink">{t('Здесь появятся правила, когда их проверит юрист.')}</Text>
      </Box>
      <Text>
        {t(
          'Приложение хранит ваш телефон, имя, записи и переписку. Мастер видит ваше имя, записи, надёжность и сообщения ему. Удалить всё можно в профиле.',
        )}
      </Text>
    </Screen>
  );
}
