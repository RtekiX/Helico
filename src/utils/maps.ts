import { Linking } from 'react-native';

export async function openVenueInMaps(
  venue?: string,
  city?: string,
  lat?: number,
  lon?: number
): Promise<boolean> {
  const parts = [venue?.trim(), city?.trim()].filter(Boolean);
  const query =
    parts.length > 0
      ? encodeURIComponent(parts.join(' '))
      : typeof lat === 'number' &&
          typeof lon === 'number' &&
          Number.isFinite(lat) &&
          Number.isFinite(lon)
        ? encodeURIComponent(`${lat},${lon}`)
        : '';
  if (!query) return false;
  const url = `https://www.google.com/maps/search/?api=1&query=${query}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
