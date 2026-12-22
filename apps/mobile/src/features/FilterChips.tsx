import { LANGUAGE_CODES, type LanguageCode } from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useConfig, useMasterCount } from '@/api/queries';
import { currencySymbol, languageOf, useI18n } from '@/i18n';
import { Flag } from '@/i18n/Flag';
import { ANY_PRICE, FLAG_FILTERS, type FlagFilter, type PriceRange, useFilters } from '@/lib/filters';
import { Button, Chip, Field } from '@/ui/controls';
import { Chips, Sheet } from '@/ui/layout';
import { RangeSlider } from '@/ui/RangeSlider';

/** The chips themselves; the caller puts them into a strip together with others. */
export function FilterChips({ onlyActive = false }: { onlyActive?: boolean }) {
  const { t, money } = useI18n();
  const f = useFilters();
  const currency = useCurrency();
  const [open, setOpen] = useState<'price' | 'languages' | null>(null);
  const flags = (Object.keys(FLAG_FILTERS) as FlagFilter[]).filter((k) => !onlyActive || f.flags.has(k));
  const { min, max } = f.price;
  const range = max === null ? `${money(min * 100, currency)}+` : `${min} – ${money(max * 100, currency)}`;
  return (
    <>
      <Chip
        title={f.hasPrice ? `${t('Цена')}: ${range}` : t('Цена')}
        selected={f.hasPrice}
        onPress={() => setOpen('price')}
      />
      <Chip
        title={t('Языки мастера')}
        icon="talk"
        selected={f.languages.length > 0}
        hideTitle={f.languages.length > 0}
        leading={f.languages.map((c) => (
          <Flag key={c} code={c} />
        ))}
        onPress={() => setOpen('languages')}
      />
      {flags.map((k) => (
        <Chip key={k} title={t(FLAG_FILTERS[k])} selected={f.flags.has(k)} onPress={() => f.toggle(k)} />
      ))}
      {open === 'price' ? <PriceSheet onClose={() => setOpen(null)} /> : null}
      {open === 'languages' ? <LanguagesSheet onClose={() => setOpen(null)} /> : null}
    </>
  );
}

const useCurrency = () => useConfig().data?.cities[0]?.currency ?? 'EUR';

/** The top of the slider; the fields accept more. */
const PRICE_TOP = 500;

function PriceSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { price, set, query } = useFilters();
  const currency = useCurrency();
  const count = useMasterCount(query);
  const change = (next: PriceRange) => set({ price: next });
  const digits = (text: string) => Number(text.replace(/\D/g, '').slice(0, 6));
  const symbol = currencySymbol(currency);
  function close() {
    // Numbers typed the wrong way round still mean the same range.
    if (price.max !== null && price.min > price.max) change({ min: price.max, max: price.min });
    onClose();
  }
  return (
    <Sheet title={t('Цена')} onClose={close}>
      <View style={styles.row}>
        <View style={styles.fill}>
          <Field
            label={`${t('От')}, ${symbol}`}
            value={price.min ? String(price.min) : ''}
            onChangeText={(v) => change({ ...price, min: digits(v) })}
            placeholder="0"
            keyboardType="number-pad"
          />
        </View>
        <View style={styles.fill}>
          <Field
            label={`${t('До')}, ${symbol}`}
            value={price.max === null ? '' : String(price.max)}
            onChangeText={(v) => change({ ...price, max: digits(v) || null })}
            placeholder={`${PRICE_TOP}+`}
            keyboardType="number-pad"
          />
        </View>
      </View>
      <RangeSlider
        top={PRICE_TOP}
        step={5}
        low={Math.min(price.min, PRICE_TOP)}
        high={Math.min(price.max ?? PRICE_TOP, PRICE_TOP)}
        lowLabel={`${t('От')}, ${symbol}`}
        highLabel={`${t('До')}, ${symbol}`}
        onChange={(low, high) => change({ min: low, max: high >= PRICE_TOP ? null : high })}
      />
      <Button title={t('Мастера: {0}', count ?? '…')} onPress={close} />
      <Button title={t('Сбросить')} kind="secondary" onPress={() => change(ANY_PRICE)} />
    </Sheet>
  );
}

function LanguagesSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { languages, set, query } = useFilters();
  const count = useMasterCount(query);
  return (
    <Sheet title={t('Языки мастера')} onClose={onClose}>
      <LanguageChips value={languages} onChange={(next) => set({ languages: next })} />
      <Button title={t('Мастера: {0}', count ?? '…')} onPress={onClose} />
    </Sheet>
  );
}

interface LanguageChipsProps {
  value: readonly LanguageCode[];
  onChange: (value: LanguageCode[]) => void;
}
/** The reader's own language comes first, then Montenegrin, then the rest. */
export function LanguageChips({ value, onChange }: LanguageChipsProps) {
  const own = useI18n().language.code;
  const rank = (c: LanguageCode) => (c === own ? 0 : c === 'me' ? 1 : 2);
  const codes = [...LANGUAGE_CODES].sort((a, b) => rank(a) - rank(b));
  return (
    <Chips>
      {codes.map((c) => (
        <Chip
          key={c}
          title={languageOf(c).name}
          leading={<Flag code={c} />}
          selected={value.includes(c)}
          onPress={() => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c])}
        />
      ))}
    </Chips>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 12 }, fill: { flex: 1 } });
