// Unlimited Multi-Profile Browser Store (localStorage with legacy migration)
// Stores compact birth profiles (each ~180 bytes -> easily supports hundreds of profiles locally).
// Fresh visits start with ZERO sample profiles so users immediately enter their own birth details.

import {DEFAULT_SETTINGS} from './ephemeris.js';

const STORE_V3_KEY = 'kalachakra_v3_store';
const LEGACY_V2_KEY = 'kalachakra_v2_state';

export function makeProfileId(name = 'profile') {
  const slug = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 18) || 'native';
  return `${slug}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function normalizeProfile(raw) {
  if (!raw || !raw.date) return null;
  return {
    id: raw.id || makeProfileId(raw.name),
    name: String(raw.name || 'Native').trim() || 'Native',
    date: raw.date,
    time: raw.time || '12:00',
    placeName: String(raw.placeName || 'Custom Location').trim(),
    lat: Number.isFinite(Number(raw.lat)) ? Number(raw.lat) : 20.5937,
    lon: Number.isFinite(Number(raw.lon)) ? Number(raw.lon) : 78.9629,
    tz: Number.isFinite(Number(raw.tz)) ? Number(raw.tz) : 5.5,
    customEvents: Array.isArray(raw.customEvents) ? raw.customEvents : [],
    spouseBirth: raw.spouseBirth && raw.spouseBirth.date ? raw.spouseBirth : null,
  };
}

export function loadStore() {
  const base = {
    profiles: [],
    activeProfileId: null,
    settings: {...DEFAULT_SETTINGS, weights: {...DEFAULT_SETTINGS.weights}},
    preferredDesktopLayout: 'cockpit',
    seekerFreq: 'life',
    activeTab: 'observatory',
  };

  try {
    const rawV3 = localStorage.getItem(STORE_V3_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      const profiles = Array.isArray(parsed.profiles)
        ? parsed.profiles.map(normalizeProfile).filter(Boolean)
        : [];
      const activeProfileId =
        profiles.some((p) => p.id === parsed.activeProfileId)
          ? parsed.activeProfileId
          : profiles[0]?.id || null;
      return {
        ...base,
        profiles,
        activeProfileId,
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings || {}),
          weights: {...DEFAULT_SETTINGS.weights, ...(parsed.settings?.weights || {})},
        },
        preferredDesktopLayout: parsed.preferredDesktopLayout || 'cockpit',
        seekerFreq: parsed.seekerFreq || 'life',
        activeTab: parsed.activeTab || 'observatory',
      };
    }

    // One-time migration from v2: ONLY preserve genuine user-entered charts (never sample preset!)
    const rawV2 = localStorage.getItem(LEGACY_V2_KEY);
    if (rawV2) {
      const legacy = JSON.parse(rawV2);
      const profiles = [];
      if (legacy.isCustomProfile && legacy.birth) {
        const migrated = normalizeProfile({
          ...legacy.birth,
          customEvents: legacy.customEvents || [],
          spouseBirth: legacy.spouseBirth || null,
        });
        if (migrated) profiles.push(migrated);
      }
      return {
        ...base,
        profiles,
        activeProfileId: profiles[0]?.id || null,
        settings: {
          ...DEFAULT_SETTINGS,
          ...(legacy.settings || {}),
          weights: {...DEFAULT_SETTINGS.weights, ...(legacy.settings?.weights || {})},
        },
        preferredDesktopLayout: legacy.preferredDesktopLayout || 'cockpit',
        seekerFreq: legacy.seekerFreq || 'life',
        activeTab: legacy.activeTab || 'observatory',
      };
    }
  } catch {
    // Ignore corrupt or private-mode storage errors
  }

  return base;
}

export function saveStore(state) {
  try {
    const payload = {
      profiles: state.profiles.map((p) => ({
        id: p.id,
        name: p.name,
        date: p.date,
        time: p.time,
        placeName: p.placeName,
        lat: p.lat,
        lon: p.lon,
        tz: p.tz,
        customEvents: p.customEvents || [],
        spouseBirth: p.spouseBirth || null,
      })),
      activeProfileId: state.activeProfileId,
      settings: state.settings,
      preferredDesktopLayout: state.preferredDesktopLayout,
      seekerFreq: state.seekerFreq,
      activeTab: state.activeTab,
    };
    localStorage.setItem(STORE_V3_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function upsertProfile(profiles, entry) {
  const norm = normalizeProfile(entry);
  if (!norm) return {profiles, saved: null};
  const idx = profiles.findIndex((p) => p.id === norm.id);
  const next = [...profiles];
  if (idx >= 0) {
    next[idx] = {...next[idx], ...norm};
    return {profiles: next, saved: next[idx]};
  }
  next.push(norm);
  return {profiles: next, saved: norm};
}

export function removeProfile(profiles, id) {
  return profiles.filter((p) => p.id !== id);
}
