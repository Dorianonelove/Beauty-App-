import {
  CATEGORY_CODES,
  CATEGORY_NAMES,
  type CategoryCode,
  MIN_PHOTOS,
  type NewWorkBody,
  type Work,
  WORK_TAGS,
} from '@beauty/contract';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useMyMaster, useOwnWorks, useSaveWorks } from '@/api/queries';
import { Photo, useWorkTitle } from '@/features/WorkViews';
import { useI18n } from '@/i18n';
import { type PickedPhoto, pickPhoto } from '@/lib/photo';
import { Button, Chip, Field, LinkButton } from '@/ui/controls';
import { ActionError, Box, Chips, Failure, Loading, Screen, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function WorksScreen() {
  const { t } = useI18n();
  const titleOf = useWorkTitle();
  const works = useOwnWorks();
  const master = useMyMaster();
  const [picked, setPicked] = useState<PickedPhoto | null>(null);
  const [removing, setRemoving] = useState<Work | null>(null);
  const [failed, setFailed] = useState(false);

  async function choose() {
    setFailed(false);
    try {
      setPicked(await pickPhoto());
    } catch {
      setFailed(true);
    }
  }
  const items = works.data?.items;
  return (
    <Screen
      title={t('Фото работ')}
      footer={
        <>
          {failed ? (
            <Text role="alert" color="danger">
              {t('Не удалось открыть фото')}
            </Text>
          ) : null}
          <Button title={t('Добавить фото')} onPress={() => void choose()} />
        </>
      }
    >
      {items && items.length < MIN_PHOTOS ? (
        <Text>{t('Добавьте фото своих работ, не меньше {0}. По ним вас найдут в ленте.', MIN_PHOTOS)}</Text>
      ) : null}
      {works.error ? <Failure error={works.error} onRetry={() => void works.refetch()} /> : null}
      {works.isPending ? <Loading /> : null}
      {items?.map((w) => (
        <Box key={w.id}>
          <View style={styles.row}>
            <Photo photo={w.photo} size="small" side={96} label={titleOf(w)} />
            <View style={{ flex: 1 }}>
              <Text variant="strong">{titleOf(w)}</Text>
              {w.caption ? <Text variant="small">{w.caption}</Text> : null}
              <LinkButton title={t('Удалить')} danger onPress={() => setRemoving(w)} />
            </View>
          </View>
        </Box>
      ))}
      {picked ? (
        <NewWorkSheet
          photo={picked}
          category={master.data?.services[0]?.category ?? null}
          onClose={() => setPicked(null)}
        />
      ) : null}
      {removing ? <RemoveSheet work={removing} onClose={() => setRemoving(null)} /> : null}
    </Screen>
  );
}

interface NewWorkProps {
  photo: PickedPhoto;
  category: CategoryCode | null;
  onClose: () => void;
}
function NewWorkSheet({ photo, category: suggested, onClose }: NewWorkProps) {
  const { t, tr } = useI18n();
  const [category, setCategory] = useState(suggested);
  const [tags, setTags] = useState<string[]>([]);
  const [caption, setCaption] = useState('');
  const save = useSaveWorks((body: NewWorkBody) => api.post<{ items: Work[] }>('/master/works', body));
  const toggle = (tag: string) =>
    setTags((old) => (old.includes(tag) ? old.filter((t) => t !== tag) : [...old, tag].slice(-5)));
  return (
    <Sheet title={t('Добавить фото')} onClose={onClose}>
      <Image source={photo.uri} alt="" contentFit="contain" style={styles.preview} />
      <Text variant="label">{t('Категория')}</Text>
      <Chips>
        {CATEGORY_CODES.map((c) => (
          <Chip
            key={c}
            title={t(CATEGORY_NAMES[c])}
            selected={c === category}
            onPress={() => {
              setCategory(c);
              setTags([]);
            }}
          />
        ))}
      </Chips>
      {category ? (
        <>
          <Text variant="label">{t('Что на фото')}</Text>
          <Chips>
            {WORK_TAGS[category].map((tag) => (
              <Chip key={tag} title={tr(tag)} selected={tags.includes(tag)} onPress={() => toggle(tag)} />
            ))}
          </Chips>
        </>
      ) : null}
      <Field
        label={t('Подпись, если хочется')}
        value={caption}
        onChangeText={setCaption}
        multiline
        maxLength={300}
        hint={t('Если на фото видно лицо клиентки, сначала спросите её согласие.')}
      />
      <ActionError error={save.error} />
      <Button
        title={t('Опубликовать')}
        disabled={!category || tags.length === 0}
        loading={save.isPending}
        onPress={() => {
          if (!category) return;
          save.mutate(
            { imageBase64: photo.base64, category, tags, caption: caption.trim() },
            { onSuccess: onClose },
          );
        }}
      />
    </Sheet>
  );
}

function RemoveSheet({ work, onClose }: { work: Work; onClose: () => void }) {
  const { t } = useI18n();
  const remove = useSaveWorks(() => api.delete<{ items: Work[] }>(`/master/works/${work.id}`));
  return (
    <Sheet title={t('Удалить')} onClose={onClose}>
      <ActionError error={remove.error} />
      <Button
        title={t('Удалить')}
        kind="danger"
        loading={remove.isPending}
        onPress={() => remove.mutate(undefined, { onSuccess: onClose })}
      />
      <Button title={t('Не удалять')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14 },
  preview: { width: '100%', height: 220, borderRadius: 18 },
});
