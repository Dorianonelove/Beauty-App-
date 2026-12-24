import type { LanguageCode } from '@beauty/contract';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { FLAGS } from './flags';

export function Flag({ code, size = 22 }: { code: LanguageCode; size?: number }) {
	return (
		<View aria-hidden style={[styles.round, { width: size, height: size, borderRadius: size / 2 }]}>
			<SvgXml xml={FLAGS[code]} width={size} height={size} />
		</View>
	);
}

const styles = StyleSheet.create({ round: { overflow: 'hidden', flexShrink: 0 } });
