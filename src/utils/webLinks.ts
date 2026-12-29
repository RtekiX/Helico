import { isValidCoord, resolveCityGeo } from '../data/japanGeo';

export interface InAppBrowserTarget {
  /** Safe external https/http URL for system browser / Google Maps handoff */
  url: string;
  /** Optional allowlisted embed URL for Web iframe preview (maps only) */
  embedUrl?: string;
  /** Short clean site or venue title shown in the browser top bar */
  title?: string;
  /** 'map' shows map icon on fallback card; 'link' shows external link icon */
  kind?: 'map' | 'link';
}

const EMBEDDABLE_MAP_HOSTS = new Set([
  'www.openstreetmap.org',
  'openstreetmap.org',
  'maps.google.com',
]);

/**
 * Strict URL protocol allowlist — ONLY https:// and http:// are allowed.
 * Rejects javascript:, data:, file:, blob:, vbscript:, intent:, about:, control chars, etc.
 */
export function sanitizeSafeWebUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Reject ASCII control characters / newlines that could smuggle protocols
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts a clean bare hostname (no protocol, no www., no query/path clutter).
 */
export function extractBareHostname(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return rawUrl.trim();
  }
}

/**
 * Web iframe allowlist: ONLY known embed-friendly map endpoints are framed.
 * Anti-iframe domains (ctrip, eplus, x.com, etc.) route directly to the clean bridge card
 * so Web never renders a broken blank iframe or triggers X-Frame-Options console errors.
 */
export function isWebEmbeddableUrl(rawUrl?: string | null): boolean {
  const safe = sanitizeSafeWebUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (!EMBEDDABLE_MAP_HOSTS.has(host)) return false;
    if (host.includes('openstreetmap.org')) {
      return parsed.pathname.startsWith('/export/embed.html');
    }
    if (host === 'maps.google.com') {
      return parsed.searchParams.get('output') === 'embed';
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Builds an in-app browser target for viewing a venue map:
 * - externalUrl: clean Google Maps search URL (no hardcoded '日本'!)
 * - embedUrl: interactive OpenStreetMap embed when real coords exist, else city-level OpenStreetMap embed
 */
export function buildInAppMapTarget(params: {
  venue?: string;
  city?: string;
  lat?: number;
  lon?: number;
}): InAppBrowserTarget | null {
  const v = params.venue?.trim() ?? '';
  const c = params.city?.trim() ?? '';
  const label = v || c || '';
  const parts = [v, c].filter(Boolean);
  const hasCoords = isValidCoord(params.lat, params.lon);

  let externalUrl = '';
  let embedUrl = '';

  if (parts.length > 0) {
    const q = encodeURIComponent(parts.join(' '));
    externalUrl = `https://www.google.com/maps/search/?api=1&query=${q}`;
    if (hasCoords) {
      const lat = params.lat!;
      const lon = params.lon!;
      const bbox = `${(lon - 0.0085).toFixed(5)},${(lat - 0.006).toFixed(5)},${(lon + 0.0085).toFixed(5)},${(lat + 0.006).toFixed(5)}`;
      embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)},${lon.toFixed(5)}`;
    } else {
      const cityGeo = c ? resolveCityGeo(c) : null;
      if (cityGeo) {
        const bbox = `${(cityGeo.lon - 0.045).toFixed(5)},${(cityGeo.lat - 0.032).toFixed(5)},${(cityGeo.lon + 0.045).toFixed(5)},${(cityGeo.lat + 0.032).toFixed(5)}`;
        embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${cityGeo.lat.toFixed(5)},${cityGeo.lon.toFixed(5)}`;
      }
    }
  } else if (hasCoords) {
    const lat = params.lat!;
    const lon = params.lon!;
    const q = encodeURIComponent(`${lat},${lon}`);
    externalUrl = `https://www.google.com/maps/search/?api=1&query=${q}`;
    const bbox = `${(lon - 0.0085).toFixed(5)},${(lat - 0.006).toFixed(5)},${(lon + 0.0085).toFixed(5)},${(lat + 0.006).toFixed(5)}`;
    embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)},${lon.toFixed(5)}`;
  } else {
    return null;
  }

  return {
    url: externalUrl,
    embedUrl,
    title: label || '地图',
    kind: 'map',
  };
}

/**
 * Friendly short display name for common ticket/travel domains.
 */
export function inferLinkTitle(url: string, fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim();
  const host = extractBareHostname(url);
  if (host.includes('eplus.jp')) return 'e+';
  if (host.includes('ctrip.com')) return '携程';
  if (host.includes('t.pia.jp')) return 'チケットぴあ';
  if (host.includes('l-tike.com')) return 'ローソンチケット';
  if (host.includes('google.com')) return 'Google Maps';
  if (host.includes('openstreetmap.org')) return 'OpenStreetMap';
  if (host === 'x.com' || host.endsWith('.x.com') || host.includes('twitter.com')) {
    return 'X';
  }
  return host;
}
