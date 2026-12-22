import { Box, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';

/** The final texts depend on the launch country and must come from a lawyer before release. */
export default function LegalScreen() {
  return (
    <Screen title="Правила и согласие">
      <Box tone="pink">
        <Text variant="strong" color="onPink">
          Это черновая версия приложения
        </Text>
        <Text color="onPink">
          Здесь появятся правила сервиса, политика конфиденциальности и согласие на обработку личных данных,
          когда их проверит юрист.
        </Text>
      </Box>
      <Text>
        Сейчас приложение хранит номер телефона, имя и записи. Мастер видит только ваше имя, запись и
        надёжность. Удалить аккаунт и личные данные можно в разделе «Профиль».
      </Text>
    </Screen>
  );
}
