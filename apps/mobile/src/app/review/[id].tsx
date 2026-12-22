import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCreateReview } from '@/api/queries';
import { Button, Chip, Field, StarPicker } from '@/ui/controls';
import { ActionError, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  const [quality, setQuality] = useState(0);
  const [cleanliness, setCleanliness] = useState(0);
  const [punctuality, setPunctuality] = useState(0);
  const [priceMatched, setPriceMatched] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const send = useCreateReview(id);
  return (
    <Screen
      title="Как прошёл визит?"
      footer={
        <>
          <ActionError error={send.error} />
          <Button
            title="Отправить отзыв"
            disabled={!quality || !cleanliness || !punctuality}
            loading={send.isPending}
            onPress={() =>
              send.mutate(
                { quality, cleanliness, punctuality, priceMatched, text: text.trim() },
                { onSuccess: goBack },
              )
            }
          />
        </>
      }
    >
      <View>
        <StarPicker label="Качество" value={quality} onChange={setQuality} />
        <StarPicker label="Чистота" value={cleanliness} onChange={setCleanliness} />
        <StarPicker label="Пунктуальность" value={punctuality} onChange={setPunctuality} />
      </View>
      <View style={{ gap: 10 }}>
        <Text variant="strong">Цена совпала с указанной?</Text>
        <View style={styles.row}>
          <Chip title="Да" selected={priceMatched === true} onPress={() => setPriceMatched(true)} />
          <Chip title="Нет" selected={priceMatched === false} onPress={() => setPriceMatched(false)} />
        </View>
      </View>
      <Field
        label="Комментарий, если хочется"
        value={text}
        onChangeText={setText}
        multiline
        maxLength={1000}
        hint="Отзыв увидят все. Мастер не может его удалить."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 10 } });
