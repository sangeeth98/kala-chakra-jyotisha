// Pure deterministic Indian Astrology (Jyotisha) & Astronomical Ephemeris Engine.
// Supports configurable Ayanamsha (Lahiri, KP, Raman, True Chitra), Whole-Sign / Equal Houses,
// D-1 / D-9 / D-10 / D-7 Vargas, Functional Benefic/Yogakaraka lordships, Shadbala, Sarvashtakavarga,
// 120-Year Vimshottari Mahadasha/Antardasha/Pratyantardasha, Personal Daily Tarabala & Calendar Almanac,
// 5-Dimension Purushartha Curves, and Detailed Double-Transit Life-Changing Events.

export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export const mod = (a, m) => ((a % m) + m) % m;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const SIDEREAL_YEAR = 365.256363;

export const AYANAMSHAS = [
  {id: 'lahiri', name: 'Lahiri (Chitrapaksha)', offsetAtJ2000: 23.8570833, note: 'Official Government of India & standard Parashari reference'},
  {id: 'kp', name: 'Krishnamurti (KP)', offsetAtJ2000: 23.7570833, note: 'Used in KP Stellar / Sub-Lord timing (~6′ less than Lahiri)'},
  {id: 'raman', name: 'B.V. Raman', offsetAtJ2000: 22.4605556, note: 'Traditional South Indian almanac system (~1°24′ less)'},
  {id: 'true_chitra', name: 'True Citra (Spica 180°)', offsetAtJ2000: 23.8695833, note: 'Exact optical alignment opposite the fixed star Spica'},
];

export const HOUSE_SYSTEMS = [
  {id: 'whole_sign', name: 'Whole Sign (Parashari Rashi)', note: 'Classical Vedic method: entire Lagna sign = House 1'},
  {id: 'equal', name: 'Equal House (30° from Lagna°)', note: 'Houses measured strictly in 30° spans from exact Ascendant degree'},
];

export const DEFAULT_SETTINGS = {
  ayanamsha: 'lahiri',
  houseSystem: 'whole_sign',
  chartStyle: 'north',
  weights: {artha: 1.0, dharma: 1.0, kama: 1.0, moksha: 1.0, vitality: 1.0},
};

export const PRESETS = [
  {
    id: 'jaipur-1990',
    label: 'Aarav Sharma · Jaipur (1990)',
    name: 'Aarav Sharma',
    date: '1990-05-15',
    time: '06:15',
    placeName: 'Jaipur, Rajasthan',
    lat: 26.9124,
    lon: 75.7873,
    tz: 5.5,
  },
  {
    id: 'ananya-1993',
    label: 'Ananya Iyer · Chennai (1993)',
    name: 'Ananya Iyer',
    date: '1993-09-24',
    time: '14:40',
    placeName: 'Chennai, Tamil Nadu',
    lat: 13.0827,
    lon: 80.2707,
    tz: 5.5,
  },
  {
    id: 'vivekananda-1863',
    label: 'Swami Vivekananda · Kolkata (1863)',
    name: 'Swami Vivekananda',
    date: '1863-01-12',
    time: '06:33',
    placeName: 'Kolkata, West Bengal',
    lat: 22.5726,
    lon: 88.3639,
    tz: 5.5,
  },
  {
    id: 'ramanujan-1887',
    label: 'Srinivasa Ramanujan · Erode (1887)',
    name: 'Srinivasa Ramanujan',
    date: '1887-12-22',
    time: '18:00',
    placeName: 'Erode, Tamil Nadu',
    lat: 11.3410,
    lon: 77.7172,
    tz: 5.5,
  },
  {
    id: 'sarabhai-1919',
    label: 'Vikram Sarabhai · Ahmedabad (1919)',
    name: 'Vikram Sarabhai',
    date: '1919-08-12',
    time: '05:32',
    placeName: 'Ahmedabad, Gujarat',
    lat: 23.0225,
    lon: 72.5714,
    tz: 5.5,
  },
];

// 12 Sidereal Rashis (30° each)
export const RASHIS = [
  {i: 0, code: 'ME', sanskrit: 'Mesha', english: 'Aries', element: 'Fire', modality: 'Movable', lord: 2, glyph: '♈'},
  {i: 1, code: 'VR', sanskrit: 'Vrushabha', english: 'Taurus', element: 'Earth', modality: 'Fixed', lord: 5, glyph: '♉'},
  {i: 2, code: 'MI', sanskrit: 'Mithuna', english: 'Gemini', element: 'Air', modality: 'Dual', lord: 3, glyph: '♊'},
  {i: 3, code: 'KA', sanskrit: 'Karkata', english: 'Cancer', element: 'Water', modality: 'Movable', lord: 1, glyph: '♋'},
  {i: 4, code: 'SI', sanskrit: 'Simha', english: 'Leo', element: 'Fire', modality: 'Fixed', lord: 0, glyph: '♌'},
  {i: 5, code: 'KN', sanskrit: 'Kanya', english: 'Virgo', element: 'Earth', modality: 'Dual', lord: 3, glyph: '♍'},
  {i: 6, code: 'TU', sanskrit: 'Tula', english: 'Libra', element: 'Air', modality: 'Movable', lord: 5, glyph: '♎'},
  {i: 7, code: 'VS', sanskrit: 'Vrischika', english: 'Scorpio', element: 'Water', modality: 'Fixed', lord: 2, glyph: '♏'},
  {i: 8, code: 'DH', sanskrit: 'Dhanu', english: 'Sagittarius', element: 'Fire', modality: 'Dual', lord: 4, glyph: '♐'},
  {i: 9, code: 'MK', sanskrit: 'Makara', english: 'Capricorn', element: 'Earth', modality: 'Movable', lord: 6, glyph: '♑'},
  {i: 10, code: 'KU', sanskrit: 'Kumbha', english: 'Aquarius', element: 'Air', modality: 'Fixed', lord: 6, glyph: '♒'},
  {i: 11, code: 'MN', sanskrit: 'Meena', english: 'Pisces', element: 'Water', modality: 'Dual', lord: 4, glyph: '♓'},
];

// 9 Navagrahas with high-contrast jewel hues clearly separated across the color wheel
export const GRAHAS = [
  {
    i: 0, code: 'SY', sanskrit: 'Surya', english: 'Sun', glyph: '☉',
    color: '#d97706', bg: '#fef3c7', dashaYears: 6,
    exaltRashi: 0, exaltDeg: 10, debilRashi: 6, ownRashis: [4],
    digBalaHouse: 10, naturalBala: 60, combustOrb: 0,
    friends: [1, 2, 4], enemies: [5, 6, 7, 8],
    signification: 'Soul, Vitality, Leadership, Authority & Father',
    dashaTheme: 'visibility, self-reliance, leadership recognition, and refining personal integrity',
  },
  {
    i: 1, code: 'CH', sanskrit: 'Chandra', english: 'Moon', glyph: '☽',
    color: '#0284c7', bg: '#e0f2fe', dashaYears: 10,
    exaltRashi: 1, exaltDeg: 3, debilRashi: 7, ownRashis: [3],
    digBalaHouse: 4, naturalBala: 51.4, combustOrb: 12,
    friends: [0, 3], enemies: [7, 8],
    signification: 'Mind, Emotional Peace, Home, Mother & Public Connection',
    dashaTheme: 'emotional nourishment, home/family milestones, creative flow, and public rapport',
  },
  {
    i: 2, code: 'MA', sanskrit: 'Mangala', english: 'Mars', glyph: '♂',
    color: '#dc2626', bg: '#fee2e2', dashaYears: 7,
    exaltRashi: 9, exaltDeg: 28, debilRashi: 3, ownRashis: [0, 7],
    digBalaHouse: 10, naturalBala: 17.1, combustOrb: 17,
    friends: [0, 1, 4], enemies: [3, 7],
    signification: 'Courage, Initiative, Real Estate, Engineering & Decisive Action',
    dashaTheme: 'bold launches, property/asset building, competitive breakthroughs, and physical drive',
  },
  {
    i: 3, code: 'BU', sanskrit: 'Budha', english: 'Mercury', glyph: '☿',
    color: '#15803d', bg: '#dcfce7', dashaYears: 17,
    exaltRashi: 5, exaltDeg: 15, debilRashi: 11, ownRashis: [2, 5],
    digBalaHouse: 1, naturalBala: 25.7, combustOrb: 14,
    friends: [0, 5], enemies: [1],
    signification: 'Intellect, Speech, Business, Writing, Technology & Strategy',
    dashaTheme: 'skill acquisition, commercial enterprise, communication mastery, and intellectual expansion',
  },
  {
    i: 4, code: 'GU', sanskrit: 'Guru', english: 'Jupiter', glyph: '♃',
    color: '#b45309', bg: '#ffedd5', dashaYears: 16,
    exaltRashi: 3, exaltDeg: 5, debilRashi: 9, ownRashis: [8, 11],
    digBalaHouse: 1, naturalBala: 34.3, combustOrb: 11,
    friends: [0, 1, 2], enemies: [3, 5],
    signification: 'Wisdom, Mentorship, Prosperity, Higher Learning & Children',
    dashaTheme: 'ethical growth, institutional respect, advisory leadership, abundance, and philosophical clarity',
  },
  {
    i: 5, code: 'SK', sanskrit: 'Shukra', english: 'Venus', glyph: '♀',
    color: '#be185d', bg: '#fce7f3', dashaYears: 20,
    exaltRashi: 11, exaltDeg: 27, debilRashi: 5, ownRashis: [1, 6],
    digBalaHouse: 4, naturalBala: 42.9, combustOrb: 10,
    friends: [3, 6, 7], enemies: [0, 1],
    signification: 'Love, Marriage, Artistry, Luxury, Diplomacy & Harmony',
    dashaTheme: 'deep partnerships, aesthetic refinement, financial comfort, creative elegance, and domestic joy',
  },
  {
    i: 6, code: 'SA', sanskrit: 'Shani', english: 'Saturn', glyph: '♄',
    color: '#1d4ed8', bg: '#dbeafe', dashaYears: 19,
    exaltRashi: 6, exaltDeg: 20, debilRashi: 0, ownRashis: [9, 10],
    digBalaHouse: 7, naturalBala: 8.6, combustOrb: 15,
    friends: [3, 5, 7], enemies: [0, 1, 2],
    signification: 'Time (Kala), Discipline, Longevity, Karma, Duty & Endurance',
    dashaTheme: 'long-term institution building, disciplined effort, karmic accountability, and lasting authority',
  },
  {
    i: 7, code: 'RA', sanskrit: 'Rahu', english: 'North Node', glyph: '☊',
    color: '#7c3aed', bg: '#ede9fe', dashaYears: 18,
    exaltRashi: 1, exaltDeg: 20, debilRashi: 7, ownRashis: [10],
    digBalaHouse: 10, naturalBala: 30.0, combustOrb: 0,
    friends: [3, 5, 6], enemies: [0, 1, 2],
    signification: 'Uncharted Ambition, Foreign Lands, Disruption & Innovation',
    dashaTheme: 'unconventional leaps, cross-cultural or foreign shifts, intense worldly ambition, and reinvention',
  },
  {
    i: 8, code: 'KE', sanskrit: 'Ketu', english: 'South Node', glyph: '☋',
    color: '#0f766e', bg: '#ccfbf1', dashaYears: 7,
    exaltRashi: 7, exaltDeg: 20, debilRashi: 1, ownRashis: [7],
    digBalaHouse: 4, naturalBala: 22.0, combustOrb: 0,
    friends: [2, 4], enemies: [0, 1],
    signification: 'Liberation (Moksha), Intuition, Research & Past Mastery',
    dashaTheme: 'shedding outgrown attachments, deep research, spiritual discernment, and intuitive precision',
  },
];

