import { CATEGORY_NAMES, type MasterCard } from '@beauty/contract';
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import { useI18n } from '@/i18n';
import type { Point } from '@/lib/location';
import { useFilters } from '@/lib/filters';
import { type CityMap, toMapPoint } from '@/maps';
import { clampView, fitView, groupPins, type MapPoint, type MapView, middle, type Size } from '@/maps/view';
import { Icon, type IconName } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

interface Props {
  map: CityMap;
  masters: MasterCard[];
  selected: MasterCard | null;
  onSelect: (id: string) => void;
}

/** Waits for its own size, because the first view depends on it. */
export function CityMapView(props: Props) {
  const colors = useColors();
  const [box, setBox] = useState<Size | null>(null);
  return (
    <GestureHandlerRootView
      style={[styles.box, { backgroundColor: colors.map.land }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) setBox({ width, height });
      }}
    >
      {box ? <SizedMap {...props} box={box} /> : null}
    </GestureHandlerRootView>
  );
}

const insideMap = (map: CityMap, at: Point | null): MapPoint | null => {
  if (!at) return null;
  const { x, y } = toMapPoint(map, at);
  return x >= 0 && y >= 0 && x <= map.width && y <= map.height ? { x, y } : null;
};

function SizedMap({ map, masters, selected, onSelect, box }: Props & { box: Size }) {
  const colors = useColors();
  const { t } = useI18n();
  const { category, point, locate } = useFilters();
  const me = insideMap(map, point);
  const pins = useMemo(() => {
    const shown = selected && !masters.some((m) => m.id === selected.id) ? [...masters, selected] : masters;
    return shown.flatMap((m) => (m.location ? [{ master: m, at: toMapPoint(map, m.location) }] : []));
  }, [map, masters, selected]);
  const selectedPin = pins.find((p) => p.master.id === selected?.id);

  const fitAll = () => fitView([...(me ? [me] : []), ...pins.map((p) => p.at)], map, box, 520);
  /** What is drawn now. While fingers move, the ready picture is only shifted and scaled. */
  const [view, setView] = useState<MapView>(() =>
    selectedPin ? fitView([selectedPin.at], map, box, 700) : fitAll(),
  );
  const target = useRef(view);
  const [shift] = useState(() => new Animated.ValueXY());
  const [zoom] = useState(() => new Animated.Value(1));
  useLayoutEffect(() => {
    target.current = view;
    shift.setValue({ x: 0, y: 0 });
    zoom.setValue(1);
  }, [view, shift, zoom]);

  // Another set of masters may be out of sight, then the map moves to show them.
  const [fitted, setFitted] = useState(masters);
  const scale = box.width / view.w;
  const isVisible = (p: MapPoint) =>
    Math.abs(p.x - view.x) * scale < box.width / 2 - 20 &&
    Math.abs(p.y - view.y) * scale < box.height / 2 - 20;
  if (fitted !== masters) {
    setFitted(masters);
    if (!selectedPin && pins.length && !pins.some((p) => isVisible(p.at))) setView(fitAll());
  }

  /* eslint-disable react-hooks/refs -- the ref is read only while a finger moves, never while rendering */
  const gesture = useMemo(() => {
    const drawn = () => box.width / view.w;
    const moveTo = (next: MapView) => {
      const to = clampView(next, map, box);
      target.current = to;
      const z = box.width / to.w;
      shift.setValue({ x: (view.x - to.x) * z, y: (view.y - to.y) * z });
      zoom.setValue(z / drawn());
    };
    const redraw = () => {
      const to = target.current;
      if (to.x !== view.x || to.y !== view.y || to.w !== view.w) setView(to);
    };
    const pan = Gesture.Pan()
      .runOnJS(true)
      .onChange((e) => {
        const now = target.current;
        const z = box.width / now.w;
        moveTo({ ...now, x: now.x - e.changeX / z, y: now.y - e.changeY / z });
      })
      .onEnd(redraw);
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onChange((e) => {
        const now = target.current;
        const { w } = clampView({ ...now, w: now.w / e.scaleChange }, map, box);
        // The place between the fingers stays where it is.
        const dx = (e.focalX - box.width / 2) / box.width;
        const dy = (e.focalY - box.height / 2) / box.width;
        moveTo({ w, x: now.x + dx * (now.w - w), y: now.y + dy * (now.w - w) });
      })
      .onEnd(redraw);
    return Gesture.Simultaneous(pan, pinch);
  }, [view, map, box, shift, zoom]);
  /* eslint-enable react-hooks/refs */

  const zoomBy = (factor: number) => setView(clampView({ ...view, w: view.w * factor }, map, box));
  async function showMe() {
    const at = insideMap(map, point ?? (await locate()));
    setView(at ? clampView({ ...at, w: Math.min(view.w, 700) }, map, box) : fitAll());
  }

  const place = (at: MapPoint) => ({
    left: box.width / 2 + (at.x - view.x) * scale,
    top: box.height / 2 + (at.y - view.y) * scale,
  });
  const groups = groupPins(
    pins.filter((p) => p !== selectedPin),
    scale,
  );
  return (
    <>
      <GestureDetector gesture={gesture}>
        <View style={[StyleSheet.absoluteFill, styles.surface]}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { transform: [{ translateX: shift.x }, { translateY: shift.y }, { scale: zoom }] },
            ]}
          >
            <Drawing map={map} view={view} box={box} />
            {map.places.map((p) => (
              <View key={p.name} pointerEvents="none" style={[styles.anchor, place(p)]}>
                <Text
                  variant="label"
                  style={[styles.place, { color: colors.ink, textShadowColor: colors.background }]}
                >
                  {p.name}
                </Text>
              </View>
            ))}
            {me ? (
              <View pointerEvents="none" style={[styles.anchor, place(me)]}>
                <View style={styles.me} />
              </View>
            ) : null}
            {groups.map((group) => {
              const { master } = group[0]!;
              return group.length > 1 ? (
                <Pin
                  key={`group-${master.id}`}
                  style={place(middle(group.map((p) => p.at)))}
                  label={t('Мастера: {0}', group.length)}
                  count={group.length}
                  onPress={() =>
                    setView(
                      fitView(
                        group.map((p) => p.at),
                        map,
                        box,
                        240,
                      ),
                    )
                  }
                />
              ) : (
                <Pin
                  key={master.id}
                  style={place(group[0]!.at)}
                  label={`${master.name}, ${master.categories.map((c) => t(CATEGORY_NAMES[c])).join(', ')}`}
                  icon={category ?? master.categories[0] ?? 'nails'}
                  onPress={() => onSelect(master.id)}
                />
              );
            })}
            {selectedPin ? (
              <Pin
                style={place(selectedPin.at)}
                label={selectedPin.master.name}
                icon={category ?? selectedPin.master.categories[0] ?? 'nails'}
                selected
                onPress={() => undefined}
              />
            ) : null}
          </Animated.View>
        </View>
      </GestureDetector>
      <Text style={[styles.credit, { backgroundColor: colors.background, color: colors.muted }]}>
        © OpenStreetMap contributors, Overture Maps
      </Text>
      <View style={styles.buttons}>
        <MapButton icon="plus" label="+" onPress={() => zoomBy(0.6)} />
        <MapButton icon="minus" label="−" onPress={() => zoomBy(1.7)} />
        <MapButton icon="aim" label={t('Вы')} onPress={() => void showMe()} />
      </View>
    </>
  );
}

