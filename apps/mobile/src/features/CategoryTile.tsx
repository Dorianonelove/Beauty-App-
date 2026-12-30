import { Pressable, StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

interface Props {
	icon: IconName;
	title: string;
	selected: boolean;
	onPress: () => void;
	style?: StyleProp<ViewStyle>;
}

export function CategoryTile({ icon, title, selected, onPress, style }: Props) {
	const colors = useColors();
	return (
		<Pressable
			role="button"
			aria-pressed={selected}
			accessibilityState={{ selected }}
			aria-label={title}
			onPress={onPress}
			style={[styles.tile, style]}
		>
			<View style={[styles.icon, { backgroundColor: selected ? colors.button : colors.soft }]}>
				<Icon name={icon} size={30} color={selected ? colors.onButton : colors.accent} />
			</View>
			<Text variant="label" numberOfLines={2} style={{ textAlign: 'center' }}>
				{title}
			</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	tile: { alignItems: 'center', gap: 8 },
	icon: { width: 76, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