export const VIMSHOTTARI_ORDER = [8, 5, 0, 1, 2, 7, 4, 6, 3];
export const VIMSHOTTARI_TOTAL = 120;

const NAK_NAMES = [
  ['Ashwini', 'Ashwini Kumaras', 'Horse Head'],
  ['Bharani', 'Yama', 'Yoni / Vessel'],
  ['Krittika', 'Agni', 'Sacred Flame'],
  ['Rohini', 'Prajapati', 'Chariot'],
  ['Mrigashira', 'Soma', 'Deer Head'],
  ['Ardra', 'Rudra', 'Teardrop / Diamond'],
  ['Punarvasu', 'Aditi', 'Quiver of Arrows'],
  ['Pushya', 'Brihaspati', 'Lotus / Nourisher'],
  ['Ashlesha', 'Nagas', 'Coiled Serpent'],
  ['Magha', 'Pitris', 'Royal Throne'],
  ['Purva Phalguni', 'Bhaga', 'Front Hammock'],
  ['Uttara Phalguni', 'Aryaman', 'Four Pillars'],
  ['Hasta', 'Savitar', 'Open Hand'],
  ['Chitra', 'Tvastar', 'Bright Jewel'],
  ['Swati', 'Vayu', 'Young Shoot / Coral'],
  ['Vishakha', 'Indra-Agni', 'Triumphal Arch'],
  ['Anuradha', 'Mitra', 'Lotus Staff'],
  ['Jyeshtha', 'Indra', 'Protective Talisman'],
  ['Mula', 'Nirriti', 'Tied Roots'],
  ['Purva Ashadha', 'Apah', 'Winnowing Fan'],
  ['Uttara Ashadha', 'Vishvadevas', 'Elephant Tusk'],
  ['Shravana', 'Vishnu', 'Three Footprints'],
  ['Dhanishta', 'Ashta Vasus', 'Mrdanga Drum'],
  ['Shatabhisha', 'Varuna', 'Hundred Physicians'],
  ['Purva Bhadrapada', 'Aja Ekapada', 'Two-Faced Sword'],
  ['Uttara Bhadrapada', 'Ahirbudhnya', 'Deep Twins'],
  ['Revati', 'Pushan', 'Sacred Drum / Fish'],
];

export const NAKSHATRAS = NAK_NAMES.map(([name, deity, symbol], i) => {
  const lord = VIMSHOTTARI_ORDER[i % 9];
  return {i, name, deity, symbol, lord, years: GRAHAS[lord].dashaYears, startDeg: i * (360 / 27), endDeg: (i + 1) * (360 / 27)};
});

export const BHAVA_DOMAINS = [
  {h: 1, sanskrit: 'Tanu', short: 'Self & Vitality', full: 'Physical vitality, personality, self-direction, and major life pivots'},
  {h: 2, sanskrit: 'Dhana', short: 'Wealth & Family', full: 'Accumulated savings, voice/speech, family lineage, and core values'},
  {h: 3, sanskrit: 'Sahaja', short: 'Courage & Craft', full: 'Self-effort, siblings, writing/media, short journeys, and entrepreneurial grit'},
  {h: 4, sanskrit: 'Sukha', short: 'Home & Property', full: 'Residence, real estate, vehicles, mother, emotional sanctuary, and education'},
  {h: 5, sanskrit: 'Putra', short: 'Creativity & Children', full: 'Creative intelligence, children, romance, speculation, and past-merit insight'},
  {h: 6, sanskrit: 'Ripu', short: 'Service & Health', full: 'Daily discipline, clinical health, competitive victories, work ethic, and debt resolution'},
  {h: 7, sanskrit: 'Yuvati', short: 'Marriage & Alliances', full: 'Spouse, long-term partnership, business contracts, and public mirror'},
  {h: 8, sanskrit: 'Randhra', short: 'Transformation', full: 'Deep psychological renewal, research, inheritance, longevity, and sudden turning points'},
  {h: 9, sanskrit: 'Dharma', short: 'Higher Purpose & Grace', full: 'Fortune, mentors, higher philosophy, long-distance travel, and ethical path'},
  {h: 10, sanskrit: 'Karma', short: 'Career & Authority', full: 'Vocation, public reputation, executive leadership, and tangible worldly achievements'},
  {h: 11, sanskrit: 'Labha', short: 'Gains & Networks', full: 'Financial inflow, fulfilment of major aspirations, elder allies, and community reach'},
  {h: 12, sanskrit: 'Vyaya', short: 'Sanctuary & Foreign', full: 'Foreign residence, spiritual retreat, deep rest, charitable release, and behind-the-scenes work'},
];

export const BHAVA_MEANINGS = BHAVA_DOMAINS.map((b) => `${b.sanskrit} · ${b.short}`);

const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula',
  'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
];

const VARA_NAMES = ['Ravivara (Sun)', 'Somavara (Mon)', 'Mangalavara (Tue)', 'Budhavara (Wed)', 'Guruvara (Thu)', 'Shukravara (Fri)', 'Shanivara (Sat)'];

export const TARABALA_INFO = [
  {num: 1, name: 'Janma', quality: 'mixed', badge: 'Intense', desc: 'Birth-star alignment: great for self-reflection and personal milestones, pace physical exertion.'},
  {num: 2, name: 'Sampat', quality: 'good', badge: 'Prosperous', desc: 'Wealth star: strongly supports financial decisions, negotiations, and expanding resources.'},
  {num: 3, name: 'Vipat', quality: 'caution', badge: 'Caution', desc: 'Friction star: double-check details, avoid hasty commitments, and keep schedules flexible.'},
  {num: 4, name: 'Kshema', quality: 'good', badge: 'Supportive', desc: 'Well-being star: promotes smooth progress, health recovery, home matters, and calm focus.'},
  {num: 5, name: 'Pratyari', quality: 'caution', badge: 'Resistance', desc: 'Obstacle star: external delays or differing opinions may arise; lean on patience and diplomacy.'},
  {num: 6, name: 'Sadhaka', quality: 'good', badge: 'Peak Action', desc: 'Achievement star: excellent for execution, creative launches, learning, and tangible breakthroughs.'},
  {num: 7, name: 'Vadha', quality: 'caution', badge: 'Rest & Review', desc: 'Stress star: best reserved for routine maintenance, quiet review, and avoiding unnecessary risk.'},
  {num: 8, name: 'Mitra', quality: 'good', badge: 'Friendly', desc: 'Ally star: favorable for collaboration, networking, mentorship, and harmonious conversations.'},
  {num: 9, name: 'Parama Mitra', quality: 'good', badge: 'Prime Day', desc: 'Best-friend star: one of the strongest monthly windows for meaningful beginnings and alliances.'},
];

// ---------------------------------------------------------------------------
// 1. JULIAN DAY & CALENDAR CONVERSIONS
// ---------------------------------------------------------------------------
export function toJulianDay(year, month, day, hourUTC = 0) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + hourUTC / 24 + B - 1524.5;
}

