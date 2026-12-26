import { Linking } from 'react-native';

export async function openVenueInMaps(
  venue?: string,
  city?: string
): Promise<boolean> {
  const parts = [venue?.trim(), city?.trim(), '日本'].filter(Boolean);
  const query = encodeURIComponent(parts.join(' '));
  const url = `https://www.google.com/maps/search/?api=1&query=${query}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
