// Collective Tamil & Vedic Panchangam Monthly/Daily Calendar Engine
// Deterministic sidereal almanac powered by local Sunrise/Sunset & exact Lahiri/Raman longitudes:
//   - Tamil / Sidereal Solar Month & Date (Chithirai..Panguni) + 60-Year Samvatsara Name
//   - Daily Tithi, Nakshatra, Nitya Yoga, Karana, Amirthathi Yoga (Siddha / Amirtha / Marana)
//   - Local Sunrise-scaled Rahu Kalam, Yamagandam, Kuligai, Abhijit Muhurtha
//   - Nalla Neram, Gowri Nalla Neram, Full 8-Slot Day & Night Gowri Panchangam
//   - Shoolam Direction & Pariharam, Vrata Markers (Ekadashi, Pradosham, Purnima, Amavasya,
//     Sankatahara Chaturthi, Shashthi, Ashtami, Shivaratri, Krittika, Subha Muhurtham)
//   - Complete 12-Rashi Monthly Chandrashtama Lookup Matrix

import {RASHI_NAK_BANDS, REGIONAL_PRESETS} from './collective-matrix.js';
import {clamp, D2R, mod, R2D, rawSiderealLongitudes, toJulianDay} from './ephemeris.js';

export const SOLAR_MONTHS = [
  {i: 0, en: 'Chithirai', ta: 'சித்திரை', sa: 'Mesha'},
  {i: 1, en: 'Vaikasi', ta: 'வைகாசி', sa: 'Vrishabha'},
  {i: 2, en: 'Aani', ta: 'ஆனி', sa: 'Mithuna'},
  {i: 3, en: 'Aadi', ta: 'ஆடி', sa: 'Karkata'},
  {i: 4, en: 'Aavani', ta: 'ஆவணி', sa: 'Simha'},
  {i: 5, en: 'Purattasi', ta: 'புரட்டாசி', sa: 'Kanya'},
  {i: 6, en: 'Aippasi', ta: 'ஐப்பசி', sa: 'Tula'},
  {i: 7, en: 'Karthigai', ta: 'கார்த்திகை', sa: 'Vrischika'},
  {i: 8, en: 'Margazhi', ta: 'மார்கழி', sa: 'Dhanu'},
  {i: 9, en: 'Thai', ta: 'தை', sa: 'Makara'},
  {i: 10, en: 'Maasi', ta: 'மாசி', sa: 'Kumbha'},
  {i: 11, en: 'Panguni', ta: 'பங்குனி', sa: 'Meena'},
];

// 60-Year Prabhava–Akshaya Samvatsara Cycle (index 0 = Prabhava = 1987-88, index 39 = Parabhava = 2026-27)
const SAMVATSARAS = [
  ['Prabhava', 'பிரபவ'], ['Vibhava', 'விபவ'], ['Shukla', 'சுக்ல'], ['Pramodoota', 'பிரமோதூத'],
  ['Prajothpatti', 'பிரஜோற்பத்தி'], ['Angirasa', 'ஆங்கீரச'], ['Shrimukha', 'ஸ்ரீமுக'], ['Bhava', 'பவ'],
  ['Yuva', 'யுவ'], ['Dhatri', 'தாது'], ['Ishvara', 'ஈஸ்வர'], ['Bahudhanya', 'வெகுதானிய'],
  ['Pramathi', 'பிரமாதி'], ['Vikrama', 'விக்ரம'], ['Vrisha', 'விஷு'], ['Chitrabhanu', 'சித்திரபானு'],
  ['Svabhanu', 'சுபானு'], ['Tarana', 'தாரண'], ['Parthiva', 'பார்த்திப'], ['Vyaya', 'விய'],
  ['Sarvajit', 'சர்வஜித்'], ['Sarvadhari', 'சர்வதாரி'], ['Virodhi', 'விரோதி'], ['Vikruti', 'விக்ருதி'],
  ['Khara', 'கர'], ['Nandana', 'நந்தன'], ['Vijaya', 'விஜய'], ['Jaya', 'ஜய'],
  ['Manmatha', 'மன்மத'], ['Durmukhi', 'துன்முகி'], ['Hevilambi', 'ஹேவிளம்பி'], ['Vilambi', 'விளம்பி'],
  ['Vikari', 'விகாரி'], ['Sharvari', 'சார்வரி'], ['Plava', 'பிலவ'], ['Shubhakrit', 'சுபகிருது'],
  ['Shobhakrit', 'சோபகிருது'], ['Krodhi', 'குரோதி'], ['Viswavasu', 'விசுவாவசு'], ['Parabhava', 'பராபவ'],
  ['Plavanga', 'பிலவங்க'], ['Kilaka', 'கீலக'], ['Saumya', 'சௌமிய'], ['Sadharana', 'சாதாரண'],
  ['Virodhikrit', 'விரோதிகிருது'], ['Paridhabi', 'பரிதாபி'], ['Pramadeecha', 'பிரமாதீச'], ['Ananda', 'ஆனந்த'],
  ['Rakshasa', 'ராக்ஷஸ'], ['Nala', 'நள'], ['Pingala', 'பிங்கள'], ['Kalayukti', 'காளயுக்தி'],
  ['Siddharthi', 'சித்தார்த்தி'], ['Raudri', 'ரௌத்திரி'], ['Durmati', 'துன்மதி'], ['Dundubhi', 'துந்துபி'],
  ['Rudhirodgari', 'ருத்ரோத்காரி'], ['Raktakshi', 'ரக்தாக்ஷி'], ['Krodhana', 'குரோதன'], ['Akshaya', 'அக்ஷய'],
];