export function parseBirthToJD(dateStr, timeStr, tzHours) {
  const [y, m, d] = (dateStr || '1990-05-15').split('-').map(Number);
  const [hh, mm] = (timeStr || '06:15').split(':').map(Number);
  const localHours = (hh || 0) + (mm || 0) / 60;
  return toJulianDay(y || 1990, m || 5, d || 15, localHours - tzHours);
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fromJulianDay(jd, tzHours = 5.5) {
  const localJD = jd + tzHours / 24 + 0.5;
  const Z = Math.floor(localJD);
  const F = localJD - Z;
  let A = Z;
  if (Z >= 2299161) {
    const alpha = Math.floor((Z - 1867216.25) / 36524.25);
    A = Z + 1 + alpha - Math.floor(alpha / 4);
  }
  const B = A + 1524;
  const C = Math.floor((B - 122.1) / 365.25);
  const D = Math.floor(365.25 * C);
  const E = Math.floor((B - D) / 30.6001);
  const day = B - D - Math.floor(30.6001 * E);
  const month = E < 14 ? E - 1 : E - 13;
  const year = month > 2 ? C - 4716 : C - 4715;
  const totalMinutes = Math.round(F * 1440);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return {
    year,
    month,
    day,
    hours,
    mins,
    dateStr: `${year}-${pad(month)}-${pad(day)}`,
    timeStr: `${pad(hours)}:${pad(mins)}`,
    monthYear: `${MONTHS_SHORT[month - 1]} ${year}`,
    displayDate: `${day} ${MONTHS_SHORT[month - 1]} ${year}`,
  };
}

export function formatDeg(degInSign) {
  const d = Math.floor(degInSign);
  const m = Math.floor((degInSign - d) * 60);
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}′`;
}

// ---------------------------------------------------------------------------
// 2. CONFIGURABLE AYANAMSHA & KEPLERIAN EPHEMERIS
// ---------------------------------------------------------------------------
export function computeAyanamsha(jd, ayanId = 'lahiri') {
  const T = (jd - 2451545.0) / 36525.0;
  const spec = AYANAMSHAS.find((a) => a.id === ayanId) || AYANAMSHAS[0];
  return spec.offsetAtJ2000 + 1.3969713 * T + 0.0003086 * T * T;
}

const ORBITS = {
  earth: [1.00000261, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0.0, 0.0],
  mercury: [0.38709927, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  venus: [0.72333566, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  mars: [1.52371034, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  jupiter: [5.20288700, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  saturn: [9.53667594, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
};

function helioXYZ(elements, T) {
  const [a, e0, eDot, I0, IDot, L0, LDot, wBar0, wBarDot, Om0, OmDot] = elements;
  const e = e0 + eDot * T;
  const I = (I0 + IDot * T) * D2R;
  const L = mod(L0 + LDot * T, 360);
  const wBar = wBar0 + wBarDot * T;
  const Om = (Om0 + OmDot * T) * D2R;
  const w = (wBar - (Om0 + OmDot * T)) * D2R;
  const M = mod(L - wBar, 360) * D2R;

  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let k = 0; k < 4; k++) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const xv = a * (Math.cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);

  const cosW = Math.cos(w), sinW = Math.sin(w);
  const cosOm = Math.cos(Om), sinOm = Math.sin(Om);
  const cosI = Math.cos(I), sinI = Math.sin(I);

  return [
    (cosW * cosOm - sinW * sinOm * cosI) * xv + (-sinW * cosOm - cosW * sinOm * cosI) * yv,
    (cosW * sinOm + sinW * cosOm * cosI) * xv + (-sinW * sinOm + cosW * cosOm * cosI) * yv,
    sinW * sinI * xv + cosW * sinI * yv,
  ];
}

function moonTropical(T) {
  const Lp = mod(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T, 360);
  const D = mod(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T, 360) * D2R;
  const M = mod(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T, 360) * D2R;
  const Mp = mod(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T, 360) * D2R;
  const F = mod(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T, 360) * D2R;

  const dL =
    6.288774 * Math.sin(Mp) + 1.274027 * Math.sin(2 * D - Mp) + 0.658314 * Math.sin(2 * D) +
    0.213618 * Math.sin(2 * Mp) - 0.185116 * Math.sin(M) - 0.114332 * Math.sin(2 * F) +
    0.058793 * Math.sin(2 * D - 2 * Mp) + 0.057066 * Math.sin(2 * D - M - Mp) +
    0.053322 * Math.sin(2 * D + Mp) + 0.045758 * Math.sin(2 * D - M) -
    0.040923 * Math.sin(M - Mp) - 0.034720 * Math.sin(D) - 0.030383 * Math.sin(M + Mp);

  const lat = 5.128122 * Math.sin(F) + 0.280602 * Math.sin(Mp + F) + 0.277693 * Math.sin(Mp - F) + 0.173237 * Math.sin(2 * D - F);
  return {lon: mod(Lp + dL, 360), lat};
}

export function rawSiderealLongitudes(jd, ayanId = 'lahiri') {
  const T = (jd - 2451545.0) / 36525.0;
  const ayan = computeAyanamsha(jd, ayanId);
  const [ex, ey, ez] = helioXYZ(ORBITS.earth, T);
  const sunSid = mod(mod(Math.atan2(-ey, -ex) * R2D, 360) - ayan, 360);
  const moon = moonTropical(T);
  const moonSid = mod(moon.lon - ayan, 360);

  const geoLonLat = (orb) => {
    const [px, py, pz] = helioXYZ(orb, T);
    const dx = px - ex, dy = py - ey, dz = pz - ez;
    const r = Math.hypot(dx, dy, dz);
    const trop = mod(Math.atan2(dy, dx) * R2D, 360);
    return {lon: mod(trop - ayan, 360), lat: Math.asin(clamp(dz / r, -1, 1)) * R2D, dist: r};
  };

  const rahuTrop = mod(125.04452 - 1934.136261 * T + 0.0020708 * T * T, 360);
  const rahuSid = mod(rahuTrop - ayan, 360);
  return [
    {lon: sunSid, lat: 0, dist: 1.0},
    {lon: moonSid, lat: moon.lat, dist: 0.00257},
    geoLonLat(ORBITS.mars),
    geoLonLat(ORBITS.mercury),
    geoLonLat(ORBITS.jupiter),
    geoLonLat(ORBITS.venus),
    geoLonLat(ORBITS.saturn),
    {lon: rahuSid, lat: 0, dist: 0.00257},
    {lon: mod(rahuSid + 180, 360), lat: 0, dist: 0.00257},
  ];
}

// Divisional Varga Rashi helpers
export function navamshaRashiOf(lon) {
  return Math.floor(mod(lon, 360) / (30 / 9)) % 12;
}
export function dashamshaRashiOf(lon) {
  const rashi = Math.floor(mod(lon, 360) / 30);
  const part = Math.floor((mod(lon, 30)) / 3); // 0..9
  const isOdd = rashi % 2 === 0; // Mesha (0) is 1st (odd)
  return mod((isOdd ? rashi : rashi + 8) + part, 12);
}
export function saptamshaRashiOf(lon) {
  const rashi = Math.floor(mod(lon, 360) / 30);
  const part = Math.floor((mod(lon, 30)) / (30 / 7)); // 0..6
  const isOdd = rashi % 2 === 0;
  return mod((isOdd ? rashi : rashi + 6) + part, 12);
}

// Parashari functional lordship classifier for a specific Lagna
export function classifyFunctionalRole(lagnaRashi, grahaIdx) {
  const ownedHouses = [];
  for (let h = 1; h <= 12; h++) {
    const r = mod(lagnaRashi + h - 1, 12);
    if (RASHIS[r].lord === grahaIdx) ownedHouses.push(h);
  }
  if (grahaIdx >= 7) {
    return {ownedHouses: [], role: 'Shadow Karmic Node', tag: 'NODAL', weight: 1.0};
  }
  const hasKendra = ownedHouses.some((h) => [4, 7, 10].includes(h));
  const hasTrikona = ownedHouses.some((h) => [5, 9].includes(h));
  const hasLagna = ownedHouses.includes(1);
  const hasDusthana = ownedHouses.some((h) => [6, 8, 12].includes(h));

  if (hasKendra && hasTrikona) return {ownedHouses, role: 'Raja Yogakaraka', tag: 'YOGAKARAKA', weight: 1.3};
  if (hasLagna) return {ownedHouses, role: 'Lagna Lord (Chart Ruler)', tag: 'LAGNESH', weight: 1.25};
  if (hasTrikona) return {ownedHouses, role: 'Functional Benefic (Trikona)', tag: 'BENEFIC', weight: 1.15};
  if (hasKendra && !hasDusthana) return {ownedHouses, role: 'Kendra Pillar Lord', tag: 'KENDRA', weight: 1.05};
  if (hasDusthana && !hasTrikona && !hasLagna) return {ownedHouses, role: 'Functional Challenger (Dusthana)', tag: 'GROWTH', weight: 0.9};
  return {ownedHouses, role: 'Balanced Functional Lord', tag: 'NEUTRAL', weight: 1.0};
}

export function computeLagna(jd, latDeg, lonDeg, ayanId = 'lahiri') {
  const T = (jd - 2451545.0) / 36525.0;
  const gmst = mod(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T, 360);
  const lst = mod(gmst + lonDeg, 360);
  const lstRad = lst * D2R;
  const eps = (23.4392911 - 0.0130042 * T) * D2R;
  const phi = latDeg * D2R;
  const y = Math.cos(lstRad);
  const x = -(Math.sin(lstRad) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  const ascTrop = mod(Math.atan2(y, x) * R2D, 360);
  const mcTrop = mod(Math.atan2(Math.sin(lstRad), Math.cos(lstRad) * Math.cos(eps)) * R2D, 360);
  const ayan = computeAyanamsha(jd, ayanId);
  const lagnaLon = mod(ascTrop - ayan, 360);
  const lagnaRashi = Math.floor(lagnaLon / 30);

  return {
    lon: lagnaLon,
    degInRashi: lagnaLon % 30,
    degFormatted: formatDeg(lagnaLon % 30),
    rashi: lagnaRashi,
    rashiName: RASHIS[lagnaRashi].sanskrit,
    navamsha: navamshaRashiOf(lagnaLon),
    dashamsha: dashamshaRashiOf(lagnaLon),
    saptamsha: saptamshaRashiOf(lagnaLon),
    nakshatra: Math.floor(lagnaLon / (360 / 27)),
    pada: Math.floor((lagnaLon % (360 / 27)) / (360 / 108)) + 1,
    mcLon: mod(mcTrop - ayan, 360),
    lst,
    ayanamsha: ayan,
    ayanId,
  };
}

export function computeChartState(jd, latDeg, lonDeg, settings = DEFAULT_SETTINGS, referenceLagna = null) {
  const ayanId = settings.ayanamsha || 'lahiri';
  const houseSys = settings.houseSystem || 'whole_sign';
  const nowRaw = rawSiderealLongitudes(jd, ayanId);
  const prevRaw = rawSiderealLongitudes(jd - 0.25, ayanId);
  const nextRaw = rawSiderealLongitudes(jd + 0.25, ayanId);
  const lagna = referenceLagna || computeLagna(jd, latDeg, lonDeg, ayanId);
  const sunLonNow = nowRaw[0].lon;

  const grahas = GRAHAS.map((g, i) => {
    const {lon, lat, dist} = nowRaw[i];
    const dLon = ((((nextRaw[i].lon - prevRaw[i].lon + 540) % 360) - 180)) / 0.5;
    const retro = i >= 7 ? true : dLon < 0;
    const rashi = Math.floor(lon / 30);
    const degInRashi = lon % 30;
    const house = houseSys === 'equal'
      ? Math.floor(mod(lon - lagna.lon, 360) / 30) + 1
      : mod(rashi - lagna.rashi, 12) + 1;
    const navamsha = navamshaRashiOf(lon);
    const dashamsha = dashamshaRashiOf(lon);
    const saptamsha = saptamshaRashiOf(lon);
    const vargottama = rashi === navamsha;
    const angToSun = Math.abs((((lon - sunLonNow + 540) % 360) - 180));
    const combust = g.combustOrb > 0 && angToSun < g.combustOrb;

    const nakIndex = Math.floor(lon / (360 / 27));
    const pada = Math.floor((lon % (360 / 27)) / (360 / 108)) + 1;

    let dignity = 'Neutral (Sama)';
    let sthanaScore = 52;
    if (rashi === g.exaltRashi) { dignity = 'Exalted (Uchcha)'; sthanaScore = 96; }
    else if (rashi === g.debilRashi) { dignity = 'Debilitated (Neecha)'; sthanaScore = 24; }
    else if (g.ownRashis.includes(rashi)) { dignity = 'Own Sign (Swakshetra)'; sthanaScore = 86; }
    else {
      const signLord = RASHIS[rashi].lord;
      if (g.friends.includes(signLord)) { dignity = 'Friendly (Mitra)'; sthanaScore = 70; }
      else if (g.enemies.includes(signLord)) { dignity = 'Enemy (Shatru)'; sthanaScore = 36; }
    }
    if (vargottama) sthanaScore = Math.min(100, sthanaScore + 12);

    const exaltLon = g.exaltRashi * 30 + g.exaltDeg;
    const debilLon = mod(exaltLon + 180, 360);
    const distFromDebil = Math.abs((((lon - debilLon + 540) % 360) - 180));
    const uchchaBala = (distFromDebil / 180) * 60;
    const houseDist = Math.abs((((house - g.digBalaHouse + 6) % 12) - 6));
    const digBala = ((6 - houseDist) / 6) * 60;
    const chestaBala = retro && i >= 2 && i <= 6 ? 54 : 32 + 16 * Math.sin((lon - sunLonNow) * D2R);
    const shadbalaRupas = Number((3.4 + (uchchaBala + digBala + chestaBala + sthanaScore * 0.8 + g.naturalBala * 0.5) / 42).toFixed(2));
    const shadbalaPct = Math.round(clamp((shadbalaRupas / 9.5) * 100, 24, 99));

    const aspectOffsets = i === 2 ? [4, 7, 8] : i === 4 || i === 7 || i === 8 ? [5, 7, 9] : i === 6 ? [3, 7, 10] : [7];
    const aspectedRashis = aspectOffsets.map((off) => mod(rashi + off - 1, 12));
    const aspectedHouses = aspectOffsets.map((off) => mod(house + off - 2, 12) + 1);
    const functional = classifyFunctionalRole(lagna.rashi, i);

    return {
      ...g,
      lon, lat, dist, speed: dLon, retro, combust, vargottama,
      rashi, rashiName: RASHIS[rashi].sanskrit, rashiEnglish: RASHIS[rashi].english,
      degInRashi, degFormatted: formatDeg(degInRashi),
      house,
      navamsha, navamshaName: RASHIS[navamsha].sanskrit, navamshaHouse: mod(navamsha - lagna.navamsha, 12) + 1,
      dashamsha, dashamshaName: RASHIS[dashamsha].sanskrit,
      saptamsha, saptamshaName: RASHIS[saptamsha].sanskrit,
      nakshatra: nakIndex, nakshatraName: NAKSHATRAS[nakIndex].name, nakshatraLord: NAKSHATRAS[nakIndex].lord, pada,
      dignity, shadbalaRupas, shadbalaPct,
      aspectedRashis, aspectedHouses, functional,
    };
  });

  // Panchanga
  const moonLon = grahas[1].lon;
  const elongation = mod(moonLon - sunLonNow, 360);
  const tithiNum = Math.floor(elongation / 12) + 1;
  const paksha = tithiNum <= 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = ((tithiNum - 1) % 15) + 1;
  const TITHI_NAMES = [
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami',
    'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
    tithiNum === 15 ? 'Purnima' : 'Amavasya',
  ];
  const yogaIdx = Math.floor(mod(moonLon + sunLonNow, 360) / (360 / 27));
  const karanaIdx = Math.floor(elongation / 6) + 1;
  const varaIdx = mod(Math.floor(jd + 1.5), 7);

  // Sarvashtakavarga (classical Parashari 12-Rashi Bindu Matrix, sum ~337)
  const bindusByRashi = new Array(12).fill(0);
  const ASHTA_OFFSETS = [
    [1, 2, 4, 7, 8, 9, 10, 11],
    [3, 6, 7, 8, 10, 11],
    [1, 2, 4, 7, 8, 10, 11],
    [1, 3, 5, 6, 9, 10, 11, 12],
    [1, 2, 3, 4, 7, 8, 10, 11],
    [1, 2, 3, 4, 5, 8, 9, 11, 12],
    [3, 5, 6, 10, 11, 12],
  ];
  for (let p = 0; p < 7; p++) {
    const base = grahas[p].rashi;
    for (const off of ASHTA_OFFSETS[p]) bindusByRashi[mod(base + off - 1, 12)] += 4;
  }
  for (const off of [1, 3, 4, 6, 10, 11]) bindusByRashi[mod(lagna.rashi + off - 1, 12)] += 3;
  // Scale cleanly to authentic Parashari 18..42 range averaging ~28.1 (sum 337)
  const rawSum = bindusByRashi.reduce((a, b) => a + b, 0) || 1;
  for (let r = 0; r < 12; r++) {
    bindusByRashi[r] = Math.round((bindusByRashi[r] / rawSum) * 337);
  }

  const houses = Array.from({length: 12}, (_, hIdx) => {
    const rashi = mod(lagna.rashi + hIdx, 12);
    return {
      house: hIdx + 1,
      rashi,
      rashiCode: RASHIS[rashi].code,
      rashiName: RASHIS[rashi].sanskrit,
      lord: RASHIS[rashi].lord,
      bindus: bindusByRashi[rashi],
      occupants: grahas.filter((g) => g.house === hIdx + 1).map((g) => g.i),
      domain: BHAVA_DOMAINS[hIdx],
    };
  });

  const yogas = detectYogas(grahas, lagna);

  return {
    jd, lagna, grahas, houses, bindusByRashi, yogas,
    panchanga: {
      tithiNum,
      paksha,
      tithiShort: `${paksha[0]}-${tithiInPaksha}`,
      tithiName: TITHI_NAMES[tithiInPaksha - 1],
      tithi: `${paksha} ${TITHI_NAMES[tithiInPaksha - 1]} (${tithiNum}/30)`,
      vara: VARA_NAMES[varaIdx],
      varaIdx,
      nakshatraIdx: grahas[1].nakshatra,
      nakshatra: `${NAKSHATRAS[grahas[1].nakshatra].name} · Pada ${grahas[1].pada}`,
      yoga: YOGA_NAMES[yogaIdx],
      karana: `Karana ${karanaIdx}/60`,
    },
  };
}

function detectYogas(grahas, lagna) {
  const list = [];
  const [sun, moon, mars, merc, jup, ven, sat] = grahas;
  const jupFromMoon = mod(jup.rashi - moon.rashi, 12) + 1;
  if ([1, 4, 7, 10].includes(jupFromMoon)) {
    list.push({
      name: 'Gajakesari Yoga',
      tag: 'PROSPERITY & RENOWN',
      desc: `Guru in the ${jupFromMoon}th Kendra from Chandra grants enduring judgment, ethical authority, and protective goodwill throughout life.`,
    });
  }
  if (sun.rashi === merc.rashi) {
    list.push({
      name: 'Budhaditya Yoga',
      tag: 'INTELLECTUAL MASTERY',
      desc: `Surya and Budha united in ${sun.rashiName} (House ${sun.house}) sharpen analytical fluency, articulate communication, and strategic skill.`,
    });
  }
  const pmp = [
    [mars, 'Ruchaka Yoga', 'COURAGE & COMMAND', 'Mangala exalted/own-sign in a Kendra gives decisive leadership, physical energy, and execution stamina.'],
    [merc, 'Bhadra Yoga', 'SCHOLARSHIP & COMMERCE', 'Budha exalted/own-sign in a Kendra brings versatile intelligence, eloquence, and business judgment.'],
    [jup, 'Hamsa Yoga', 'WISDOM & COUNSEL', 'Guru exalted/own-sign in a Kendra bestows respected mentorship, ethical standing, and quiet abundance.'],
    [ven, 'Malavya Yoga', 'GRACE & HARMONY', 'Shukra exalted/own-sign in a Kendra elevates artistry, relationship harmony, and refined comfort.'],
    [sat, 'Sasa Yoga', 'STRUCTURAL AUTHORITY', 'Shani exalted/own-sign in a Kendra builds durable organizations, public trust, and long-horizon success.'],
  ];
  for (const [g, name, tag, desc] of pmp) {
    if ([1, 4, 7, 10].includes(g.house) && (g.rashi === g.exaltRashi || g.ownRashis.includes(g.rashi))) {
      list.push({name, tag, desc});
    }
  }
  const lord9 = RASHIS[mod(lagna.rashi + 8, 12)].lord;
  const lord10 = RASHIS[mod(lagna.rashi + 9, 12)].lord;
  const d910 = mod(grahas[lord9].rashi - grahas[lord10].rashi, 12);
  if ([0, 3, 6, 9].includes(d910)) {
    list.push({
      name: 'Dharma–Karmadhipati Raja Yoga',
      tag: 'VOCATION & FORTUNE',
      desc: `9th Lord (${GRAHAS[lord9].sanskrit}) and 10th Lord (${GRAHAS[lord10].sanskrit}) align in mutual angle, uniting higher purpose with career elevation.`,
    });
  }
  const varg = grahas.filter((g) => g.vargottama && g.i < 7);
  if (varg.length > 0) {
    list.push({
      name: `Vargottama ${varg.map((v) => v.sanskrit).join(' & ')}`,
      tag: 'D-1 + D-9 AMPLIFIER',
      desc: `${varg.map((v) => `${v.sanskrit} in ${v.rashiName}`).join(', ')} occupies the exact same sign in both Birth (D-1) and Navamsha (D-9), granting extraordinary staying power.`,
    });
  }
  const cmDist = mod(mars.rashi - moon.rashi, 12);
  if (cmDist === 0 || cmDist === 6) {
    list.push({
      name: 'Chandra–Mangala Yoga',
      tag: 'ENTERPRISE & DRIVE',
      desc: 'Chandra and Mangala in direct 1/7 alignment energize financial enterprise, emotional courage, and bold initiative.',
    });
  }
  if (list.length === 0) {
    const strongest = [...grahas].sort((a, b) => b.shadbalaRupas - a.shadbalaRupas)[0];
    list.push({
      name: `${strongest.sanskrit} Bala Pradhana`,
      tag: 'DOMINANT GRAHA',
      desc: `${strongest.sanskrit} leads the chart with ${strongest.shadbalaRupas} Rupas in House ${strongest.house} (${strongest.rashiName}).`,
    });
  }
  return list;
}

// ---------------------------------------------------------------------------
// 3. VIMSHOTTARI DASHA ENGINE (120-YEAR CYCLE: MAHA / ANTAR / PRATYANTAR)
// ---------------------------------------------------------------------------
export function computeVimshottariDashas(birthJD, moonSidLon, tzHours = 5.5) {
  const nakSpan = 360 / 27;
  const nakIdx = Math.floor(moonSidLon / nakSpan);
  const fracElapsed = (moonSidLon - nakIdx * nakSpan) / nakSpan;
  const fracRemaining = 1 - fracElapsed;
  const startSeqIdx = nakIdx % 9;

  const dashas = [];
  let cursorAge = -fracElapsed * GRAHAS[VIMSHOTTARI_ORDER[startSeqIdx]].dashaYears;

  for (let k = 0; k < 10; k++) {
    const lord = VIMSHOTTARI_ORDER[(startSeqIdx + k) % 9];
    const duration = GRAHAS[lord].dashaYears;
    const rawStartAge = cursorAge;
    const startAge = Math.max(0, cursorAge);
    const endAge = cursorAge + duration;

    const antardashas = [];
    let bhuktiCursor = rawStartAge;
    const lordSeqPos = VIMSHOTTARI_ORDER.indexOf(lord);
    for (let b = 0; b < 9; b++) {
      const subLord = VIMSHOTTARI_ORDER[(lordSeqPos + b) % 9];
      const subDur = (duration * GRAHAS[subLord].dashaYears) / VIMSHOTTARI_TOTAL;
      const bStart = bhuktiCursor;
      const bEnd = bhuktiCursor + subDur;
      if (bEnd > 0) {
        const clampedStart = Math.max(0, bStart);
        antardashas.push({
          mahaLord: lord,
          subLord,
          subName: GRAHAS[subLord].sanskrit,
          subEnglish: GRAHAS[subLord].english,
          subCode: GRAHAS[subLord].code,
          startAge: clampedStart,
          rawStartAge: bStart,
          endAge: bEnd,
          duration: bEnd - clampedStart,
          fullDuration: subDur,
          startDate: fromJulianDay(birthJD + clampedStart * SIDEREAL_YEAR, tzHours).dateStr,
          endDate: fromJulianDay(birthJD + bEnd * SIDEREAL_YEAR, tzHours).dateStr,
          startMonthYear: fromJulianDay(birthJD + clampedStart * SIDEREAL_YEAR, tzHours).monthYear,
          endMonthYear: fromJulianDay(birthJD + bEnd * SIDEREAL_YEAR, tzHours).monthYear,
        });
      }
      bhuktiCursor = bEnd;
    }

    dashas.push({
      index: k,
      lord,
      name: GRAHAS[lord].sanskrit,
      english: GRAHAS[lord].english,
      code: GRAHAS[lord].code,
      color: GRAHAS[lord].color,
      duration,
      rawStartAge,
      startAge,
      endAge,
      startDate: fromJulianDay(birthJD + startAge * SIDEREAL_YEAR, tzHours).dateStr,
      endDate: fromJulianDay(birthJD + endAge * SIDEREAL_YEAR, tzHours).dateStr,
      startMonthYear: fromJulianDay(birthJD + startAge * SIDEREAL_YEAR, tzHours).monthYear,
      endMonthYear: fromJulianDay(birthJD + endAge * SIDEREAL_YEAR, tzHours).monthYear,
      antardashas,
    });
    cursorAge = endAge;
  }

  return {
    birthNakshatra: NAKSHATRAS[nakIdx],
    balanceYearsAtBirth: Number((fracRemaining * GRAHAS[VIMSHOTTARI_ORDER[startSeqIdx]].dashaYears).toFixed(2)),
    dashas,
  };
}

export function activeDashaAtAge(dashas, age) {
  const clampedAge = clamp(age, 0, 100);
  const maha = dashas.find((d) => clampedAge >= d.startAge && clampedAge < d.endAge) || dashas[dashas.length - 1];
  const mahaFrac = clamp((clampedAge - maha.startAge) / Math.max(0.01, maha.endAge - maha.startAge), 0, 1);
  const antar = maha.antardashas.find((a) => clampedAge >= a.startAge && clampedAge < a.endAge) || maha.antardashas[maha.antardashas.length - 1];
  const antarFrac = clamp((clampedAge - antar.startAge) / Math.max(0.001, antar.endAge - antar.startAge), 0, 1);

  const antarSeqPos = VIMSHOTTARI_ORDER.indexOf(antar.subLord);
  let pCursor = 0;
  let pratyantarLord = antar.subLord;
  let pratyantarFrac = 0;
  for (let p = 0; p < 9; p++) {
    const pLord = VIMSHOTTARI_ORDER[(antarSeqPos + p) % 9];
    const pWeight = GRAHAS[pLord].dashaYears / VIMSHOTTARI_TOTAL;
    if (antarFrac >= pCursor && antarFrac <= pCursor + pWeight + 1e-6) {
      pratyantarLord = pLord;
      pratyantarFrac = clamp((antarFrac - pCursor) / pWeight, 0, 1);
      break;
    }
    pCursor += pWeight;
  }

  return {
    maha, mahaFrac, antar, antarFrac,
    pratyantarLord, pratyantarName: GRAHAS[pratyantarLord].sanskrit, pratyantarCode: GRAHAS[pratyantarLord].code, pratyantarFrac,
    shortCode: `${maha.code} · ${antar.subCode} · ${GRAHAS[pratyantarLord].code}`,
  };
}

// Helper: does a transiting planet at rashi R occupy or cast Parashari Drishti onto targetRashi?
function planetActivatesRashi(grahaIdx, currRashi, targetRashi) {
  if (currRashi === targetRashi) return 'occupies';
  const offsets = grahaIdx === 2 ? [4, 7, 8] : grahaIdx === 4 || grahaIdx === 7 || grahaIdx === 8 ? [5, 7, 9] : grahaIdx === 6 ? [3, 7, 10] : [7];
  for (const off of offsets) {
    if (mod(currRashi + off - 1, 12) === targetRashi) return `${off}th Drishti`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 4. 5-DIMENSION PURUSHARTHA LIFE-UNFOLDING ENGINE
// ---------------------------------------------------------------------------
export function evaluateLifeIndexAtAge(natal, dashas, age, settings = DEFAULT_SETTINGS) {
  const ayanId = settings.ayanamsha || 'lahiri';
  const jd = natal.jd + age * SIDEREAL_YEAR;
  const rawT = rawSiderealLongitudes(jd, ayanId);
  const active = activeDashaAtAge(dashas, age);
  const mLord = natal.grahas[active.maha.lord];
  const aLord = natal.grahas[active.antar.subLord];
  const pLord = natal.grahas[active.pratyantarLord];

  const jupRashi = Math.floor(rawT[4].lon / 30);
  const satRashi = Math.floor(rawT[6].lon / 30);
  const rahuRashi = Math.floor(rawT[7].lon / 30);
  const marsRashi = Math.floor(rawT[2].lon / 30);
  const moonRashi = natal.grahas[1].rashi;
  const lagnaRashi = natal.lagna.rashi;

  const jupFromMoon = mod(jupRashi - moonRashi, 12) + 1;
  const satFromMoon = mod(satRashi - moonRashi, 12) + 1;
  const jupFromLagna = mod(jupRashi - lagnaRashi, 12) + 1;
  const satFromLagna = mod(satRashi - lagnaRashi, 12) + 1;
  const jupBindus = natal.bindusByRashi[jupRashi];
  const satBindus = natal.bindusByRashi[satRashi];
  const sadeSati = satFromMoon === 12 || satFromMoon === 1 || satFromMoon === 2;
  const sadeSatiPhase = satFromMoon === 12 ? 'Rising (12th)' : satFromMoon === 1 ? 'Peak (1st · On Moon)' : satFromMoon === 2 ? 'Setting (2nd)' : null;

  const funcBoost = (g, houses) => {
    let b = houses.includes(g.house) ? 10 : 0;
    if (g.functional.ownedHouses.some((oh) => houses.includes(oh))) b += 8;
    if (g.functional.tag === 'YOGAKARAKA') b += 6;
    if (g.vargottama) b += 4;
    return b;
  };

  // Double transit checks on key houses
  const h10Rashi = mod(lagnaRashi + 9, 12);
  const h7Rashi = mod(lagnaRashi + 6, 12);
  const h4Rashi = mod(lagnaRashi + 3, 12);
  const h5Rashi = mod(lagnaRashi + 4, 12);
  const h9Rashi = mod(lagnaRashi + 8, 12);

  const dtCareer = Boolean(planetActivatesRashi(4, jupRashi, h10Rashi) && planetActivatesRashi(6, satRashi, h10Rashi));
  const dtUnion = Boolean(planetActivatesRashi(4, jupRashi, h7Rashi) && planetActivatesRashi(6, satRashi, h7Rashi));
  const dtHome = Boolean(planetActivatesRashi(4, jupRashi, h4Rashi) && planetActivatesRashi(6, satRashi, h4Rashi));
  const dtDharma = Boolean(planetActivatesRashi(4, jupRashi, h9Rashi) && planetActivatesRashi(6, satRashi, h9Rashi));
  const dtCreative = Boolean(planetActivatesRashi(4, jupRashi, h5Rashi) && planetActivatesRashi(6, satRashi, h5Rashi));

  const artha = Math.round(clamp(
    32 + mLord.shadbalaPct * 0.22 + aLord.shadbalaPct * 0.16 + pLord.shadbalaPct * 0.06 +
    funcBoost(mLord, [2, 6, 10, 11]) + funcBoost(aLord, [2, 10, 11]) * 0.7 +
    ([2, 10, 11].includes(jupFromLagna) ? 10 : 0) + ([3, 6, 10, 11].includes(satFromMoon) ? 9 : 0) +
    (dtCareer ? 10 : 0) + (jupBindus - 28) * 1.1,
    18, 98,
  ));

  const dharma = Math.round(clamp(
    34 + mLord.shadbalaPct * 0.22 + aLord.shadbalaPct * 0.16 +
    funcBoost(mLord, [1, 5, 9]) + funcBoost(aLord, [1, 5, 9]) * 0.7 +
    ([2, 5, 7, 9, 11].includes(jupFromMoon) ? 9 : 0) + (dtDharma ? 10 : 0) - (sadeSati ? 6 : 0),
    18, 98,
  ));

  const kama = Math.round(clamp(
    33 + mLord.shadbalaPct * 0.20 + aLord.shadbalaPct * 0.18 +
    funcBoost(mLord, [2, 4, 5, 7, 11]) + funcBoost(aLord, [4, 5, 7, 11]) * 0.7 +
    (active.maha.lord === 5 || active.antar.subLord === 5 ? 9 : 0) +
    ([1, 5, 7, 9, 11].includes(jupFromMoon) ? 9 : 0) + (dtUnion ? 10 : 0) - (satFromLagna === 7 ? 6 : 0),
    18, 98,
  ));

  const moksha = Math.round(clamp(
    34 + mLord.shadbalaPct * 0.18 + aLord.shadbalaPct * 0.16 +
    funcBoost(mLord, [4, 8, 9, 12]) + funcBoost(aLord, [8, 9, 12]) * 0.7 +
    (active.maha.lord === 4 || active.maha.lord === 8 || active.antar.subLord === 8 ? 11 : 0) +
    (sadeSati ? 9 : 0) + ([4, 8, 9, 12].includes(jupFromLagna) ? 7 : 0),
    18, 98,
  ));

  const vitality = Math.round(clamp(
    38 + natal.grahas[0].shadbalaPct * 0.15 + mLord.shadbalaPct * 0.18 + aLord.shadbalaPct * 0.12 +
    ([1, 3, 5, 9, 11].includes(jupFromLagna) ? 10 : 0) +
    ([3, 6, 11].includes(mod(marsRashi - lagnaRashi, 12) + 1) ? 7 : 0) -
    (satFromMoon === 1 ? 10 : sadeSati ? 5 : 0) -
    ([6, 8, 12].includes(aLord.house) ? 6 : 0),
    20, 98,
  ));

  const w = settings.weights || DEFAULT_SETTINGS.weights;
  const wSum = (w.artha + w.dharma + w.kama + w.moksha + w.vitality) || 5;
  const composite = Math.round(
    (artha * w.artha + dharma * w.dharma + kama * w.kama + moksha * w.moksha + vitality * w.vitality) / wSum,
  );

  return {
    age, jd, dharma, artha, kama, moksha, vitality, composite,
    sadeSati, sadeSatiPhase, satFromMoon, jupFromMoon, jupFromLagna, satFromLagna,
    jupRashi, satRashi, rahuRashi, jupBindus, satBindus,
    doubleTransits: {career: dtCareer, union: dtUnion, home: dtHome, dharma: dtDharma, creative: dtCreative},
    active,
  };
}

// Generate curves across ANY custom age span (full life 0..100, Mahadasha, decade, or 1-year monthly view!)
export function sampleLifeCurves(natal, dashas, startAge, endAge, steps = 160, settings = DEFAULT_SETTINGS) {
  const pts = [];
  const span = Math.max(0.08, endAge - startAge);
  for (let i = 0; i <= steps; i++) {
    const a = clamp(startAge + (i / steps) * span, 0, 100);
    pts.push(evaluateLifeIndexAtAge(natal, dashas, a, settings));
  }
  return pts;
}

// ---------------------------------------------------------------------------
// 5. DETAILED, ASTRONOMICALLY VERIFIED LIFE-CHANGING EVENTS ENGINE
// ---------------------------------------------------------------------------
function describeOwnedHouses(g) {
  if (g.i >= 7) return `shadow node amplifying House ${g.house} (${BHAVA_DOMAINS[g.house - 1].short}) via its dispositor ${GRAHAS[RASHIS[g.rashi].lord].sanskrit}`;
  if (g.functional.ownedHouses.length === 0) return `House ${g.house} (${BHAVA_DOMAINS[g.house - 1].short})`;
  const list = g.functional.ownedHouses.map((h) => `H${h} (${BHAVA_DOMAINS[h - 1].short})`).join(' & ');
  return `${g.functional.role} ruling ${list}`;
}

export function generateDetailedLifeEvents(natal, dashaData, tzHours = 5.5, settings = DEFAULT_SETTINGS) {
  const events = [];
  const {dashas} = dashaData;
  const lagnaRashi = natal.lagna.rashi;
  const moonRashi = natal.grahas[1].rashi;
  const lagnaLord = natal.grahas[RASHIS[lagnaRashi].lord];

  // 1. Birth Foundation (Age 0.0)
  events.push({
    id: 'ev-birth',
    age: 0.0,
    startAge: 0.0,
    endAge: Math.min(2, dashas[0].endAge),
    dateStr: fromJulianDay(natal.jd, tzHours).dateStr,
    windowLabel: fromJulianDay(natal.jd, tzHours).displayDate,
    category: 'DASHA',
    intensity: 'MAJOR',
    polarity: 'MILESTONE',
    title: `Janma Blueprint · ${RASHIS[lagnaRashi].sanskrit} Lagna & ${RASHIS[moonRashi].sanskrit} Moon`,
    planet: lagnaLord.i,
    house: 1,
    score: 94,
    formula: `${NAKSHATRAS[natal.grahas[1].nakshatra].name} Pada ${natal.grahas[1].pada} · Opening ${dashas[0].name} Dasha (${dashaData.balanceYearsAtBirth}y balance)`,
    triggerProof: [
      `Udaya Lagna rises at ${RASHIS[lagnaRashi].sanskrit} ${natal.lagna.degFormatted}; chart ruler ${lagnaLord.sanskrit} sits in House ${lagnaLord.house} (${lagnaLord.rashiName}) with ${lagnaLord.shadbalaRupas} Rupas.`,
      `Janma Chandra sits in ${RASHIS[moonRashi].sanskrit} (${NAKSHATRAS[natal.grahas[1].nakshatra].name} Pada ${natal.grahas[1].pada}), setting ${dashas[0].name} as the opening Mahadasha with ${dashaData.balanceYearsAtBirth} years remaining.`,
      `Primary Natal Yoga: ${natal.yogas[0].name} — ${natal.yogas[0].desc}`,
    ],
    detailedNarrative: `Your chart is anchored by ${RASHIS[lagnaRashi].sanskrit} (${RASHIS[lagnaRashi].english}) rising on the eastern horizon, placing your instinctive life compass under ${lagnaLord.sanskrit} in House ${lagnaLord.house} (${BHAVA_DOMAINS[lagnaLord.house - 1].short}). Emotionally, Chandra in ${RASHIS[moonRashi].sanskrit} (${NAKSHATRAS[natal.grahas[1].nakshatra].name}) colors early childhood through ${dashas[0].name} Mahadasha, establishing core temperament patterns that resurface whenever ${dashas[0].name} returns in future sub-periods.`,
    guidance: `Study how your chart ruler ${lagnaLord.sanskrit} (House ${lagnaLord.house}) and strongest planet interact with each upcoming Mahadasha to distinguish permanent strengths from passing transits.`,
  });

  // 2. Major Mahadasha Chapter Shifts (Each detailed with Functional Lordship, Nakshatra Star-Lord, D-9/D-10 & Guidance)
  for (const d of dashas) {
    if (d.startAge > 0.25 && d.startAge <= 90) {
      const g = natal.grahas[d.lord];
      const nakLord = GRAHAS[g.nakshatraLord];
      const dom = BHAVA_DOMAINS[g.house - 1];
      const strong = g.shadbalaPct >= 62 || g.functional.tag === 'YOGAKARAKA' || g.vargottama;
      const d10House = mod(g.dashamsha - natal.lagna.dashamsha, 12) + 1;

      events.push({
        id: `ev-maha-${d.index}`,
        age: Number(d.startAge.toFixed(2)),
        startAge: Number(d.startAge.toFixed(2)),
        endAge: Number(Math.min(100, d.endAge).toFixed(2)),
        dateStr: d.startDate,
        windowLabel: `${d.startMonthYear} – ${d.endMonthYear}`,
        category: 'DASHA',
        intensity: 'MAJOR',
        polarity: strong ? 'AUSPICIOUS' : 'TRANSFORMATIVE',
        title: `${d.name} (${d.english}) Mahadasha Begins · ${d.duration}-Year Life Chapter`,
        planet: d.lord,
        house: g.house,
        score: g.shadbalaPct,
        formula: `${describeOwnedHouses(g)} · Placed H${g.house} (${g.rashiName}) · Star-Lord ${nakLord.sanskrit}`,
        triggerProof: [
          `Functional Role: For ${RASHIS[lagnaRashi].sanskrit} Lagna, ${g.sanskrit} acts as ${describeOwnedHouses(g)}.`,
          `Natal Seat & Strength: Placed in House ${g.house} (${g.rashiName} ${g.degFormatted}), dignity ${g.dignity}, Shadbala ${g.shadbalaRupas} Rupas (${g.shadbalaPct}%)${g.vargottama ? ' · Vargottama amplified!' : ''}.`,
          `Nakshatra Sub-Layer: Occupies ${g.nakshatraName} Pada ${g.pada} ruled by ${nakLord.sanskrit} (in H${natal.grahas[nakLord.i].house}), coloring how results materialize.`,
          `Divisional Confirmation: Navamsha (D-9) in ${g.navamshaName} (H${g.navamshaHouse}) · Career Dashamsha (D-10) in ${g.dashamshaName} (H${d10House}).`,
        ],
        detailedNarrative: `A decisive ${d.duration}-year chapter opens as ${g.sanskrit} takes primary stewardship of your timeline. Because ${g.sanskrit} sits in House ${g.house} (${dom.short}) and functions as ${describeOwnedHouses(g)}, life attention pivots squarely toward ${g.dashaTheme}. Through its Nakshatra ruler ${nakLord.sanskrit} in House ${natal.grahas[nakLord.i].house} (${BHAVA_DOMAINS[natal.grahas[nakLord.i].house - 1].short}), real-world breakthroughs often arrive via ${BHAVA_DOMAINS[natal.grahas[nakLord.i].house - 1].short.toLowerCase()} channels. Expect the clearest peaks during ${d.name}–${GRAHAS[lagnaLord.i].sanskrit} and ${d.name}–Guru Bhuktis.`,
        guidance: strong
          ? `High structural support (${g.shadbalaRupas} Rupas): commit boldly to long-horizon initiatives in ${dom.short} and ${g.functional.ownedHouses.map((h) => BHAVA_DOMAINS[h - 1].short).join(' / ') || 'your core craft'}.`
          : `Requires deliberate pacing (${g.dignity}): build steady routines, seek experienced counsel, and avoid impulsive shortcuts during the opening 18 months of transition.`,
      });
    }
  }

  // 3. Scan at 0.25-year steps for Classical Double Transits (Career, Marriage/Union, Home/Property, Awakening) & 3-Phase Sade Sati
  let prevSatFromMoon = -1;
  let lastCareerAge = -12;
  let lastUnionAge = -12;
  let lastHomeAge = -12;
  let lastDharmaAge = -14;

  for (let step = 6; step <= 360; step++) {
    const age = step * 0.25;
    const snap = evaluateLifeIndexAtAge(natal, dashas, age, settings);
    const cal = fromJulianDay(snap.jd, tzHours);
    const endCal = fromJulianDay(snap.jd + 1.15 * SIDEREAL_YEAR, tzHours);
    const mG = natal.grahas[snap.active.maha.lord];
    const aG = natal.grahas[snap.active.antar.subLord];

    // A) Sade Sati 3 Distinct Phases (Rising 12th, Peak 1st on Janma Moon, Setting 2nd)
    if ([12, 1, 2].includes(snap.satFromMoon) && snap.satFromMoon !== prevSatFromMoon && age >= 6 && age <= 88) {
      const phaseEndCal = fromJulianDay(snap.jd + 2.45 * SIDEREAL_YEAR, tzHours);
      const isPeak = snap.satFromMoon === 1;
      const isRise = snap.satFromMoon === 12;
      const phaseTitle = isRise
        ? 'Shani Sade Sati · Phase 1 (Rising · 12th from Moon)'
        : isPeak
        ? 'Shani Sade Sati · Phase 2 (Peak · Saturn on Natal Moon)'
        : 'Shani Sade Sati · Phase 3 (Setting · Consolidation & Harvest)';
      const satBindu = natal.bindusByRashi[snap.satRashi];
      events.push({
        id: `ev-sadesati-${snap.satFromMoon}-${Math.round(age)}`,
        age: Number(age.toFixed(2)),
        startAge: Number(age.toFixed(2)),
        endAge: Number((age + 2.45).toFixed(2)),
        dateStr: cal.dateStr,
        windowLabel: `${cal.monthYear} – ${phaseEndCal.monthYear}`,
        category: 'KARMIC',
        intensity: isPeak ? 'MAJOR' : 'HIGH',
        polarity: isRise || isPeak ? 'TRANSFORMATIVE' : 'MILESTONE',
        title: phaseTitle,
        planet: 6,
        house: snap.satFromLagna,
        score: isPeak ? 86 : 78,
        formula: `Gochara Shani in ${RASHIS[snap.satRashi].sanskrit} (H${snap.satFromLagna} from Lagna · ${satBindu} Bindus) · ${mG.sanskrit}–${aG.sanskrit} Dasha`,
        triggerProof: [
          `Transit Shani enters ${RASHIS[snap.satRashi].sanskrit}, occupying the ${snap.satFromMoon === 12 ? '12th' : snap.satFromMoon === 1 ? '1st (exact Janma Rashi)' : '2nd'} sign from your Birth Moon (${RASHIS[moonRashi].sanskrit}).`,
          `Sarvashtakavarga Resilience: ${RASHIS[snap.satRashi].sanskrit} holds ${satBindu} Bindus (${satBindu >= 28 ? 'above-average protective cushion' : 'calls for disciplined pacing & patience'}).`,
          `Concurrent Dasha Filter: ${mG.sanskrit} Mahadasha · ${aG.sanskrit} Antardasha (${aG.functional.role}).`,
        ],
        detailedNarrative: isRise
          ? `The opening 2.5-year phase of Sade Sati clears away unsustainable commitments, invisible expenses, or outdated routines across House ${snap.satFromLagna} (${BHAVA_DOMAINS[snap.satFromLagna - 1].short}). Rather than punishment, Saturn strips away distractions so your foundation can support heavier responsibility ahead.`
          : isPeak
          ? `The pivotal middle 2.5-year chapter places Saturn directly over your natal Moon in ${RASHIS[moonRashi].sanskrit}. Emotional maturity, career seriousness, and personal boundaries come into sharp focus; people frequently step into landmark life responsibilities, hard-won leadership, or lasting structural commitments during Peak Sade Sati.`
          : `The closing 2.5-year phase shifts Saturn into the 2nd sign from your Moon, bringing stabilization, financial rebuilding, and tangible rewards for the sustained effort invested over the previous five years.`,
        guidance: isPeak
          ? `Protect sleep, simplify obligations, and play the long game—what you build patiently under Peak Sade Sati tends to endure for decades.`
          : isRise
          ? `Audit finances and obligations proactively; prune non-essential projects early before pressure mounts.`
          : `Consolidate gains, strengthen family finances, and lock in the durable habits forged during this cycle.`,
      });
    }
    prevSatFromMoon = snap.satFromMoon;

    // B) Double-Transit Career & Authority Breakthrough (H10/H11/H1 + Strong Artha)
    if (
      age >= 21 && age <= 68 && age - lastCareerAge >= 8.5 &&
      (snap.doubleTransits.career || (snap.artha >= 78 && [1, 10, 11].includes(snap.jupFromLagna)))
    ) {
      lastCareerAge = age;
      const isDT = snap.doubleTransits.career;
      events.push({
        id: `ev-career-${Math.round(age * 10)}`,
        age: Number(age.toFixed(2)),
        startAge: Number(age.toFixed(2)),
        endAge: Number((age + 1.15).toFixed(2)),
        dateStr: cal.dateStr,
        windowLabel: `${cal.monthYear} – ${endCal.monthYear}`,
        category: 'CAREER',
        intensity: isDT ? 'MAJOR' : 'HIGH',
        polarity: 'AUSPICIOUS',
        title: `${isDT ? 'Double-Transit Career Pivot' : 'Artha & Authority Peak'} · ${mG.sanskrit}–${aG.sanskrit}`,
        planet: aG.i,
        house: 10,
        score: snap.artha,
        formula: `${isDT ? 'Guru + Shani Double Transit on H10' : `Gochara Guru in H${snap.jupFromLagna}`} (${snap.jupBindus} Bindus) · Artha ${snap.artha}/100`,
        triggerProof: [
          `Dasha Alignment: ${mG.sanskrit} Mahadasha + ${aG.sanskrit} Bhukti (${describeOwnedHouses(aG)}).`,
          `Jupiter Transit: Gochara Guru in ${RASHIS[snap.jupRashi].sanskrit} (H${snap.jupFromLagna} from Lagna, ${snap.jupBindus} Bindus) expands vocational opportunity.`,
          `Saturn Confirmation: Gochara Shani in ${RASHIS[snap.satRashi].sanskrit} (H${snap.satFromLagna})${isDT ? ' simultaneously aspects/occupies your 10th Karma house — fulfilling the classical Double Transit rule!' : ' anchors structural execution.'}`,
        ],
        detailedNarrative: `A standout 12–15 month vocational window opens for ${RASHIS[lagnaRashi].sanskrit} Lagna. ${isDT ? 'Both Jupiter (expansion) and Saturn (manifestation) lock onto your 10th House of Karma simultaneously—the classical signature of promotions, founding ventures, public authority, or defining career pivots.' : `Strong ${mG.sanskrit}–${aG.sanskrit} timing combines with benefic Jupiter energy in House ${snap.jupFromLagna} (${snap.jupBindus} Bindus) to reward visible leadership and financial growth.`}`,
        guidance: `Pitch flagship proposals, negotiate compensation or equity, step into visible leadership, and formalize strategic contracts during ${cal.monthYear}–${endCal.monthYear}.`,
      });
    }

    // C) Double-Transit Marriage, Partnership & Kama Confluence (H7 / H5)
    if (
      age >= 20 && age <= 56 && age - lastUnionAge >= 9.0 &&
      (snap.doubleTransits.union || (snap.kama >= 77 && [1, 5, 7, 11].includes(snap.jupFromMoon)))
    ) {
      lastUnionAge = age;
      const isDT = snap.doubleTransits.union;
      events.push({
        id: `ev-union-${Math.round(age * 10)}`,
        age: Number(age.toFixed(2)),
        startAge: Number(age.toFixed(2)),
        endAge: Number((age + 1.15).toFixed(2)),
        dateStr: cal.dateStr,
        windowLabel: `${cal.monthYear} – ${endCal.monthYear}`,
        category: 'LOVE',
        intensity: isDT ? 'MAJOR' : 'HIGH',
        polarity: 'AUSPICIOUS',
        title: `${isDT ? 'Double-Transit Partnership & Union Window' : 'Kama & Relational Harmony Peak'} · ${mG.sanskrit}–${aG.sanskrit}`,
        planet: 5,
        house: 7,
        score: snap.kama,
        formula: `${isDT ? 'Guru + Shani Activate H7 (Yuvati)' : `Guru in ${snap.jupFromMoon}th from Moon`} · Kama Index ${snap.kama}/100`,
        triggerProof: [
          `7th-House Activation: ${isDT ? 'Both Gochara Guru and Shani simultaneously activate House 7 (Marriage, Spouse & Core Partnerships).' : `Gochara Guru transits ${RASHIS[snap.jupRashi].sanskrit} (${snap.jupFromMoon}th from Janma Moon), illuminating relational warmth.`}`,
          `Dasha Resonance: ${mG.sanskrit}–${aG.sanskrit} Bhukti energizes House ${aG.house} (${BHAVA_DOMAINS[aG.house - 1].short}).`,
          `Natal Shukra Anchor: Venus sits in ${natal.grahas[5].rashiName} (H${natal.grahas[5].house}, D-9 ${natal.grahas[5].navamshaName}) with ${natal.grahas[5].shadbalaRupas} Rupas.`,
        ],
        detailedNarrative: `One of your strongest relational and alliance windows unfolds around ${cal.monthYear}. In Parashari Jyotisha, ${isDT ? 'a simultaneous Guru–Shani Double Transit across the 1st/7th axis is the premier astronomical window for marriage, life-partner commitment, or founding a major co-equal business partnership' : 'Jupiter harmonizing your Moon axis opens mutual trust, romantic deepening, family celebration, or creative joy'}. If already partnered, this period marks shared milestones, renewal, or welcoming joy into the household.`,
        guidance: `Prioritize open-hearted commitment, shared long-term planning, and mutual alignment; you can also cross-check this exact window in the Partner / Spouse Synastry tab.`,
      });
    }

    // D) Home, Real Estate & Relocation Window (H4 Double Transit)
    if (age >= 22 && age <= 72 && age - lastHomeAge >= 12.5 && snap.doubleTransits.home) {
      lastHomeAge = age;
      events.push({
        id: `ev-home-${Math.round(age * 10)}`,
        age: Number(age.toFixed(2)),
        startAge: Number(age.toFixed(2)),
        endAge: Number((age + 1.2).toFixed(2)),
        dateStr: cal.dateStr,
        windowLabel: `${cal.monthYear} – ${endCal.monthYear}`,
        category: 'HOME',
        intensity: 'HIGH',
        polarity: 'MILESTONE',
        title: `Home, Property & Relocation Window · H4 Double Transit`,
        planet: 1,
        house: 4,
        score: Math.round((snap.kama + snap.artha) / 2),
        formula: `Guru (${RASHIS[snap.jupRashi].sanskrit}) + Shani (${RASHIS[snap.satRashi].sanskrit}) activate House 4 (Sukha)`,
        triggerProof: [
          `Double Transit on House 4 (${RASHIS[mod(lagnaRashi + 3, 12)].sanskrit}): both Jupiter and Saturn stimulate your domestic foundation simultaneously.`,
          `Active Period: ${mG.sanskrit}–${aG.sanskrit} Bhukti (${cal.monthYear} – ${endCal.monthYear}).`,
        ],
        detailedNarrative: `When Jupiter and Saturn jointly activate the 4th Bhava (Sukha — home, land, vehicles, and inner peace), life often brings a tangible change of residence, home purchase/renovation, domestic expansion, or relocation to a more supportive environment.`,
        guidance: `Evaluate property commitments with clear budgets and structural inspections; favor long-term livability over short-term aesthetics.`,
      });
    }

    // E) Dharma, Higher Study & Awakening Synthesis (H9 Double Transit / High Moksha)
    if (
      age >= 26 && age <= 82 && age - lastDharmaAge >= 14.5 &&
      (snap.doubleTransits.dharma || (snap.moksha >= 78 && [1, 5, 9, 12].includes(snap.jupFromLagna)))
    ) {
      lastDharmaAge = age;
      events.push({
        id: `ev-dharma-${Math.round(age * 10)}`,
        age: Number(age.toFixed(2)),
        startAge: Number(age.toFixed(2)),
        endAge: Number((age + 1.2).toFixed(2)),
        dateStr: cal.dateStr,
        windowLabel: `${cal.monthYear} – ${endCal.monthYear}`,
        category: 'AWAKENING',
        intensity: 'HIGH',
        polarity: 'AUSPICIOUS',
        title: `Dharma, Mentorship & Wisdom Renewal · ${mG.sanskrit}–${aG.sanskrit}`,
        planet: 4,
        house: 9,
        score: snap.moksha,
        formula: `Gochara Guru in H${snap.jupFromLagna} (${RASHIS[snap.jupRashi].sanskrit}) · Dharma ${snap.dharma} · Moksha ${snap.moksha}`,
        triggerProof: [
          `Trinal Illumination: Gochara Guru in ${RASHIS[snap.jupRashi].sanskrit} (H${snap.jupFromLagna}, ${snap.jupBindus} Bindus) stimulates the 1–5–9 Dharma axis.`,
          `Dasha Synergy: ${mG.sanskrit} Mahadasha · ${aG.sanskrit} Bhukti aligns outward purpose with inner clarity.`,
        ],
        detailedNarrative: `A clarifying chapter for higher education, writing, mentorship, international travel, or spiritual synthesis. Rather than mere busyness, questions of deeper meaning, legacy, and authentic calling move to the foreground.`,
        guidance: `Seek wise teachers, publish or teach what you have mastered, and carve out dedicated quiet time for strategic reflection.`,
      });
    }
  }

  // 4. Classical Sidereal Planetary Returns (Exact Nodal & Saturn Revolutions)
  const returns = [
    {
      age: 18.6, category: 'KARMIC', intensity: 'HIGH', polarity: 'MILESTONE', planet: 7, house: natal.grahas[7].house, score: 80,
      title: '1st Rahu–Ketu Nodal Return (18.6-Yr Karmic Axis)',
      formula: `Gochara Rahu returns to Natal ${natal.grahas[7].rashiName} (H${natal.grahas[7].house}) & Ketu to H${natal.grahas[8].house}`,
      detailedNarrative: `Every 18.6 years, the lunar eclipse nodes return exactly to their birth positions. This first revolution marks stepping out of inherited childhood expectations into an independent adult identity across your House ${natal.grahas[7].house}–${natal.grahas[8].house} axis.`,
      guidance: `Embrace calculated novelty and independent direction in ${BHAVA_DOMAINS[natal.grahas[7].house - 1].short} while honoring innate skills from House ${natal.grahas[8].house}.`,
    },
    {
      age: 29.5, category: 'KARMIC', intensity: 'MAJOR', polarity: 'MILESTONE', planet: 6, house: natal.grahas[6].house, score: 88,
      title: '1st Shani Return (29.5-Yr Saturn Maturity Threshold)',
      formula: `Gochara Shani completes 1st full orbit back to Natal ${natal.grahas[6].rashiName} (H${natal.grahas[6].house})`,
      detailedNarrative: `Saturn returns to its birth zodiac sign (${natal.grahas[6].rashiName}, House ${natal.grahas[6].house}) after ~29.5 years. Across both Eastern and Western traditions, this is the hallmark crossing into full adult sovereignty: superficial goals fall away while authentic career, partnership, and structural permanence crystallize around ${BHAVA_DOMAINS[natal.grahas[6].house - 1].short}.`,
      guidance: `Commit wholeheartedly to craftsmanship and long-term responsibilities; short-cuts won't hold, whereas disciplined choices now anchor the next 30 years.`,
    },
    {
      age: 37.2, category: 'KARMIC', intensity: 'HIGH', polarity: 'MILESTONE', planet: 7, house: natal.grahas[7].house, score: 84,
      title: '2nd Rahu–Ketu Nodal Return (Mid-Life Realignment)',
      formula: `2nd Nodal Revolution in ${natal.grahas[7].rashiName} (H${natal.grahas[7].house}) / ${natal.grahas[8].rashiName} (H${natal.grahas[8].house})`,
      detailedNarrative: `The second 18.6-year nodal return realigns worldly ambition (Rahu in House ${natal.grahas[7].house}) with seasoned wisdom and detachment (Ketu in House ${natal.grahas[8].house}). Many natives consciously pivot their vocation, geography, or creative mission here to match who they have become.`,
      guidance: `Distinguish genuine evolution from restless distraction; channel Rahu’s hunger toward work that actually matters to you.`,
    },
    {
      age: 59.0, category: 'KARMIC', intensity: 'MAJOR', polarity: 'MILESTONE', planet: 6, house: natal.grahas[6].house, score: 90,
      title: '2nd Shani Return · Shashtiapoorthi (60-Yr Samvatsara)',
      formula: `2nd Shani Return + 5th Guru Cycle in ${natal.grahas[6].rashiName} (H${natal.grahas[6].house})`,
      detailedNarrative: `In Indian tradition, the simultaneous completion of two Saturn orbits (~59–60 yrs) and five Jupiter orbits marks Shashtiapoorthi—the complete 60-year Vedic Samvatsara calendar renewal celebrating elder stewardship, mentorship, and legacy.`,
      guidance: `Transition from relentless solo grinding toward mentorship, institutional stewardship, health vitality, and meaningful legacy.`,
    },
  ];
  for (const r of returns) {
    const jd = natal.jd + r.age * SIDEREAL_YEAR;
    const cal = fromJulianDay(jd, tzHours);
    const endCal = fromJulianDay(jd + 0.9 * SIDEREAL_YEAR, tzHours);
    const activeD = activeDashaAtAge(dashas, r.age);
    events.push({
      id: `ev-return-${Math.round(r.age * 10)}`,
      ...r,
      startAge: Number((r.age - 0.4).toFixed(2)),
      endAge: Number((r.age + 0.6).toFixed(2)),
      dateStr: cal.dateStr,
      windowLabel: `${cal.monthYear} – ${endCal.monthYear}`,
      triggerProof: [
        r.formula,
        `Natal Planet Strength: ${GRAHAS[r.planet].sanskrit} holds ${natal.grahas[r.planet].shadbalaRupas} Rupas (${natal.grahas[r.planet].dignity}) in House ${r.house}.`,
        `Concurrent Dasha: ${activeD.maha.name} Mahadasha · ${activeD.antar.subName} Antardasha.`,
      ],
    });
  }

  events.sort((a, b) => a.age - b.age);
  return events;
}

