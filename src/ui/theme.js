// Unified Device-Default Light & Dark Theme Controller + Colorblind-Safe Graph Palettes
// Follows modern-web-guidance: dark-mode & dark-mode-toggle
// Default = System/Device preference (no stored value, <meta name="color-scheme" content="light dark">).

import {t} from '../i18n/index.js';

const SCHEME_KEY = 'color-scheme';
const mqDark = window.matchMedia('(prefers-color-scheme: dark)');

export function getThemePreference() {
  try {
    const v = localStorage.getItem(SCHEME_KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    // Ignore blocked storage
  }
  return 'system';
}

export function isDarkTheme() {
  const pref = getThemePreference();
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  return mqDark.matches;
}

export function applyThemePreference(pref) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = pref === 'dark' ? 'dark' : pref === 'light' ? 'light' : 'light dark';
  if (meta) meta.setAttribute('content', content);

  try {
    if (pref === 'dark' || pref === 'light') localStorage.setItem(SCHEME_KEY, pref);
    else localStorage.removeItem(SCHEME_KEY);
  } catch {
    // Ignore blocked storage
  }

  const dark = isDarkTheme();
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', dark ? '#0b101d' : '#f3f0e8');
  return dark;
}

export function cycleThemePreference() {
  const curr = getThemePreference();
  // Cycle: system -> dark -> light -> system (or if already dark on system, go light first so click is immediately visible!)
  let next;
  if (curr === 'system') next = mqDark.matches ? 'light' : 'dark';
  else if (curr === 'dark') next = mqDark.matches ? 'system' : 'light';
  else next = mqDark.matches ? 'dark' : 'system';
  applyThemePreference(next);
  return next;
}

export function themeLabel() {
  const pref = getThemePreference();
  if (pref === 'system') return isDarkTheme() ? t('theme.autoDark') : t('theme.autoLight');
  return pref === 'dark' ? t('theme.dark') : t('theme.light');
}

export function onThemeChange(cb) {
  const handle = () => {
    const dark = isDarkTheme();
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#0b101d' : '#f3f0e8');
    cb(dark);
  };
  mqDark.addEventListener('change', handle);
  window.addEventListener('storage', (e) => {
    if (e.key === SCHEME_KEY) {
      applyThemePreference(getThemePreference());
      cb(isDarkTheme());
    }
  });
}

// Maximally distinct, color-wheel-separated, high-contrast colors for the 5 Life-Flow Dimensions
// Eliminates the orange-vs-brown ambiguity in both Dark and Light modes.
export function getDimPalette(dark = isDarkTheme()) {
  if (dark) {
    return {
      composite: '#f8fafc',
      artha: '#f59e0b',   // Warm Gold (Career)
      dharma: '#a78bfa',  // Electric Violet (Purpose)
      kama: '#fb7185',    // Vivid Rose (Love)
      moksha: '#22d3ee',  // Bright Cyan (Peace)
      vitality: '#34d399', // Fresh Emerald (Health)
    };
  }
  return {
    composite: '#0f172a',
    artha: '#b45309',   // Deep Ochre Gold (Career)
    dharma: '#6d28d9',  // Royal Violet (Purpose)
    kama: '#e11d48',    // Crimson Rose (Love)
    moksha: '#0284c7',  // Cerulean Blue (Peace)
    vitality: '#059669', // Deep Emerald (Health)
  };
}

// High-contrast planet ink adjusted for Dark vs Light SVG backgrounds
export function planetInk(baseHex, dark = isDarkTheme()) {
  if (!dark) return baseHex;
  const MAP = {
    '#d97706': '#fbbf24', // Surya
    '#0284c7': '#38bdf8', // Chandra
    '#dc2626': '#f87171', // Mangala
    '#15803d': '#4ade80', // Budha
    '#b45309': '#fb923c', // Guru
    '#be185d': '#f472b6', // Shukra
    '#1d4ed8': '#60a5fa', // Shani
    '#7c3aed': '#c084fc', // Rahu
    '#0f766e': '#2dd4bf', // Ketu
  };
  return MAP[baseHex.toLowerCase()] || baseHex;
}

// Consistent SVG Chart Palette across Kundali, Kala-Chakra Wheel, Timeline & Spouse Curves
export function getChartPalette(dark = isDarkTheme()) {
  if (dark) {
    return {
      bg: '#0f1626',
      bgAlt: '#151f33',
      bgCenter: '#11192b',
      border: '#334155',
      line: '#293548',
      lineStrong: '#475569',
      ink: '#f1f5f9',
      inkSec: '#cbd5e1',
      inkMute: '#94a3b8',
      accent: '#fb923c',
      sadeFill: 'rgba(129, 140, 248, 0.14)',
      grid: 'rgba(148, 163, 184, 0.14)',
      partnerA: '#38bdf8',
      partnerB: '#f472b6',
      coupleFlow: '#34d399',
    };
  }
  return {
    bg: '#fffdf9',
    bgAlt: '#f5f2e9',
    bgCenter: '#fbf8f1',
    border: '#16181d',
    line: '#bfb8a8',
    lineStrong: '#8b8475',
    ink: '#16181d',
    inkSec: '#3e434d',
    inkMute: '#5a606c',
    accent: '#c83e1d',
    sadeFill: 'rgba(99, 102, 241, 0.09)',
    grid: '#e5e0d4',
    partnerA: '#0284c7',
    partnerB: '#e11d48',
    coupleFlow: '#059669',
  };
}