const NITYA_YOGAS = [
  'Vishkumbha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula',
  'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
];

const KARANAS_MOVABLE = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)'];

// Classical Tamil Weekday Tables (index 0=Sun .. 6=Sat)
const RAHU_SLOT = [8, 2, 7, 5, 6, 4, 3];
const YAMA_SLOT = [5, 4, 3, 2, 1, 7, 6];
const KULI_SLOT = [7, 6, 5, 4, 3, 2, 1];

const NALLA_NERAM = [
  {am: '07:30 – 08:30', pm: '03:30 – 04:30'}, // Sun
  {am: '06:30 – 07:30', pm: '04:30 – 05:30'}, // Mon
  {am: '07:30 – 08:30', pm: '04:30 – 05:30'}, // Tue
  {am: '09:30 – 10:30', pm: '04:30 – 05:30'}, // Wed
  {am: '10:30 – 11:30', pm: '06:30 – 07:30'}, // Thu
  {am: '09:30 – 10:30', pm: '04:30 – 05:30'}, // Fri
  {am: '07:30 – 08:30', pm: '04:30 – 05:30'}, // Sat
];

const GOWRI_NALLA_NERAM = [
  {day: '10:30 – 11:30', night: '01:30 – 02:30'}, // Sun
  {day: '09:30 – 10:30', night: '07:30 – 08:30'}, // Mon
  {day: '11:30 – 12:30', night: '07:30 – 08:30'}, // Tue
  {day: '10:30 – 11:30', night: '06:30 – 07:30'}, // Wed
  {day: '12:30 – 01:30', night: '06:30 – 07:30'}, // Thu
  {day: '12:30 – 01:30', night: '06:30 – 07:30'}, // Fri
  {day: '10:30 – 11:30', night: '09:30 – 10:30'}, // Sat
];

const SHOOLAM = [
  {dirEn: 'West', dirTa: 'மேற்கு', remEn: 'Jaggery', remTa: 'வெல்லம்'},
  {dirEn: 'East', dirTa: 'கிழக்கு', remEn: 'Curd', remTa: 'தயிர்'},
  {dirEn: 'North', dirTa: 'வடக்கு', remEn: 'Milk', remTa: 'பால்'},
  {dirEn: 'North', dirTa: 'வடக்கு', remEn: 'Milk', remTa: 'பால்'},
  {dirEn: 'South', dirTa: 'தெற்கு', remEn: 'Sesame Oil', remTa: 'தைலம்'},
  {dirEn: 'West', dirTa: 'மேற்கு', remEn: 'Jaggery', remTa: 'வெல்லம்'},
  {dirEn: 'East', dirTa: 'கிழக்கு', remEn: 'Sesame Oil', remTa: 'தைலம்'},
];

// Gowri Panchangam 8 cyclic Muhurta types (Uthi, Amirtham, Rogam, Labam, Dhanam, Sugam, Soram, Visham)
const GOWRI_TYPES = [
  {id: 'uthi', en: 'Uthi', ta: 'உதி', good: true},
  {id: 'amirtham', en: 'Amirtham', ta: 'அமிர்தம்', good: true},
  {id: 'rogam', en: 'Rogam', ta: 'ரோகம்', good: false},
  {id: 'labam', en: 'Labam', ta: 'லாபம்', good: true},
  {id: 'dhanam', en: 'Dhanam', ta: 'தனம்', good: true},
  {id: 'sugam', en: 'Sugam', ta: 'சுகம்', good: true},
  {id: 'soram', en: 'Soram', ta: 'சோரம்', good: false},
  {id: 'visham', en: 'Visham', ta: 'விஷம்', good: false},
];
// Starting Gowri index per weekday (Sun..Sat) for Day (06:00+) and Night (18:00+)
const GOWRI_DAY_START = [0, 1, 2, 3, 4, 5, 7];
const GOWRI_NIGHT_START = [3, 4, 5, 7, 0, 1, 2];