/** Half a screen more on every side, so that a drag does not run into emptiness. */
const EXTRA = 0.5;

const Drawing = memo(function Drawing({ map, view, box }: { map: CityMap; view: MapView; box: Size }) {
  const { map: ink } = useColors();
  const size = 1 + EXTRA * 2;
  const w = view.w * size;
  const h = (w * box.height) / box.width;
  const { land, roads } = map;
  return (
    <Svg
      aria-hidden
      width={box.width * size}
      height={box.height * size}
      viewBox={`${view.x - w / 2} ${view.y - h / 2} ${w} ${h}`}
      style={{ position: 'absolute', left: -box.width * EXTRA, top: -box.height * EXTRA }}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={land.green} fill={ink.green} />
      <Path d={land.sand} fill={ink.sand} />
      <Path d={land.sea} fill={ink.sea} />
      <Path d={roads.path} stroke={ink.path} strokeWidth={2} />
      <Path d={roads.street} stroke={ink.road} strokeWidth={6} />
      <Path d={roads.road} stroke={ink.road} strokeWidth={9} />
      <Path d={roads.main} stroke={ink.main} strokeWidth={11} />
    </Svg>
  );
});

interface PinProps {
  style: { left: number; top: number };
  label: string;
  icon?: IconName;
  count?: number;
  selected?: boolean;
  onPress: () => void;
}
function Pin({ style, label, icon, count, selected = false, onPress }: PinProps) {
  const colors = useColors();
  const color = selected ? colors.onPink : colors.onButton;
  return (
    <View style={[styles.anchor, style]}>
      <Pressable
        role="button"
        aria-label={label}
        aria-pressed={selected}
        accessibilityState={{ selected }}
        hitSlop={4}
        onPress={onPress}
        style={[
          styles.pin,
          { backgroundColor: selected ? colors.pink : colors.button, borderColor: colors.background },
          selected && { transform: [{ scale: 1.2 }] },
        ]}
      >
        {icon ? <Icon name={icon} size={22} color={color} /> : null}
        {count ? (
          <Text variant="strong" style={{ color }}>
            {count}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

function MapButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      style={[styles.button, { backgroundColor: colors.background, borderColor: colors.line }]}
    >
      <Icon name={icon} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The map itself is never mirrored, whatever the direction of the text around it.
  box: { flex: 1, overflow: 'hidden', direction: 'ltr' },
  surface: Platform.OS === 'web' ? { cursor: 'grab', userSelect: 'none' } : {},
  // A point of no size: whatever is inside is centred on it.
  anchor: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  place: { width: 140, textAlign: 'center', textShadowRadius: 4 },
  me: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#ffffff',
    backgroundColor: '#2f7bf6',
  },
  pin: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttons: { position: 'absolute', right: 12, bottom: 28, gap: 8 },
  button: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  credit: { position: 'absolute', left: 0, bottom: 0, fontSize: 11, lineHeight: 16, paddingHorizontal: 6 },
});