// ---------------------------------------------------------------------------
// 6. MONTHLY VEDIC CALENDAR ALMANAC ENGINE (TITHI, TARABALA, CHANDRASHTAMA, INGRESSES)
// ---------------------------------------------------------------------------
export function buildMonthAlmanac(profile, year, month, settings = DEFAULT_SETTINGS) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const tz = profile.birth.tz;
  const birthMoonNak = profile.natal.grahas[1].nakshatra;
  const birthMoonRashi = profile.natal.grahas[1].rashi;
  const firstDow = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat

  const days = [];
  let prevRashis = null;
  let prevAntarKey = '';

  for (let d = 1; d <= daysInMonth; d++) {
    // Evaluate at local noon (12:00 local = 12 - tz UTC)
    const jd = toJulianDay(year, month, d, 12 - tz);
    const age = (jd - profile.birth.jd) / SIDEREAL_YEAR;
    const raw = rawSiderealLongitudes(jd, settings.ayanamsha || 'lahiri');
    const moonLon = raw[1].lon;
    const sunLon = raw[0].lon;
    const elongation = mod(moonLon - sunLon, 360);
    const tithiNum = Math.floor(elongation / 12) + 1;
    const paksha = tithiNum <= 15 ? 'Shukla' : 'Krishna';
    const tithiInPaksha = ((tithiNum - 1) % 15) + 1;
    const isPurnima = tithiNum === 15;
    const isAmavasya = tithiNum === 30;
    const isEkadashi = tithiInPaksha === 11;

    const moonRashi = Math.floor(moonLon / 30);
    const moonNak = Math.floor(moonLon / (360 / 27));
    const taraIdx = mod(moonNak - birthMoonNak, 9);
    const tarabala = TARABALA_INFO[taraIdx];
    const chandrashtama = mod(moonRashi - birthMoonRashi, 12) + 1 === 8;

    // Detect planetary sign ingresses (Sun, Mars, Mercury, Jupiter, Venus, Saturn)
    const currRashis = raw.map((r) => Math.floor(r.lon / 30));
    const ingresses = [];
    if (prevRashis) {
      for (const pIdx of [0, 2, 3, 4, 5, 6]) {
        if (currRashis[pIdx] !== prevRashis[pIdx]) {
          ingresses.push(`${GRAHAS[pIdx].glyph} ${GRAHAS[pIdx].sanskrit} → ${RASHIS[currRashis[pIdx]].sanskrit}`);
        }
      }
    }
    prevRashis = currRashis;

    // Detect Bhukti / Pratyantardasha changes
    const activeDasha = age >= 0 && age <= 100 ? activeDashaAtAge(profile.dashaData.dashas, age) : null;
    const antarKey = activeDasha ? `${activeDasha.maha.code}-${activeDasha.antar.subCode}-${activeDasha.pratyantarCode}` : '';
    const dashaShift = prevAntarKey && antarKey && antarKey !== prevAntarKey
      ? `Dasha → ${activeDasha.maha.code}·${activeDasha.antar.subCode}·${activeDasha.pratyantarCode}`
      : null;
    prevAntarKey = antarKey;

    // Daily quality rating (combining Tarabala + Chandrashtama + Ekadashi/Purnima)
    let dayRating = tarabala.quality;
    if (chandrashtama) dayRating = 'caution';

    const pad = (n) => String(n).padStart(2, '0');
    days.push({
      year, month, day: d, jd, age: clamp(age, 0, 100),
      dateStr: `${year}-${pad(month)}-${pad(d)}`,
      displayDate: `${d} ${MONTHS_SHORT[month - 1]} ${year}`,
      vara: VARA_NAMES[mod(Math.floor(jd + 1.5), 7)],
      tithiNum, paksha, tithiInPaksha,
      tithiShort: isPurnima ? 'Purnima' : isAmavasya ? 'Amavasya' : `${paksha[0]}-${tithiInPaksha}`,
      isPurnima, isAmavasya, isEkadashi,
      moonRashi, moonRashiName: RASHIS[moonRashi].sanskrit,
      moonNak, moonNakName: NAKSHATRAS[moonNak].name,
      tarabala, chandrashtama, dayRating,
      ingresses, dashaShift, activeDasha,
    });
  }

  return {year, month, monthName: MONTHS_SHORT[month - 1], firstDow, daysInMonth, days};
}

