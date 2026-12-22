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
import { errorText } from '@/api/errors';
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
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({ children, title, footer, refreshing = false, onRefresh }: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const goBack = useGoBack();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }]}
    >
      {title === undefined ? null : (
        <View style={styles.header}>
          <IconButton icon="back" label="Назад" onPress={goBack} />
          <Text variant="heading" style={styles.fill}>
            {title}
          </Text>
        </View>
      )}
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.content, { paddingBottom: footer ? 24 : 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        {...(onRefresh
          ? {
              refreshControl: (
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
              ),
            }
          : {})}
      >
        {children}
      </ScrollView>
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
  const colors = useColors();
  return <ActivityIndicator aria-label="Загрузка" color={colors.accent} style={styles.loading} />;
}

export function Failure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Box>
      <Text aria-live="polite">{errorText(error)}</Text>
      <Button title="Повторить" compact kind="secondary" onPress={onRetry} />
    </Box>
  );
}

/** The error of the last action, next to the button that caused it. */
export function ActionError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Text role="alert" color="danger" style={{ fontSize: 15 }}>
      {errorText(error)}
    </Text>
  );
}

interface SheetProps {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}
export function Sheet({ title, visible, onClose, children }: SheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.shade, { backgroundColor: colors.shade }]}
      >
        <Pressable aria-label="Закрыть окно" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={styles.sheetHeader}>
            <Text variant="heading" style={styles.fill}>
              {title}
            </Text>
            <IconButton icon="close" label="Закрыть" onPress={onClose} />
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

const styles = StyleSheet.create({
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
