import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useCreateReview } from '@/api/queries';
import { useI18n } from '@/i18n';
import { Button, Chip, Field, StarPicker } from '@/ui/controls';
import { ActionError, Chips, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';

export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  const { t } = useI18n();
  const toast = useToast();
  const [quality, setQuality] = useState(0);
  const [cleanliness, setCleanliness] = useState(0);
  const [punctuality, setPunctuality] = useState(0);
  const [priceMatched, setPriceMatched] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const send = useCreateReview(id);
  return (
    <Screen
      title={t('Как прошёл визит?')}
      footer={
        <>
          <ActionError error={send.error} />
          <Button
            title={t('Отправить отзыв')}
            disabled={!quality || !cleanliness || !punctuality}
            loading={send.isPending}
            onPress={() =>
              send.mutate(
                { quality, cleanliness, punctuality, priceMatched, text: text.trim() },
                {
                  onSuccess: () => {
                    toast(t('Спасибо за отзыв!'));
                    goBack();
                  },
                },
              )
            }
          />
        </>
      }
    >
      <View>
        <StarPicker label={t('Качество')} value={quality} onChange={setQuality} />
        <StarPicker label={t('Чистота')} value={cleanliness} onChange={setCleanliness} />
        <StarPicker label={t('Пунктуальность')} value={punctuality} onChange={setPunctuality} />
      </View>
      <View style={{ gap: 10 }}>
        <Text variant="strong">{t('Цена совпала с указанной?')}</Text>
        <Chips>
          <Chip title={t('Да')} selected={priceMatched === true} onPress={() => setPriceMatched(true)} />
          <Chip title={t('Нет')} selected={priceMatched === false} onPress={() => setPriceMatched(false)} />
        </Chips>
      </View>
      <Field
        label={t('Комментарий')}
        placeholder={t('Что понравилось или что исправить')}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={1000}
        hint={t('Отзыв увидят все. Мастер не может его удалить.')}
      />
    </Screen>
  );
}
