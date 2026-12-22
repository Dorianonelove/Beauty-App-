import { type ReactNode, useContext } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { fonts, OnTint, useColors } from './theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  compact?: boolean;
  disabled?: boolean;
  loading?: boolean;
}

export function Button({ title, onPress, kind = 'primary', compact, disabled, loading }: ButtonProps) {
  const colors = useColors();
  const quiet = useContext(OnTint) ? colors.background : colors.soft;
  const off = disabled === true || loading === true;
  const background = kind === 'primary' ? (disabled ? colors.line : colors.button) : quiet;
  const color = disabled
    ? colors.muted
    : { primary: colors.onButton, secondary: colors.accent, danger: colors.danger }[kind];
  return (
    <Pressable
      role="button"
      aria-label={title}
      aria-disabled={off}
      aria-busy={loading === true}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        { backgroundColor: background, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text variant="strong" style={[styles.center, { color }, compact && { fontSize: 15 }]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function LinkButton({
  title,
  onPress,
  danger,
}: {
  title: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable role="button" onPress={onPress} style={styles.link} hitSlop={4}>
      <Text variant="strong" color={danger ? 'danger' : 'accent'} style={{ fontSize: 15 }}>
        {title}
      </Text>
    </Pressable>
  );
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  active?: boolean;
}
export function IconButton({ icon, label, onPress, active }: IconButtonProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      {...(active === undefined ? {} : { 'aria-pressed': active, accessibilityState: { selected: active } })}
      onPress={onPress}
      style={styles.iconButton}
    >
      <Icon name={icon} color={active ? colors.star : colors.ink} filled={active === true} />
    </Pressable>
  );
}

export function Chip({
  title,
  selected,
  onPress,
}: {
  title: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-selected={selected}
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: selected ? colors.button : colors.line,
          backgroundColor: selected ? colors.button : 'transparent',
        },
      ]}
    >
      <Text variant="strong" color={selected ? 'onButton' : 'ink'} style={{ fontSize: 15 }}>
        {title}
      </Text>
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
}
export function Field({ label, hint, multiline, style, ...input }: FieldProps) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextInput
        aria-label={label}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        {...input}
        style={[
          styles.input,
          { backgroundColor: colors.soft, color: colors.ink },
          multiline && { minHeight: 96, paddingTop: 14, textAlignVertical: 'top' },
          style,
        ]}
      />
      {hint ? <Text variant="small">{hint}</Text> : null}
    </View>
  );
}

interface ToggleProps {
  label: ReactNode;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  accessibilityLabel: string;
}
export function Checkbox({ label, hint, value, onChange, accessibilityLabel }: ToggleProps) {
  const colors = useColors();
  return (
    <Pressable
      role="checkbox"
      aria-checked={value}
      aria-label={accessibilityLabel}
      onPress={() => onChange(!value)}
      style={styles.checkRow}
    >
      <View
        style={[
          styles.box,
          {
            borderColor: value ? colors.button : colors.muted,
            backgroundColor: value ? colors.button : 'transparent',
          },
        ]}
      >
        {value ? <Icon name="check" color={colors.onButton} size={18} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        {typeof label === 'string' ? <Text>{label}</Text> : label}
        {hint ? <Text variant="small">{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

export function StarPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.starRow}>
      <Text variant="strong" style={{ flexGrow: 1 }}>
        {label}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            role="button"
            aria-label={`${label}: ${n} из 5`}
            aria-selected={n === value}
            onPress={() => onChange(n)}
            style={styles.iconButton}
          >
            <Icon name="star" size={28} color={n <= value ? colors.star : colors.line} filled />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: 44, paddingHorizontal: 14, borderRadius: 14 },
  center: { textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  field: { gap: 6 },
  input: { minHeight: 52, borderRadius: 16, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 16 },
  checkRow: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 44, paddingVertical: 4 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
});
