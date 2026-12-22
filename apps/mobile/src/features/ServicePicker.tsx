import { CATEGORY_NAMES, type Service } from '@beauty/contract';
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useI18n } from '@/i18n';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

interface ServiceListProps {
  services: Service[];
  /** With a selection every row is a checkbox, without it a link further. */
  selected?: readonly string[];
  onPress: (id: string) => void;
}
/** Services under their category names, when a master has more than one category. */
export function ServiceList({ services, selected, onPress }: ServiceListProps) {
  const colors = useColors();
  const { t, tr, duration, money } = useI18n();
  const categories = [...new Set(services.map((s) => s.category))];
  return (
    <View>
      {categories.map((category) => (
        <Fragment key={category}>
          {categories.length > 1 ? (
            <Text variant="strong" color="accent" style={styles.category}>
              {t(CATEGORY_NAMES[category])}
            </Text>
          ) : null}
          {services
            .filter((s) => s.category === category)
            .map((s) => {
              const on = selected?.includes(s.id) ?? false;
              const price = money(s.priceMinor, s.currency);
              return (
                <Pressable
                  key={s.id}
                  {...(selected
                    ? { role: 'checkbox' as const, 'aria-checked': on }
                    : { role: 'link' as const })}
                  aria-label={`${tr(s.title)}, ${duration(s.durationMin)}, ${price}`}
                  onPress={() => onPress(s.id)}
                  style={[styles.row, { borderColor: colors.line }]}
                >
                  {selected ? (
                    <View
                      style={[
                        styles.check,
                        {
                          borderColor: on ? colors.button : colors.muted,
                          backgroundColor: on ? colors.button : 'transparent',
                        },
                      ]}
                    >
                      {on ? <Icon name="check" size={18} color={colors.onButton} /> : null}
                    </View>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text variant="strong">{tr(s.title)}</Text>
                    <Text variant="small">{duration(s.durationMin)}</Text>
                  </View>
                  <Text variant="strong">{price}</Text>
                  {selected ? null : <Icon name="next" color={colors.accent} size={20} />}
                </Pressable>
              );
            })}
        </Fragment>
      ))}
    </View>
  );
}

/** "Manicure + Pedicure", in the reader's language. */
export function useServiceNames() {
  const { tr } = useI18n();
  return (booking: { services: { title: string }[] }) => booking.services.map((s) => tr(s.title)).join(' + ');
}

const styles = StyleSheet.create({
  category: { paddingTop: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
