import { type ReactNode, useContext } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { Icon, type IconName } from './Icon';
import { Text, useTextStart } from './Text';
import { type ColorName, fonts, OnTint, useColors } from './theme';

interface ButtonProps {
  title: string;
  icon?: IconName;
  /** Fills the icon, for a button that switches something on. */
  pressed?: boolean;
  badge?: number;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  compact?: boolean;
  disabled?: boolean;
  loading?: boolean;
}

export function Button(props: ButtonProps) {
  const {
    title,
    onPress,
    icon,
    pressed: on,
    badge = 0,
    kind = 'primary',
    compact,
    disabled,
    loading,
  } = props;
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
      {...(on === undefined ? {} : { 'aria-pressed': on, accessibilityState: { selected: on } })}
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
        <>
          {icon ? <Icon name={icon} color={color} size={20} filled={on === true} /> : null}
          <Text variant="strong" style={[styles.center, { color }, compact && { fontSize: 15 }]}>
            {title}
          </Text>
          <Badge count={badge} />
        </>
      )}
    </Pressable>
  );
}

/** A number of new things. Nothing at all when there are none. */
export function Badge({ count }: { count: number }) {
  const colors = useColors();
  if (count === 0) return null;
  return (
    <View style={[styles.badge, { backgroundColor: colors.button }]}>
      <Text variant="label" color="onButton" style={{ fontFamily: fonts.heavy }}>
        {count}
      </Text>
    </View>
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
  color?: ColorName;
  /** Over a photo the button needs its own background. */
  floating?: boolean;
}
export function IconButton({ icon, label, onPress, active, color = 'ink', floating }: IconButtonProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      {...(active === undefined ? {} : { 'aria-pressed': active, accessibilityState: { selected: active } })}
      onPress={onPress}
      style={[styles.iconButton, floating && { backgroundColor: colors.background }]}
    >
      <Icon name={icon} color={active ? colors.star : colors[color]} filled={active === true} />
    </Pressable>
  );
}

interface ChipProps {
  title: string;
  selected: boolean;
  onPress: () => void;
  /** Drawn before the title, or instead of it when the title is hidden. */
  leading?: ReactNode;
  icon?: IconName;
  trailing?: IconName;
  hideTitle?: boolean;
}
export function Chip({ title, selected, onPress, leading, icon, trailing, hideTitle }: ChipProps) {
  const colors = useColors();
  const color = selected ? colors.onButton : colors.ink;
  return (
    <Pressable
      role="button"
      aria-label={title}
      aria-pressed={selected}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: selected ? colors.button : colors.line,
          backgroundColor: selected ? colors.button : 'transparent',
        },
      ]}
    >
      {icon ? <Icon name={icon} color={color} size={19} /> : null}
      {leading}
      {hideTitle ? null : (
        <Text variant="strong" style={{ fontSize: 15, color, flexShrink: 1 }}>
          {title}
        </Text>
      )}
      {trailing ? <Icon name={trailing} color={color} size={18} /> : null}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
}
export function Field({ label, hint, multiline, style, ...input }: FieldProps) {
  const colors = useColors();
  const start = useTextStart();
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
          start,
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

/** A choice between a few views of the same screen. */
export function Segments<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; title: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View role="tablist" style={[styles.segments, { backgroundColor: colors.soft }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            role="tab"
            aria-selected={on}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: colors.background }]}
          >
            <Text variant="label" color={on ? 'ink' : 'muted'} style={[styles.center, { fontSize: 15 }]}>
              {o.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface RowProps {
  title: string;
  onPress: () => void;
  icon?: IconName;
  value?: string;
  badge?: number;
}
/** A line of a menu that opens another screen. */
export function MenuRow({ title, onPress, icon, value, badge = 0 }: RowProps) {
  const colors = useColors();
  return (
    <Pressable role="button" onPress={onPress} style={[styles.menuRow, { borderColor: colors.line }]}>
      {icon ? <Icon name={icon} color={colors.accent} /> : null}
      <Text variant="label" style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>
        {title}
      </Text>
      {value ? <Text variant="small">{value}</Text> : null}
      <Badge count={badge} />
      <Icon name="next" color={colors.ink} size={20} />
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
            aria-label={`${label}: ${n}/5`}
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
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: 44, paddingHorizontal: 14, borderRadius: 14 },
  center: { textAlign: 'center', flexShrink: 1 },
  badge: { minWidth: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center' },
  segments: { flexDirection: 'row', borderRadius: 16, padding: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: 13, justifyContent: 'center', paddingHorizontal: 4 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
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
