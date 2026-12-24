import * as Location from 'expo-location';

export interface Point {
	lat: number;
	lng: number;
}

export async function askLocation(): Promise<Point | null> {
	try {
		const { granted } = await Location.requestForegroundPermissionsAsync();
		if (!granted) return null;
		const position =
			(await Location.getLastKnownPositionAsync({ maxAge: 600_000 })) ??
			// Indoors a phone may search for satellites without end.
			(await Promise.race([
				Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
				new Promise<null>((resolve) => setTimeout(() => resolve(null), 15_000)),
			]));
		if (!position) return null;
		return { lat: position.coords.latitude, lng: position.coords.longitude };
	} catch {
		return null;
	}
}
