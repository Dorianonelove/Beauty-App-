import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useI18n } from '@/i18n';
import { useColors } from './theme';

interface Props {
  top: number;
  step: number;
  low: number;
  high: number;
  lowLabel: string;
  highLabel: string;
  onChange: (low: number, high: number) => void;
}

const KNOB = 28;

/** Two knobs on one line. They never pass each other: at least one step stays between them. */
export function RangeSlider(props: Props) {
  const { top, step, low, high, lowLabel, highLabel } = props;
  const colors = useColors();
  const { rtl } = useI18n().language;
  const [width, setWidth] = useState(0);
  const track = Math.max(width - KNOB, 1);
  const from = Math.min(low, high);
  const to = Math.max(low, high);

  function move(knob: 'low' | 'high', value: number) {
    const v = Math.min(top, Math.max(0, Math.round(value / step) * step));
    if (knob === 'low') props.onChange(Math.min(v, to - step), to);
    else props.onChange(from, Math.max(v, from + step));
  }
  const place = (value: number) => (value / top) * track;
  const common = { track, top, step, rtl: rtl === true, onMove: move };
  return (
    <View
      // Always left to right inside, the mirroring for right-to-left languages is in the numbers.
      style={[styles.line, { direction: 'ltr' }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={[styles.bar, { left: KNOB / 2, right: KNOB / 2, backgroundColor: colors.line }]} />
      <View
        style={[
          styles.bar,
          {
            left: KNOB / 2 + (rtl ? track - place(to) : place(from)),
            width: place(to) - place(from),
            backgroundColor: colors.button,
          },
        ]}
      />
      <Knob {...common} knob="low" value={from} label={lowLabel} />
      <Knob {...common} knob="high" value={to} label={highLabel} />
    </View>
  );
}

interface KnobProps {
  knob: 'low' | 'high';
  value: number;
  label: string;
  track: number;
  top: number;
  step: number;
  rtl: boolean;
  onMove: (knob: 'low' | 'high', value: number) => void;
}
function Knob({ knob, value, label, track, top, step, rtl, onMove }: KnobProps) {
  const colors = useColors();
  const start = useRef({ value: 0, pageX: 0 });
  const x = (value / top) * track;
  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        start.current = { value, pageX: e.nativeEvent.pageX };
      }}
      onResponderMove={(e) => {
        const dx = e.nativeEvent.pageX - start.current.pageX;
        onMove(knob, start.current.value + ((rtl ? -dx : dx) / track) * top);
      }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={top}
      aria-valuenow={value}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onMove(knob, value + (e.nativeEvent.actionName === 'increment' ? step : -step))
      }
      style={[
        styles.knob,
        { left: rtl ? track - x : x, backgroundColor: colors.background, borderColor: colors.button },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  line: { height: 44, justifyContent: 'center' },
  bar: { position: 'absolute', height: 6, borderRadius: 3 },
  knob: { position: 'absolute', width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 6 },
});