// Classical Marana Yoga Nakshatras per weekday (0-indexed 0=Ashwini..26=Revati)
const MARANA_NAKS = [
  new Set([1, 2, 9, 10, 18, 22]), // Sun
  new Set([3, 13, 19, 21, 25]), // Mon
  new Set([2, 6, 8, 12, 17, 23]), // Tue
  new Set([0, 4, 14, 16, 20, 24]), // Wed
  new Set([5, 7, 11, 15, 22, 26]), // Thu
  new Set([1, 3, 12, 18, 21, 25]), // Fri
  new Set([2, 6, 10, 16, 20, 26]), // Sat
];
const AMIRTHA_NAKS = [
  new Set([3, 7, 11, 12, 18, 21, 26]),
  new Set([0, 4, 6, 7, 12, 14, 21]),
  new Set([0, 4, 7, 11, 16, 20, 25]),
  new Set([2, 3, 7, 11, 12, 16, 21]),
  new Set([0, 6, 7, 12, 14, 16, 26]),
  new Set([0, 6, 11, 12, 14, 16, 26]),
  new Set([3, 4, 11, 12, 14, 16, 21]),
];

// Classical auspicious Muhurtha Nakshatras
const MUHURTHA_NAKS = new Set([0, 3, 4, 6, 7, 11, 12, 14, 16, 20, 21, 22, 25, 26]);
// Rikta Tithis (4, 9, 14, 19, 24, 29) & Ashtami (8, 23) avoided for Subha Muhurtham
const AVOID_MUHURTHA_TITHIS = new Set([4, 8, 9, 14, 15, 19, 23, 24, 29, 30]);

function fmtHr(h) {
  const mTotal = Math.round(mod(h, 24) * 60);
  const hh = Math.floor(mTotal / 60) % 24;
  const mm = mTotal % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function fmtRange(h0, h1) {
  return `${fmtHr(h0)} – ${fmtHr(h1)}`;
}

// Compute accurate local Sunrise, Sunset & Solar Noon for any date & region
export function computeLocalSunTimes(year, month, day, lat, lon, tz) {
  const noonJD = toJulianDay(year, month, day, 12 - tz);
  const n = noonJD - 2451545.0;
  const L = mod(280.460 + 0.9856474 * n, 360);
  const g = mod(357.528 + 0.9856003 * n, 360) * D2R;
  const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D2R;
  const eps = 23.439 * D2R;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lam));
  const phi = clamp(lat, -64, 64) * D2R;
  const cosH = clamp((-0.01454 - Math.sin(phi) * Math.sin(decl)) / (Math.cos(phi) * Math.cos(decl)), -0.99, 0.99);
  const halfDayHrs = (Math.acos(cosH) * R2D) / 15;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * R2D;
  let eotDeg = L - mod(ra, 360);
  if (eotDeg > 180) eotDeg -= 360;
  if (eotDeg < -180) eotDeg += 360;
  const solarNoonUTC = 12 - lon / 15 - eotDeg / 15;
  const sunriseUTC = solarNoonUTC - halfDayHrs;
  const sunsetUTC = solarNoonUTC + halfDayHrs;
  const sunriseLocal = mod(sunriseUTC + tz, 24);
  const sunsetLocal = mod(sunsetUTC + tz, 24);
  const noonLocal = mod(solarNoonUTC + tz, 24);
  return {
    sunriseJD: toJulianDay(year, month, day, sunriseUTC),
    sunsetJD: toJulianDay(year, month, day, sunsetUTC),
    sunriseLocal,
    sunsetLocal,
    noonLocal,
    dayLenHrs: halfDayHrs * 2,
    sunriseStr: fmtHr(sunriseLocal),
    sunsetStr: fmtHr(sunsetLocal),
  };
}

