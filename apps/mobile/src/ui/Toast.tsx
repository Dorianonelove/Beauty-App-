import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';

const ToastContext = createContext<(text: string) => void>(() => undefined);
/** A short note that something is done. It never carries an error: those stay on the screen. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState<{ text: string } | null>(null);
  const show = useCallback((text: string) => setNote({ text }), []);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 3000);
    return () => clearTimeout(timer);
  }, [note]);
  return (
    <ToastContext value={show}>
      {children}
      <View aria-live="polite" pointerEvents="none" style={[styles.place, { bottom: 84 + insets.bottom }]}>
        {note ? (
          <View style={styles.note}>
            <Text variant="strong" style={styles.text}>
              {note.text}
            </Text>
          </View>
        ) : null}
      </View>
    </ToastContext>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', start: 16, end: 16 },
  note: {
    backgroundColor: '#2a1e24',
    borderColor: '#ffffff22',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  text: { color: '#ffffff', fontSize: 15 },
});
