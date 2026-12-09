// Core Multi-Lingual Engine for Kala-Chakra Jyotisha Observatory
// - Supports 18 languages: English + 11 classical Indian astrology languages + 6 global languages
// - Bundles only English inline; lazy-loads locale packs from ./assets/locales/<lang>.json
// - Preserves deterministic numeric indices in ephemeris.js and localizes at render time
// - Uses Intl.Segmenter for grapheme-safe Indic/CJK short labels and Intl.DateTimeFormat for dates

import {EN_LOCALE} from './en.js';

const STORAGE_KEY = 'kalachakra_lang';

export const LANGUAGES = [
  // Indian Jyotisha Traditions (12)
  {code: 'en', group: 'indian', native: 'English', english: 'English', short: 'EN', tradition: 'Romanized Jyotisha', font: null},
  {code: 'ta', group: 'indian', native: 'தமிழ்', english: 'Tamil', short: 'தமிழ்', tradition: 'Tamil Jothidam · Panchangam', font: 'Noto+Sans+Tamil:wght@400;600;700;800', cssFont: "'Noto Sans Tamil', 'Tamil Sangam MN', 'Nirmala UI', 'Droid Sans Tamil'"},
  {code: 'hi', group: 'indian', native: 'हिन्दी', english: 'Hindi', short: 'हिन्दी', tradition: 'Parashari Jyotish · Kundali', font: 'Noto+Sans+Devanagari:wght@400;600;700;800', cssFont: "'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', 'Droid Sans Devanagari'"},
  {code: 'sa', group: 'indian', native: 'संस्कृतम्', english: 'Sanskrit', short: 'संस्कृत', tradition: 'Classical Hora Shastra', font: 'Noto+Sans+Devanagari:wght@400;600;700;800', cssFont: "'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', 'Droid Sans Devanagari'"},
  {code: 'te', group: 'indian', native: 'తెలుగు', english: 'Telugu', short: 'తెలుగు', tradition: 'Telugu Jyotishyam', font: 'Noto+Sans+Telugu:wght@400;600;700;800', cssFont: "'Noto Sans Telugu', 'Kohinoor Telugu', 'Nirmala UI'"},
  {code: 'kn', group: 'indian', native: 'ಕನ್ನಡ', english: 'Kannada', short: 'ಕನ್ನಡ', tradition: 'Kannada Jyotishya', font: 'Noto+Sans+Kannada:wght@400;600;700;800', cssFont: "'Noto Sans Kannada', 'Nirmala UI'"},
  {code: 'ml', group: 'indian', native: 'മലയാളം', english: 'Malayalam', short: 'മലയാളം', tradition: 'Kerala Jyothisham · Jathakam', font: 'Noto+Sans+Malayalam:wght@400;600;700;800', cssFont: "'Noto Sans Malayalam', 'Malayalam Sangam MN', 'Nirmala UI'"},
  {code: 'mr', group: 'indian', native: 'मराठी', english: 'Marathi', short: 'मराठी', tradition: 'Marathi Jyotish · Panchang', font: 'Noto+Sans+Devanagari:wght@400;600;700;800', cssFont: "'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', 'Droid Sans Devanagari'"},
  {code: 'bn', group: 'indian', native: 'বাংলা', english: 'Bengali', short: 'বাংলা', tradition: 'Bengal Jyotish · Panjika', font: 'Noto+Sans+Bengali:wght@400;600;700;800', cssFont: "'Noto Sans Bengali', 'Bangla Sangam MN', 'Nirmala UI'"},
  {code: 'gu', group: 'indian', native: 'ગુજરાતી', english: 'Gujarati', short: 'ગુજરાતી', tradition: 'Gujarati Jyotish · Panchang', font: 'Noto+Sans+Gujarati:wght@400;600;700;800', cssFont: "'Noto Sans Gujarati', 'Gujarati Sangam MN', 'Nirmala UI'"},
  {code: 'or', group: 'indian', native: 'ଓଡ଼ିଆ', english: 'Odia', short: 'ଓଡ଼ିଆ', tradition: 'Odia Panjika · Jyotisha', font: 'Noto+Sans+Oriya:wght@400;600;700;800', cssFont: "'Noto Sans Oriya', 'Oriya Sangam MN', 'Nirmala UI'"},
  {code: 'pa', group: 'indian', native: 'ਪੰਜਾਬੀ', english: 'Punjabi', short: 'ਪੰਜਾਬੀ', tradition: 'Punjabi Janam Kundli', font: 'Noto+Sans+Gurmukhi:wght@400;600;700;800', cssFont: "'Noto Sans Gurmukhi', 'Gurmukhi MN', 'Nirmala UI'"},

  // Global Languages (6)
  {code: 'es', group: 'global', native: 'Español', english: 'Spanish', short: 'ES', tradition: 'Astrología Védica', font: null},
  {code: 'fr', group: 'global', native: 'Français', english: 'French', short: 'FR', tradition: 'Astrologie Védique', font: null},
  {code: 'de', group: 'global', native: 'Deutsch', english: 'German', short: 'DE', tradition: 'Vedische Astrologie', font: null},
  {code: 'ja', group: 'global', native: '日本語', english: 'Japanese', short: '日本語', tradition: 'ジョーティシュ · 宿曜道', font: 'Noto+Sans+JP:wght@400;600;700;800', cssFont: "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'Droid Sans Japanese'"},
  {code: 'ru', group: 'global', native: 'Русский', english: 'Russian', short: 'RU', tradition: 'Джйотиш · Ведическая астрология', font: null},
  {code: 'zh', group: 'global', native: '中文', english: 'Chinese', short: '中文', tradition: '印度占星 · 吠陀星盘', font: 'Noto+Sans+SC:wght@400;600;700;800', cssFont: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei'"},
];

const LANG_BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));
const localeCache = new Map([['en', EN_LOCALE]]);
const loadedFonts = new Set();
const listeners = new Set();