// Determine Tamil/Sidereal Solar Month (0=Chithirai..11=Panguni) and exact Day (1..32)
// Uses classical Tamil Aparahna/Sunset Sankranti rule: if Sankranti happens before sunset, that day is Day 1.
function computeSolarMonthDay(year, month, day, region) {
  const ayan = region.ayanamsha || 'lahiri';
  const sunRashiAtCutoff = (y, m, d) => {
    const st = computeLocalSunTimes(y, m, d, region.lat, region.lon, region.tz);
    const raw = rawSiderealLongitudes(st.sunsetJD + 2.5 / 24, ayan);
    return Math.floor(raw[0].lon / 30);
  };

  const curRashi = sunRashiAtCutoff(year, month, day);
  let solarDay = 1;
  const dt = new Date(Date.UTC(year, month - 1, day));
  for (let back = 1; back <= 32; back++) {
    dt.setUTCDate(dt.getUTCDate() - 1);
    const prevR = sunRashiAtCutoff(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    if (prevR === curRashi) solarDay++;
    else break;
  }

  // Samvatsara year starts at Chithirai 1 (mid-April)
  const tamilGregStartYear = month < 4 || (month === 4 && curRashi === 11) ? year - 1 : year;
  const samIdx = mod(tamilGregStartYear - 1987, 60);
  const [samEn, samTa] = SAMVATSARAS[samIdx];

  return {
    solarMonthIdx: curRashi,
    solarMonth: SOLAR_MONTHS[curRashi],
    solarDay,
    samvatsaraEn: samEn,
    samvatsaraTa: samTa,
  };
}

function getKaranaName(tithiPhaseDeg) {
  const halfTithi = Math.floor(tithiPhaseDeg / 6); // 0..59
  if (halfTithi === 0) return 'Kimstughna';
  if (halfTithi === 57) return 'Shakuni';
  if (halfTithi === 58) return 'Chatushpada';
  if (halfTithi === 59) return 'Naga';
  return KARANAS_MOVABLE[(halfTithi - 1) % 7];
}

// Compute complete single-day Panchangam record (used by Monthly Calendar & Daily Tear-Off Bento Sheet)
export function computeDailyPanchangam(year, month, day, regionId = 'in_south') {
  const region = REGIONAL_PRESETS.find((r) => r.id === regionId) || REGIONAL_PRESETS[0];
  const ayan = region.ayanamsha || 'lahiri';
  const sun = computeLocalSunTimes(year, month, day, region.lat, region.lon, region.tz);
  const raw = rawSiderealLongitudes(sun.sunriseJD, ayan);
  const sunLon = raw[0].lon;
  const moonLon = raw[1].lon;
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  const phaseDeg = mod(moonLon - sunLon, 360);
  const tithiNum = Math.floor(phaseDeg / 12) + 1; // 1..30
  const paksha = tithiNum <= 15 ? 'Shukla' : 'Krishna';
  const moonRashi = Math.floor(moonLon / 30);
  const moonNak = Math.floor(moonLon / (360 / 27));
  const yogaIdx = Math.floor(mod(sunLon + moonLon, 360) / (360 / 27));
  const karana = getKaranaName(phaseDeg);
  const chandraRashi = mod(moonRashi - 7, 12);
  const chandraNaks = RASHI_NAK_BANDS.filter((b) => b.rashi === chandraRashi).map((b) => b.nakshatra);

  // Amirthathi Yoga (Siddha / Amirtha / Marana)
  let amirthathiYoga = 'Siddha';
  let amirthathiTone = 'good';
  if (MARANA_NAKS[dow].has(moonNak)) {
    amirthathiYoga = 'Marana';
    amirthathiTone = 'accent';
  } else if (AMIRTHA_NAKS[dow].has(moonNak)) {
    amirthathiYoga = 'Amirtha';
    amirthathiTone = 'good';
  }

  // Dynamically scale Rahu Kalam, Yamagandam, Kuligai to exact local Sunrise -> Sunset eighth-day slots
  const seg = sun.dayLenHrs / 8;
  const slotRange = (slot1) => fmtRange(sun.sunriseLocal + (slot1 - 1) * seg, sun.sunriseLocal + slot1 * seg);
  const rahuKalam = slotRange(RAHU_SLOT[dow]);
  const yamagandam = slotRange(YAMA_SLOT[dow]);
  const kuligai = slotRange(KULI_SLOT[dow]);
  const abhijit = fmtRange(sun.noonLocal - 0.4, sun.noonLocal + 0.4);

  // 8-Slot Day & Night Gowri Panchangam scaled cleanly from Sunrise/Sunset
  const nightSeg = (24 - sun.dayLenHrs) / 8;
  const gowriDay = Array.from({length: 8}, (_, i) => {
    const g = GOWRI_TYPES[(GOWRI_DAY_START[dow] + i) % 8];
    return {...g, range: fmtRange(sun.sunriseLocal + i * seg, sun.sunriseLocal + (i + 1) * seg)};
  });
  const gowriNight = Array.from({length: 8}, (_, i) => {
    const g = GOWRI_TYPES[(GOWRI_NIGHT_START[dow] + i) % 8];
    return {...g, range: fmtRange(sun.sunsetLocal + i * nightSeg, sun.sunsetLocal + (i + 1) * nightSeg)};
  });

  // Solar / Tamil Month & Day
  const solar = computeSolarMonthDay(year, month, day, region);

  // Special Vrata / Observance Tags
  const markers = [];
  if (tithiNum === 15) markers.push({id: 'purnima', en: 'Purnima', ta: 'பௌர்ணமி', glyph: '●', tone: 'gold'});
  if (tithiNum === 30) markers.push({id: 'amavasya', en: 'Amavasya', ta: 'அமாவாசை', glyph: '○', tone: 'violet'});
  if (tithiNum === 11 || tithiNum === 26) markers.push({id: 'ekadashi', en: 'Ekadashi', ta: 'ஏகாதசி', glyph: '✦', tone: 'good'});
  if (tithiNum === 13 || tithiNum === 28) markers.push({id: 'pradosham', en: 'Pradosham', ta: 'பிரதோஷம்', glyph: '☽', tone: 'blue'});
  if (tithiNum === 19) markers.push({id: 'sankatahara', en: 'Sankatahara', ta: 'சங்கடஹர சதுர்த்தி', glyph: '◈', tone: 'accent'});
  if (tithiNum === 6 || tithiNum === 21) markers.push({id: 'shashthi', en: 'Shashthi', ta: 'சஷ்டி', glyph: '◇', tone: 'blue'});
  if (tithiNum === 29) markers.push({id: 'shivaratri', en: 'Shivaratri', ta: 'மாத சிவராத்திரி', glyph: '☾', tone: 'violet'});
  if (tithiNum === 8 || tithiNum === 23) markers.push({id: 'ashtami', en: 'Ashtami', ta: 'அஷ்டமி', glyph: '△', tone: 'mute'});
  if (moonNak === 2) markers.push({id: 'krittika', en: 'Krittika', ta: 'கிருத்திகை', glyph: '☀', tone: 'gold'});
  if (moonNak === 21) markers.push({id: 'thiruvonam', en: 'Thiruvonam', ta: 'திருவோணம்', glyph: '★', tone: 'good'});
  if (solar.solarDay === 1) markers.push({id: 'sankranti', en: `${solar.solarMonth.en} 1`, ta: `${solar.solarMonth.ta} 1`, glyph: '☼', tone: 'accent'});

  const isSubhaMuhurtham =
    amirthathiYoga !== 'Marana' &&
    MUHURTHA_NAKS.has(moonNak) &&
    !AVOID_MUHURTHA_TITHIS.has(tithiNum) &&
    dow !== 2 &&
    dow !== 6;
  if (isSubhaMuhurtham) {
    markers.push({id: 'muhurtham', en: 'Subha Muhurtham', ta: 'சுப முகூர்த்தம்', glyph: '❖', tone: 'good'});
  }

  return {
    year,
    month,
    day,
    dow,
    region,
    sun,
    solar,
    tithiNum,
    paksha,
    moonRashi,
    moonNak,
    yogaName: NITYA_YOGAS[yogaIdx],
    karana,
    amirthathiYoga,
    amirthathiTone,
    chandraRashi,
    chandraNaks,
    rahuKalam,
    yamagandam,
    kuligai,
    abhijit,
    nallaNeram: NALLA_NERAM[dow],
    gowriNallaNeram: GOWRI_NALLA_NERAM[dow],
    gowriDay,
    gowriNight,
    shoolam: SHOOLAM[dow],
    markers,
    isSubhaMuhurtham,
  };
}

// Compute complete Monthly Collective Tamil/Vedic Panchangam + 12-Rashi Chandrashtama Date Map
export function computeMonthlyPanchangam(year, month, regionId = 'in_south') {
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = [];
  const chandrashtamaByRashi = Array.from({length: 12}, () => []);
  const solarMonthsSet = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const rec = computeDailyPanchangam(year, month, d, regionId);
    days.push(rec);
    chandrashtamaByRashi[rec.chandraRashi].push(d);
    if (!solarMonthsSet.some((s) => s.i === rec.solar.solarMonthIdx)) {
      solarMonthsSet.push(rec.solar.solarMonth);
    }
  }

  const samvatsaraEn = days[0].solar.samvatsaraEn;
  const samvatsaraTa = days[0].solar.samvatsaraTa;

  return {
    year,
    month,
    firstDow,
    daysInMonth,
    region: days[0].region,
    solarMonths: solarMonthsSet,
    samvatsaraEn,
    samvatsaraTa,
    days,
    chandrashtamaByRashi,
  };
}