// ---------------------------------------------------------------------------
// 7. PROFILE BUILDER & INSTANTANEOUS STATE QUERY
// ---------------------------------------------------------------------------
export function buildNatalProfile(birthInput, customEvents = [], settings = DEFAULT_SETTINGS) {
  const lat = Number.isFinite(Number(birthInput.lat)) ? Number(birthInput.lat) : 26.9124;
  const lon = Number.isFinite(Number(birthInput.lon)) ? Number(birthInput.lon) : 75.7873;
  const tz = Number.isFinite(Number(birthInput.tz)) ? Number(birthInput.tz) : 5.5;
  const date = birthInput.date || '1990-05-15';
  const time = birthInput.time || '06:15';
  const name = (birthInput.name || 'Native').trim() || 'Native';
  const placeName = birthInput.placeName || `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`;

  const birthJD = parseBirthToJD(date, time, tz);
  const natal = computeChartState(birthJD, lat, lon, settings);
  const dashaData = computeVimshottariDashas(birthJD, natal.grahas[1].lon, tz);
  const curves = sampleLifeCurves(natal, dashaData.dashas, 0, 100, 200, settings);
  const autoEvents = generateDetailedLifeEvents(natal, dashaData, tz, settings);
  const allEvents = [...autoEvents, ...customEvents].sort((a, b) => a.age - b.age);

  return {
    birth: {name, date, time, placeName, lat, lon, tz, jd: birthJD, year: Number(date.slice(0, 4)) || 1990},
    settings: {...DEFAULT_SETTINGS, ...settings, weights: {...DEFAULT_SETTINGS.weights, ...(settings.weights || {})}},
    natal,
    dashaData,
    curves,
    events: allEvents,
  };
}