let currentCode = 'en';
let activeLocale = EN_LOCALE;
let loadingCode = null;

export function getLang() {
  return currentCode;
}

export function getLangMeta(code = currentCode) {
  return LANG_BY_CODE.get(code) || LANGUAGES[0];
}

export function isLangLoading() {
  return Boolean(loadingCode);
}

export function onLangChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyListeners() {
  for (const cb of listeners) {
    try {
      cb(currentCode, getLangMeta(currentCode));
    } catch {
      // keep other subscribers safe
    }
  }
}

function applyDocumentLang(code) {
  const meta = getLangMeta(code);
  document.documentElement.lang = code;
  document.documentElement.dataset.lang = code;

  // Apply script-optimized font stack seamlessly while preserving self-hosted Inter for Latin
  if (meta.cssFont) {
    document.documentElement.style.setProperty(
      '--font-ui',
      `'Inter', ${meta.cssFont}, system-ui, -apple-system, BlinkMacSystemFont, sans-serif`,
    );
  } else {
    document.documentElement.style.removeProperty('--font-ui');
  }

  // Optional non-blocking Google Font stylesheet for crisp Indic/CJK rendering on desktop Linux/Windows
  // Gracefully offline-safe because native OS fonts render immediately via font-display: swap.
  if (meta.font && !loadedFonts.has(meta.font)) {
    loadedFonts.add(meta.font);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${meta.font}&display=swap`;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  }
}

export async function loadLocalePack(code) {
  if (localeCache.has(code)) return localeCache.get(code);
  const res = await fetch(`./assets/locales/${code}.json`);
  if (!res.ok) throw new Error(`Locale pack ${code} returned ${res.status}`);
  const pack = await res.json();
  localeCache.set(code, pack);
  return pack;
}

export async function setLanguage(code, {persist = true} = {}) {
  const target = LANG_BY_CODE.has(code) ? code : 'en';
  if (target === currentCode && localeCache.has(target)) {
    applyDocumentLang(target);
    return target;
  }

  loadingCode = target;
  try {
    const pack = await loadLocalePack(target);
    currentCode = target;
    activeLocale = pack;
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Ignore blocked storage
      }
    }
    applyDocumentLang(target);
    loadingCode = null;
    notifyListeners();
    return target;
  } catch {
    loadingCode = null;
    if (target !== 'en') {
      currentCode = 'en';
      activeLocale = EN_LOCALE;
      applyDocumentLang('en');
      notifyListeners();
    }
    return currentCode;
  }
}

export async function initLanguage() {
  let saved = 'en';
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw && LANG_BY_CODE.has(raw)) saved = raw;
  } catch {
    // Ignore blocked storage
  }
  applyDocumentLang(saved);
  if (saved !== 'en') {
    await setLanguage(saved, {persist: false});
  }
  return currentCode;
}

// ---------------------------------------------------------------------------
// UI STRING TRANSLATOR (with {var} interpolation and guaranteed EN fallback)
// ---------------------------------------------------------------------------
export function t(key, vars = null) {
  let str = activeLocale?.ui?.[key] ?? EN_LOCALE.ui[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

// ---------------------------------------------------------------------------
// GRAPHEME-SAFE SHORTENER (never splits Indic vowel signs / conjuncts!)
// ---------------------------------------------------------------------------
function sliceGraphemes(str, maxClusters) {
  if (!str) return '';
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    try {
      const seg = new Intl.Segmenter(currentCode, {granularity: 'grapheme'});
      const out = [];
      for (const {segment} of seg.segment(str)) {
        out.push(segment);
        if (out.length >= maxClusters) break;
      }
      return out.join('');
    } catch {
      // fall through
    }
  }
  return [...str].slice(0, maxClusters).join('');
}

// ---------------------------------------------------------------------------
// ASTROLOGICAL NOMENCLATURE ACCESSORS (index-driven, instant fallback)
// ---------------------------------------------------------------------------
export function grahaName(idx) {
  return activeLocale?.astro?.grahas?.[idx] || EN_LOCALE.astro.grahas[idx] || '';
}

export function grahaShort(idx) {
  return activeLocale?.astro?.grahasShort?.[idx] || EN_LOCALE.astro.grahasShort[idx] || '';
}

export function grahaAlt(idx) {
  return activeLocale?.astro?.grahasAlt?.[idx] || EN_LOCALE.astro.grahasAlt[idx] || '';
}

export function grahaPair(idx) {
  const main = grahaName(idx);
  const alt = currentCode === 'en' ? EN_LOCALE.astro.grahasAlt[idx] : EN_LOCALE.astro.grahas[idx];
  return alt && alt !== main ? `${main} (${alt})` : main;
}

export function rashiName(idx) {
  const i = ((idx % 12) + 12) % 12;
  return activeLocale?.astro?.rashis?.[i] || EN_LOCALE.astro.rashis[i] || '';
}

export function rashiShort(idx) {
  const i = ((idx % 12) + 12) % 12;
  return activeLocale?.astro?.rashisShort?.[i] || EN_LOCALE.astro.rashisShort[i] || '';
}

export function nakshatraName(idx) {
  const i = ((idx % 27) + 27) % 27;
  return activeLocale?.astro?.nakshatras?.[i] || EN_LOCALE.astro.nakshatras[i] || '';
}

export function nakshatraShort(idx) {
  const i = ((idx % 27) + 27) % 27;
  const custom = activeLocale?.astro?.nakshatrasShort?.[i];
  if (custom) return custom;
  const full = nakshatraName(i);
  const maxC = currentCode === 'ja' || currentCode === 'zh' ? 2 : currentCode === 'en' || currentCode === 'es' || currentCode === 'fr' || currentCode === 'de' || currentCode === 'ru' ? 4 : 3;
  return sliceGraphemes(full, maxC);
}

export function bhavaShort(house1to12) {
  const i = Math.max(0, Math.min(11, (house1to12 || 1) - 1));
  return activeLocale?.astro?.bhavas?.[i] || EN_LOCALE.astro.bhavas[i] || '';
}

export function dimName(key) {
  return activeLocale?.astro?.dims?.[key] || EN_LOCALE.astro.dims[key] || key;
}

export function pakshaName(pakshaStr) {
  const k = pakshaStr === 'Krishna' ? 'Krishna' : 'Shukla';
  return activeLocale?.astro?.pakshas?.[k] || EN_LOCALE.astro.pakshas[k] || k;
}

export function tithiName(tithiNum1to30) {
  const n = Number(tithiNum1to30) || 1;
  const idx = n === 30 ? 15 : ((n - 1) % 15);
  return activeLocale?.astro?.tithis?.[idx] || EN_LOCALE.astro.tithis[idx] || '';
}

export function varaName(varaIdx0to6) {
  const i = ((Number(varaIdx0to6) % 7) + 7) % 7;
  return activeLocale?.astro?.varas?.[i] || EN_LOCALE.astro.varas[i] || '';
}

export function tarabalaName(taraNum1to9) {
  const i = Math.max(0, Math.min(8, (Number(taraNum1to9) || 1) - 1));
  return activeLocale?.astro?.tarabalas?.[i] || EN_LOCALE.astro.tarabalas[i] || '';
}

export function tarabalaBadge(taraNum1to9) {
  const i = Math.max(0, Math.min(8, (Number(taraNum1to9) || 1) - 1));
  return activeLocale?.astro?.taraBadges?.[i] || EN_LOCALE.astro.taraBadges[i] || '';
}

export function dignityName(engDignityStr) {
  const s = String(engDignityStr || '').toLowerCase();
  const key = s.includes('exalt')
    ? 'exalted'
    : s.includes('own')
    ? 'own'
    : s.includes('debil')
    ? 'debilitated'
    : s.includes('friend')
    ? 'friendly'
    : s.includes('enemy')
    ? 'enemy'
    : 'neutral';
  return activeLocale?.astro?.dignities?.[key] || EN_LOCALE.astro.dignities[key] || engDignityStr;
}

export function kootaName(idOrName) {
  const s = String(idOrName || '').toLowerCase();
  const key = s.includes('varna')
    ? 'varna'
    : s.includes('vash')
    ? 'vashya'
    : s.includes('tara')
    ? 'tara'
    : s.includes('yoni')
    ? 'yoni'
    : s.includes('maitri')
    ? 'maitri'
    : s.includes('gana')
    ? 'gana'
    : s.includes('bhak')
    ? 'bhakoot'
    : s.includes('nadi')
    ? 'nadi'
    : '';
  return (key && (activeLocale?.astro?.kootas?.[key] || EN_LOCALE.astro.kootas[key])) || idOrName;
}

// ---------------------------------------------------------------------------
// LOCALE-AWARE DATE / MONTH / WEEKDAY FORMATTERS (native Intl API)
// ---------------------------------------------------------------------------
const dateFmtCache = new Map();
function getDateFmt(optsKey, opts) {
  const k = `${currentCode}|${optsKey}`;
  if (!dateFmtCache.has(k)) {
    const loc = currentCode === 'en' ? 'en-GB' : currentCode === 'sa' ? 'hi-IN' : currentCode;
    try {
      dateFmtCache.set(k, new Intl.DateTimeFormat(loc, opts));
    } catch {
      dateFmtCache.set(k, new Intl.DateTimeFormat('en-GB', opts));
    }
  }
  return dateFmtCache.get(k);
}

export function formatDisplayDate(year, month1to12, day) {
  const d = new Date(Date.UTC(year, (month1to12 || 1) - 1, day || 1));
  return getDateFmt('dmy', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}).format(d);
}

export function formatMonthShort(month1to12) {
  const d = new Date(Date.UTC(2024, (month1to12 || 1) - 1, 15));
  return getDateFmt('mshort', {month: 'short', timeZone: 'UTC'}).format(d);
}

export function formatMonthYear(year, month1to12) {
  const d = new Date(Date.UTC(year, (month1to12 || 1) - 1, 15));
  return getDateFmt('my', {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(d);
}

export function formatWeekdayShort(dow0Sun) {
  // 2024-01-07 is a Sunday
  const d = new Date(Date.UTC(2024, 0, 7 + (((dow0Sun % 7) + 7) % 7)));
  return getDateFmt('wshort', {weekday: 'short', timeZone: 'UTC'}).format(d);
}

export function langButtonLabel() {
  return getLangMeta().short;
}
