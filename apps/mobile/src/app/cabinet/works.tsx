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
import { Photo } from '@/features/WorkViews';
import { type PickedPhoto, pickPhoto } from '@/lib/photo';
import { Button, Chip, Field, LinkButton } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function WorksScreen() {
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
      title="Фото работ"
      footer={
        <>
          {failed ? (
            <Text role="alert" color="danger">
              Не получилось открыть это фото. Попробуйте другое.
            </Text>
          ) : null}
          <Button title="Добавить фото" onPress={() => void choose()} />
        </>
      }
    >
      {items && items.length < MIN_PHOTOS ? (
        <Text>Добавьте хотя бы {MIN_PHOTOS} фото своих работ. По ним вас найдут в ленте.</Text>
      ) : null}
      {works.error ? <Failure error={works.error} onRetry={() => void works.refetch()} /> : null}
      {works.isPending ? <Loading /> : null}
      {items?.map((w) => (
        <Box key={w.id}>
          <View style={styles.row}>
            <Photo photo={w.photo} size="small" side={96} label={w.tags.join(', ')} />
            <View style={{ flex: 1 }}>
              <Text variant="strong">{w.tags.join(', ')}</Text>
              {w.caption ? <Text variant="small">{w.caption}</Text> : null}
              <LinkButton title="Удалить" danger onPress={() => setRemoving(w)} />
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
  const [category, setCategory] = useState(suggested);
  const [tags, setTags] = useState<string[]>([]);
  const [caption, setCaption] = useState('');
  const save = useSaveWorks((body: NewWorkBody) => api.post<{ items: Work[] }>('/master/works', body));
  const toggle = (tag: string) =>
    setTags((old) => (old.includes(tag) ? old.filter((t) => t !== tag) : [...old, tag].slice(-5)));
  return (
    <Sheet title="Новая работа" visible onClose={onClose}>
      <Image source={photo.uri} alt="Выбранное фото" contentFit="contain" style={styles.preview} />
      <Text variant="label">Категория</Text>
      <View style={styles.chips}>
        {CATEGORY_CODES.map((c) => (
          <Chip
            key={c}
            title={CATEGORY_NAMES[c]}
            selected={c === category}
            onPress={() => {
              setCategory(c);
              setTags([]);
            }}
          />
        ))}
      </View>
      {category ? (
        <>
          <Text variant="label">Что на фото</Text>
          <View style={styles.chips}>
            {WORK_TAGS[category].map((t) => (
              <Chip key={t} title={t} selected={tags.includes(t)} onPress={() => toggle(t)} />
            ))}
          </View>
        </>
      ) : null}
      <Field
        label="Подпись, если хочется"
        value={caption}
        onChangeText={setCaption}
        multiline
        maxLength={300}
        hint="Если на фото видно лицо клиентки, сначала спросите её согласие."
      />
      <ActionError error={save.error} />
      <Button
        title="Опубликовать"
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
  const remove = useSaveWorks(() => api.delete<{ items: Work[] }>(`/master/works/${work.id}`));
  return (
    <Sheet title="Удалить фото?" visible onClose={onClose}>
      <Text>Фото и его лайки исчезнут из ленты и профиля.</Text>
      <ActionError error={remove.error} />
      <Button
        title="Да, удалить"
        kind="danger"
        loading={remove.isPending}
        onPress={() => remove.mutate(undefined, { onSuccess: onClose })}
      />
      <Button title="Оставить" kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preview: { width: '100%', height: 220, borderRadius: 18 },
});