export function stateAtAge(profile, ageYears) {
  const age = clamp(ageYears, 0, 100);
  const jd = profile.birth.jd + age * SIDEREAL_YEAR;
  const cal = fromJulianDay(jd, profile.birth.tz);
  // Compute transit planets referenced against NATAL Lagna so Gochara houses read relative to the person's birth chart!
  const transit = computeChartState(jd, profile.birth.lat, profile.birth.lon, profile.settings, profile.natal.lagna);
  const activeDasha = activeDashaAtAge(profile.dashaData.dashas, age);
  const lifeScores = evaluateLifeIndexAtAge(profile.natal, profile.dashaData.dashas, age, profile.settings);

  // Personal daily Tarabala & Chandrashtama for this exact date
  const birthMoonNak = profile.natal.grahas[1].nakshatra;
  const birthMoonRashi = profile.natal.grahas[1].rashi;
  const tarabala = TARABALA_INFO[mod(transit.grahas[1].nakshatra - birthMoonNak, 9)];
  const chandrashtama = mod(transit.grahas[1].rashi - birthMoonRashi, 12) + 1 === 8;

  let activeEvent = profile.events[0];
  let minDiff = 1e9;
  for (const ev of profile.events) {
    const diff = Math.abs(ev.age - age);
    if (diff < minDiff) { minDiff = diff; activeEvent = ev; }
  }

  return {age, jd, cal, natal: profile.natal, transit, activeDasha, lifeScores, activeEvent, tarabala, chandrashtama};
}
