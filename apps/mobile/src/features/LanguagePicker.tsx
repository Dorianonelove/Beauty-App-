import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { type Language, LANGUAGES, useI18n } from '@/i18n';
import { Flag } from '@/i18n/Flag';
import { Button, Field } from '@/ui/controls';
import { Screen } from '@/ui/layout';
import { Logo } from '@/ui/Logo';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

/** On the first start it greets; later it opens from the profile with a way back. */
export function LanguagePicker({ first = false, onDone }: { first?: boolean; onDone: () => void }) {
  const { t, language, setLanguage } = useI18n();
  const [text, setText] = useState('');
  // The phone's own language stays on top while others are being tried.
  const [guessed] = useState(language);
  const needle = text.trim().toLowerCase();
  const found = [guessed, ...LANGUAGES.filter((l) => l !== guessed)].filter((l) =>
    `${l.name} ${l.search}`.toLowerCase().includes(needle),
  );
  return (
    <Screen
      {...(first ? {} : { title: t('Выберите язык') })}
      footer={<Button title={t('Продолжить')} onPress={onDone} />}
    >
      {first ? (
        <>
          <Logo size={64} />
          <View style={{ gap: 4 }}>
            <Text variant="title">{t('Выберите язык')}</Text>
            <Text variant="small">{t('Его можно сменить в профиле.')}</Text>
          </View>
        </>
      ) : null}
      <Field label={t('Поиск')} value={text} onChangeText={setText} autoCorrect={false} />
      <View style={styles.grid}>
        {found.map((l) => (
          <Option key={l.code} language={l} selected={l === language} onPress={() => setLanguage(l.code)} />
        ))}
      </View>
      {found.length === 0 ? <Text>{t('Такого языка пока нет')}</Text> : null}
    </Screen>
  );
}

function Option(props: { language: Language; selected: boolean; onPress: () => void }) {
  const { language, selected, onPress } = props;
  const colors = useColors();
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={language.name}
      onPress={onPress}
      style={[
        styles.option,
        { backgroundColor: colors.soft, borderColor: selected ? colors.accent : 'transparent' },
      ]}
    >
      <Flag code={language.code} size={44} />
      <Text variant="label" color={selected ? 'accent' : 'ink'} style={{ textAlign: 'center' }}>
        {language.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    width: '31%',
    flexGrow: 1,
    maxWidth: '32.5%',
    minHeight: 104,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
});
