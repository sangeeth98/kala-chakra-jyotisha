// Timezone estimator + Live OpenStreetMap Nominatim place search & reverse geocoding.
// Offline global countries, states/prefectures/counties & cities are served by geo-atlas.js.

import {getGeoCoreSync} from './geo-atlas.js';

export function estimateTimezone(lat, lon) {
  if (lat >= 5.5 && lat <= 37.5 && lon >= 68.0 && lon <= 97.5) {
    if (lat >= 27.0 && lat <= 30.5 && lon >= 81.5 && lon <= 87.8) return 5.75;
    if (lat >= 20.6 && lat < 25.3 && lon >= 88.8 && lon <= 92.6) return 6.0;
    return 5.5;
  }
  if (lat >= 18 && lat <= 53 && lon >= 74 && lon <= 135) return 8.0;
  return Math.max(-12, Math.min(14, Math.round(lon / 15)));
}

export async function searchRemotePlaces(query, signal) {
  const q = (query || '').trim();
  if (q.length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`;
  try {
    const res = await fetch(url, {signal, headers: {'Accept-Language': 'en'}});
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((item, i) => {
      const lat = Number(item.lat);
      const lon = Number(item.lon);
      const addr = item.address || {};
      const city = addr.city || addr.town || addr.village || addr.state_district || addr.county || item.name;
      const state = addr.state || addr.region || '';
      const country = addr.country || '';
      const shortName =
        [city, state, country].filter(Boolean).slice(0, 3).join(', ') ||
        item.display_name.split(',').slice(0, 3).join(',');
      return {
        id: `osm-${item.place_id || i}`,
        name: shortName,
        region: country || 'Map',
        cc: (addr.country_code || '').toUpperCase(),
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        tz: estimateTimezone(lat, lon),
        source: 'osm',
      };
    });
  } catch {
    return [];
  }
}

export async function reverseGeocode(lat, lon) {
  let fallbackName = `Pin (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
  let fallbackTz = estimateTimezone(lat, lon);
  const core = getGeoCoreSync();
  if (core) {
    let best = null;
    let bestD = 999;
    for (const a of core.allAdmins) {
      const d = Math.hypot(a.lat - lat, a.lon - lon);
      if (d < bestD) { bestD = d; best = a; }
    }
    if (best && bestD < 2.2) {
      fallbackName = `${best.name}, ${best.countryName}`;
      fallbackTz = best.tz;
    }
  }
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`,
      {headers: {'Accept-Language': 'en'}},
    );
    if (!res.ok) return {name: fallbackName, tz: fallbackTz};
    const item = await res.json();
    const addr = item.address || {};
    const primary = addr.city || addr.town || addr.state_district || addr.county || addr.village || addr.state;
    const secondary = addr.state && addr.state !== primary ? addr.state : addr.country;
    const label = [primary, secondary].filter(Boolean).join(', ') || fallbackName;
    return {name: label, tz: fallbackTz};
  } catch {
    return {name: fallbackName, tz: fallbackTz};
  }
}
