import { useRouter } from 'expo-router';
import { type ReactNode, useContext } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/api/errors';
import { useI18n } from '@/i18n';
import { Button, IconButton } from './controls';
import { Text } from './Text';
import { OnTint, useColors } from './theme';

/** Goes back, or home when the screen was opened by a direct link. */
export function useGoBack(): () => void {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

interface ScreenProps {
  children: ReactNode;
  /** A header with a back button. Tab screens draw their own title instead. */
  title?: string;
  footer?: ReactNode;
  /** Buttons at the end of the header. */
  actions?: ReactNode;
  /** Fills the whole width above the content, under the status bar. */
  cover?: ReactNode;
  /** The children take the whole height and scroll by themselves. */
  fixed?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({
  children,
  title,
  footer,
  actions,
  cover,
  fixed = false,
  refreshing = false,
  onRefresh,
}: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const goBack = useGoBack();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.fill, { backgroundColor: colors.background, paddingTop: cover ? 0 : insets.top }]}
    >
      {title === undefined ? null : (
        <View style={styles.header}>
          <IconButton icon="back" label={t('Назад')} onPress={goBack} />
          <Text variant="heading" style={styles.fill}>
            {title}
          </Text>
          {actions}
        </View>
      )}
      {fixed ? (
        <View style={styles.fill}>{children}</View>
      ) : (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={{ paddingBottom: footer ? 24 : 24 + insets.bottom }}
          keyboardShouldPersistTaps="handled"
          {...(onRefresh
            ? {
                refreshControl: (
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
                ),
              }
            : {})}
        >
          {cover}
          <View style={styles.content}>{children}</View>
        </ScrollView>
      )}
      {footer ? (
        <View style={[styles.footer, { borderColor: colors.line, paddingBottom: 12 + insets.bottom }]}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Box({ children, tone = 'soft' }: { children: ReactNode; tone?: 'soft' | 'pink' }) {
  const colors = useColors();
  return (
    <OnTint value={true}>
      <View style={[styles.box, { backgroundColor: colors[tone] }]}>{children}</View>
    </OnTint>
  );
}

export function Tag({ title, tone = 'soft' }: { title: string; tone?: 'soft' | 'ok' | 'pink' }) {
  const colors = useColors();
  const quiet = useContext(OnTint) ? colors.background : colors.soft;
  const [backgroundColor, color] = {
    soft: [quiet, colors.muted],
    ok: [colors.okSoft, colors.ok],
    pink: [colors.pink, colors.onPink],
  }[tone];
  return (
    <View style={[styles.tag, { backgroundColor }]}>
      <Text variant="label" style={{ color }}>
        {title}
      </Text>
    </View>
  );
}

export function Loading() {
  const { t } = useI18n();
  const colors = useColors();
  return <ActivityIndicator aria-label={t('Загрузка')} color={colors.accent} style={styles.loading} />;
}

export function Failure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <Box>
      <Text aria-live="polite">{t(errorMessage(error))}</Text>
      <Button title={t('Повторить')} compact kind="secondary" onPress={onRetry} />
    </Box>
  );
}

/** The error of the last action, next to the button that caused it. */
export function ActionError({ error }: { error: unknown }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <Text role="alert" color="danger" style={{ fontSize: 15 }}>
      {t(errorMessage(error))}
    </Text>
  );
}

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}
export function Sheet({ title, onClose, children }: SheetProps) {
  const { t, language } = useI18n();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        // A modal is a separate tree, so it has to be told the direction again.
        style={[styles.shade, { backgroundColor: colors.shade, direction: language.rtl ? 'rtl' : 'ltr' }]}
      >
        <Pressable aria-label={t('Закрыть')} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={styles.sheetHeader}>
            <Text variant="heading" style={styles.fill}>
              {title}
            </Text>
            <IconButton icon="close" label={t('Закрыть')} onPress={onClose} />
          </View>
          <ScrollView
            contentContainerStyle={{ gap: 14, paddingBottom: 20 + insets.bottom }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A line of chips that scrolls sideways up to the edges of the screen. */
export function Strip({ children, gap = 10 }: { children: ReactNode; gap?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bleed}
      contentContainerStyle={{ gap, paddingHorizontal: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Chips({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, minHeight: 56 },
  content: { padding: 16, gap: 20 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  box: { borderRadius: 22, padding: 16, gap: 12 },
  tag: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  loading: { padding: 32 },
  shade: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 16,
    maxHeight: '88%',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
});
