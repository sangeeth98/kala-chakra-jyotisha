// Generic Collective Jyotisha Matrix Engine (Non-Individual / Population-Wide Gochara Analysis)
// Computes deterministic sky-weather across:
//   - 36 exact Rashi × Nakshatra-Pada cohorts (12 Rashis × 3 star bands each = 108 Padas)
//   - 108 Rashi × Active Vimshottari Mahadasha combinations (12 Rashis × 9 Dasha Lords)
//   - 27 Nakshatras × 5 Purushartha Life Dimensions (Artha, Dharma, Kama, Moksha, Vitality)
//   - Local astronomical Sunrise (Udaya Panchanga) & Regional Almanac comparisons across global zones

import {
  clamp,
  D2R,
  fromJulianDay,
  GRAHAS,
  mod,
  NAKSHATRAS,
  R2D,
  RASHIS,
  rawSiderealLongitudes,
  TARABALA_INFO,
  toJulianDay,
  VIMSHOTTARI_ORDER,
} from './ephemeris.js';

export const REGIONAL_PRESETS = [
  {
    id: 'in_south',
    label: 'South India (IST · Amanta)',
    short: 'South India',
    lat: 13.0827,
    lon: 80.2707,
    tz: 5.5,
    ayanamsha: 'lahiri',
    lunarMode: 'Amanta',
    tradition: 'Thirukanitha / Lahiri · Sunrise Udaya Nakshatra',
  },
  {
    id: 'in_north',
    label: 'North & Central India (IST · Purnimanta)',
    short: 'North India',
    lat: 28.6139,
    lon: 77.2090,
    tz: 5.5,
    ayanamsha: 'lahiri',
    lunarMode: 'Purnimanta',
    tradition: 'Chitrapaksha / Lahiri · Purnimanta Panchang',
  },
  {
    id: 'in_raman',
    label: 'South India · B.V. Raman Ayanamsha',
    short: 'B.V. Raman',
    lat: 11.0168,
    lon: 76.9558,
    tz: 5.5,
    ayanamsha: 'raman',
    lunarMode: 'Amanta',
    tradition: 'B.V. Raman (~1°24′ shift vs Lahiri)',
  },
  {
    id: 'middle_east',
    label: 'Middle East / Gulf (GST · UTC+4)',
    short: 'Middle East',
    lat: 25.2048,
    lon: 55.2708,
    tz: 4.0,
    ayanamsha: 'lahiri',
    lunarMode: 'Amanta',
    tradition: 'Dubai / Riyadh Local Sunrise Panchanga',
  },
  {
    id: 'europe',
    label: 'Europe & UK (UTC+0 / GMT)',
    short: 'Europe / UK',
    lat: 51.5074,
    lon: -0.1278,
    tz: 0.0,
    ayanamsha: 'lahiri',
    lunarMode: 'Amanta',
    tradition: 'London / Western Europe Local Sunrise',
  },
  {
    id: 'americas_east',
    label: 'Americas East (EST · UTC-5)',
    short: 'Americas East',
    lat: 40.7128,
    lon: -74.0060,
    tz: -5.0,
    ayanamsha: 'lahiri',
    lunarMode: 'Amanta',
    tradition: 'New York / Toronto Local Sunrise',
  },
  {
    id: 'americas_west',
    label: 'Americas West (PST · UTC-8)',
    short: 'Americas West',
    lat: 37.7749,
    lon: -122.4194,
    tz: -8.0,
    ayanamsha: 'lahiri',
    lunarMode: 'Amanta',
    tradition: 'San Francisco / Pacific Local Sunrise',
  },
  {
    id: 'east_asia',
    label: 'East Asia (JST · UTC+9)',
    short: 'East Asia',
    lat: 35.6762,
    lon: 139.6503,
    tz: 9.0,
    ayanamsha: 'lahiri',
    lunarMode: 'Amanta',
    tradition: 'Tokyo / Sukuyōdō Local Sunrise',
  },
  {
    id: 'oceania',
    label: 'Australia / Oceania (AEST · UTC+10)',
    short: 'Oceania',
    lat: -33.8688,
    lon: 151.2093,
    tz: 10.0,
    ayanamsha: 'lahiri',
    lunarMode: 'Amanta',
    tradition: 'Sydney / Melbourne Local Sunrise',
  },
];

// Build the exact 36 Rashi × Nakshatra-Pada bands (12 Rashis × 3 Nakshatra cohorts each = 108 Padas)
export const RASHI_NAK_BANDS = (() => {
  const list = [];
  for (let r = 0; r < 12; r++) {
    const map = new Map();
    for (let k = 0; k < 9; k++) {
      const pIdx = r * 9 + k;
      const nak = Math.floor(pIdx / 4);
      const pada = (pIdx % 4) + 1;
      if (!map.has(nak)) map.set(nak, []);
      map.get(nak).push(pada);
    }
    for (const [nak, padas] of map.entries()) {
      const pStart = padas[0];
      const pEnd = padas[padas.length - 1];
      list.push({
        id: `${r}-${nak}`,
        rashi: r,
        nakshatra: nak,
        padas,
        padaSpan: pStart === pEnd ? `P${pStart}` : `P${pStart}–${pEnd}`,
        fullStar: padas.length === 4,
        birthLord: NAKSHATRAS[nak].lord,
      });
    }
  }
  return list;
})();

// Accurate local astronomical Sunrise JD for a given calendar date and geographic coordinates
export function computeLocalSunriseJD(year, month, day, lat, lon, tz) {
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
  // Equation of time in hours
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * R2D;
  let eotDeg = L - mod(ra, 360);
  if (eotDeg > 180) eotDeg -= 360;
  if (eotDeg < -180) eotDeg += 360;
  const solarNoonUTC = 12 - lon / 15 - eotDeg / 15;
  const sunriseUTC = solarNoonUTC - halfDayHrs;
  const localSunriseHr = mod(sunriseUTC + tz, 24);
  return {
    jd: toJulianDay(year, month, day, sunriseUTC),
    localTimeStr: `${String(Math.floor(localSunriseHr)).padStart(2, '0')}:${String(Math.round((localSunriseHr % 1) * 60) % 60).padStart(2, '0')}`,
  };
}

// Classical Parashari Gochara transit quality from Janma Rashi (1..12) for each of the 9 Grahas
// Returns signed resonance (-1.0 to +1.0)
function gocharaHouseEffect(grahaIdx, houseFromMoon) {
  const h = houseFromMoon;
  switch (grahaIdx) {
    case 0: // Surya: favorable 3, 6, 10, 11; strained 1, 8, 12
      if ([3, 6, 10, 11].includes(h)) return 0.78;
      if ([8, 12].includes(h)) return -0.58;
      if (h === 1 || h === 4 || h === 7) return -0.22;
      return 0.14;
    case 1: // Chandra: favorable 1, 3, 6, 7, 10, 11; Chandrashtama (8th) sharp caution
      if (h === 8) return -1.0;
      if ([1, 3, 6, 7, 10, 11].includes(h)) return 0.72;
      if ([4, 12].includes(h)) return -0.35;
      return 0.08;
    case 2: // Mangala: strong Upachaya 3, 6, 11; strained 1, 4, 7, 8, 12
      if ([3, 6, 11].includes(h)) return 0.82;
      if (h === 8 || h === 12) return -0.68;
      if (h === 1 || h === 4 || h === 7) return -0.40;
      return 0.06;
    case 3: // Budha: favorable 2, 4, 6, 8, 10, 11
      if ([2, 4, 6, 10, 11].includes(h)) return 0.70;
      if (h === 8) return 0.25;
      if (h === 12 || h === 3) return -0.32;
      return 0.05;
    case 4: // Guru: classical gold houses 2, 5, 7, 9, 11; testing 3, 8, 12
      if ([2, 5, 7, 9, 11].includes(h)) return 0.94;
      if (h === 8 || h === 12) return -0.52;
      if (h === 3 || h === 6) return -0.26;
      return 0.18;
    case 5: // Shukra: broadly supportive except 6, 7, 10
      if ([1, 2, 3, 4, 5, 9, 11, 12].includes(h)) return 0.68;
      if (h === 6 || h === 7) return -0.42;
      if (h === 10) return -0.25;
      return 0.15;
    case 6: // Shani: Upachaya 3, 6, 11 peak mastery; Sade Sati (12, 1, 2) & Ashtama (8) & Kantaka (4) heavy tests
      if ([3, 6, 11].includes(h)) return 0.90;
      if (h === 8) return -0.95; // Ashtama Shani
      if (h === 1) return -0.82; // Peak Sade Sati (Janma Shani)
      if (h === 12) return -0.64; // Rising Sade Sati
      if (h === 2) return -0.48; // Setting Sade Sati
      if (h === 4) return -0.58; // Ardhashtama / Kantaka Shani
      return 0.06;
    case 7: // Rahu: Upachaya 3, 6, 11 breakthroughs; 1, 7, 8, 12 turbulence
      if ([3, 6, 11].includes(h)) return 0.76;
      if (h === 1 || h === 8) return -0.62;
      if (h === 7 || h === 12) return -0.40;
      return -0.06;
    case 8: // Ketu: 3, 6, 11 sharp clarity; 9 spiritual; 1, 7, 8 detachment friction
      if ([3, 6, 11].includes(h)) return 0.66;
      if (h === 9) return 0.35;
      if (h === 1 || h === 8) return -0.48;
      return -0.08;
    default:
      return 0;
  }
}

// Planet sky dignity modifier (exalted/own sign strengthens a Dasha lord; debilitated/retrograde requires patience)
function skyDignityFactor(grahaIdx, rashi, retro) {
  const g = GRAHAS[grahaIdx];
  let modVal = 0;
  if (rashi === g.exaltRashi) modVal += 0.24;
  else if (g.ownRashis.includes(rashi)) modVal += 0.16;
  else if (rashi === g.debilRashi) modVal -= 0.24;
  if (retro && grahaIdx < 7) modVal -= 0.08;
  return modVal;
}

function buildPeriodSamples(anchorDate, period, region) {
  const {year, month, day} = anchorDate;
  const baseSunrise = computeLocalSunriseJD(year, month, day, region.lat, region.lon, region.tz);
  const samples = [];

  if (period === 'day') {
    samples.push({jd: baseSunrise.jd, weight: 1, dateLabel: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`});
  } else if (period === 'week') {
    for (let i = 0; i < 7; i++) {
      const jd = baseSunrise.jd + i;
      const c = fromJulianDay(jd, region.tz);
      samples.push({jd, weight: 1 / 7, dateLabel: c.displayDate});
    }
  } else if (period === 'month') {
    const dim = new Date(year, month, 0).getDate();
    const firstSunrise = computeLocalSunriseJD(year, month, 1, region.lat, region.lon, region.tz);
    const step = dim / 15;
    for (let i = 0; i < 15; i++) {
      const jd = firstSunrise.jd + i * step;
      const c = fromJulianDay(jd, region.tz);
      samples.push({jd, weight: 1 / 15, dateLabel: c.displayDate});
    }
  } else {
    // 'year': 24 semi-monthly sunrise samples across the calendar year
    const jan1 = computeLocalSunriseJD(year, 1, 1, region.lat, region.lon, region.tz);
    for (let i = 0; i < 24; i++) {
      const jd = jan1.jd + i * (365.25 / 24);
      const c = fromJulianDay(jd, region.tz);
      samples.push({jd, weight: 1 / 24, dateLabel: c.monthYear});
    }
  }

  return {baseSunrise, samples};
}

// Compute full Collective Matrix for any period ('day'|'week'|'month'|'year'), anchor date, and region
export function computeCollectiveMatrix({year, month, day, period = 'day', regionId = 'in_south', customRegion = null} = {}) {
  const region =
    regionId === 'custom' && customRegion
      ? {
          id: 'custom',
          label: customRegion.label || customRegion.name || 'Custom Region',
          short: (customRegion.name || 'Custom').split(',')[0],
          lat: Number(customRegion.lat) || 13.08,
          lon: Number(customRegion.lon) || 80.27,
          tz: Number.isFinite(Number(customRegion.tz)) ? Number(customRegion.tz) : 5.5,
          ayanamsha: customRegion.ayanamsha || 'lahiri',
          lunarMode: 'Amanta',
          tradition: 'Profile / Custom Coordinates Local Sunrise',
        }
      : REGIONAL_PRESETS.find((r) => r.id === regionId) || REGIONAL_PRESETS[0];

  const {baseSunrise, samples} = buildPeriodSamples({year, month, day}, period, region);
  const ayan = region.ayanamsha || 'lahiri';

  // Evaluate sidereal positions for every sample in the period
  const sampleSkies = samples.map((s) => {
    const raw = rawSiderealLongitudes(s.jd, ayan);
    const rashis = raw.map((p) => Math.floor(p.lon / 30));
    const naks = raw.map((p) => Math.floor(p.lon / (360 / 27)));
    const elong = mod(raw[1].lon - raw[0].lon, 360);
    const tithiNum = Math.floor(elong / 12) + 1;
    return {
      ...s,
      raw,
      rashis,
      naks,
      tithiNum,
      paksha: tithiNum <= 15 ? 'Shukla' : 'Krishna',
    };
  });

  // Primary anchor sky snapshot (at local Sunrise on anchor date)
  const anchorRaw = rawSiderealLongitudes(baseSunrise.jd, ayan);
  const anchorSky = {
    jd: baseSunrise.jd,
    sunriseLocal: baseSunrise.localTimeStr,
    cal: fromJulianDay(baseSunrise.jd, region.tz),
    grahas: anchorRaw.map((p, i) => ({
      i,
      lon: p.lon,
      retro: p.retro,
      rashi: Math.floor(p.lon / 30),
      degInRashi: mod(p.lon, 30),
      nakshatra: Math.floor(p.lon / (360 / 27)),
      pada: (Math.floor(p.lon / (360 / 108)) % 4) + 1,
    })),
  };
  const anchorElong = mod(anchorRaw[1].lon - anchorRaw[0].lon, 360);
  anchorSky.tithiNum = Math.floor(anchorElong / 12) + 1;
  anchorSky.paksha = anchorSky.tithiNum <= 15 ? 'Shukla' : 'Krishna';
  anchorSky.moonRashi = anchorSky.grahas[1].rashi;
  anchorSky.moonNak = anchorSky.grahas[1].nakshatra;
  anchorSky.chandrashtamaRashi = mod(anchorSky.moonRashi - 7, 12); // Moon is in 8th FROM this Janma Rashi!

  // Weight balance between fast lunar cycles vs slow karmic giants depending on period horizon
  const lunarW = period === 'day' ? 1.0 : period === 'week' ? 0.85 : period === 'month' ? 0.55 : 0.25;
  const fastW = period === 'day' ? 0.65 : period === 'week' ? 0.78 : period === 'month' ? 0.90 : 0.55;
  const slowW = period === 'day' ? 0.55 : period === 'week' ? 0.65 : period === 'month' ? 0.85 : 1.15;

  // 1. Evaluate all 12 Rashis (base Gochara + 9 Active Mahadasha matrix per Rashi!)
  const rashiData = Array.from({length: 12}, (_, r) => {
    let artha = 0, dharma = 0, kama = 0, moksha = 0, vitality = 0;
    let chandrashtamaFrac = 0;
    const chandrashtamaDates = [];
    const dashaEff = new Float64Array(9);

    for (const sk of sampleSkies) {
      const h = sk.rashis.map((tr) => mod(tr - r, 12) + 1); // house 1..12 from Janma Rashi r
      const e = sk.rashis.map((tr, gIdx) => gocharaHouseEffect(gIdx, h[gIdx]) + skyDignityFactor(gIdx, tr, sk.raw[gIdx].retro) * 0.4);

      if (h[1] === 8) {
        chandrashtamaFrac += sk.weight;
        if (chandrashtamaDates.length < 3) chandrashtamaDates.push(sk.dateLabel);
      }

      // 5 Purushartha dimensions from classical Gochara significators
      const sArtha = 62 + (e[4] * 14 + e[6] * 13 + e[7] * 6) * slowW + (e[3] * 10 + e[0] * 9) * fastW + e[1] * 6 * lunarW;
      const sDharma = 63 + (e[4] * 16 + e[8] * 8 + e[6] * 6) * slowW + (e[0] * 10 + e[3] * 6) * fastW + e[1] * 6 * lunarW;
      const sKama = 62 + (e[4] * 10 + e[6] * 6 + e[7] * 5) * slowW + (e[5] * 16 + e[2] * 7) * fastW + e[1] * 10 * lunarW;
      const sMoksha = 62 + (e[6] * 13 + e[4] * 10 + e[8] * 8 + e[7] * 7) * slowW + e[5] * 5 * fastW + e[1] * 14 * lunarW;
      const sVitality = 63 + (e[6] * 11 + e[4] * 7) * slowW + (e[0] * 13 + e[2] * 13) * fastW + e[1] * 9 * lunarW;

      artha += sArtha * sk.weight;
      dharma += sDharma * sk.weight;
      kama += sKama * sk.weight;
      moksha += sMoksha * sk.weight;
      vitality += sVitality * sk.weight;

      for (let lord = 0; lord < 9; lord++) {
        // Active Mahadasha Lord resonance = its own Gochara from Rashi r + Guru/Shani backdrop
        const lordScore = 62 + e[lord] * 24 + (e[4] * 7 + e[6] * 6) * slowW + e[1] * 6 * lunarW;
        dashaEff[lord] += lordScore * sk.weight;
      }
    }

    // Slow-planet structural tags at anchor date (Sade Sati, Ashtama Shani, Kantaka Shani, Guru Blessing)
    const shaniH = mod(anchorSky.grahas[6].rashi - r, 12) + 1;
    const guruH = mod(anchorSky.grahas[4].rashi - r, 12) + 1;
    const rahuH = mod(anchorSky.grahas[7].rashi - r, 12) + 1;

    const tags = [];
    if (chandrashtamaFrac > 0.01) {
      tags.push({
        id: 'chandrashtama',
        tone: 'accent',
        label: period === 'day' ? 'Chandrashtama' : `Chandrashtama (${chandrashtamaDates[0] || ''})`,
        severity: period === 'day' ? 3 : 2,
      });
    }
    if (shaniH === 12) tags.push({id: 'sade_rising', tone: 'violet', label: 'Sade Sati · Rising', severity: 2});
    else if (shaniH === 1) tags.push({id: 'sade_peak', tone: 'accent', label: 'Sade Sati · Peak', severity: 3});
    else if (shaniH === 2) tags.push({id: 'sade_setting', tone: 'gold', label: 'Sade Sati · Setting', severity: 1});
    else if (shaniH === 8) tags.push({id: 'ashtama_shani', tone: 'accent', label: 'Ashtama Shani (8th)', severity: 3});
    else if (shaniH === 4) tags.push({id: 'kantaka_shani', tone: 'gold', label: 'Kantaka Shani (4th)', severity: 2});
    else if ([3, 6, 11].includes(shaniH)) tags.push({id: 'upachaya_shani', tone: 'good', label: `Upachaya Shani (H${shaniH})`, severity: -2});

    if ([2, 5, 7, 9, 11].includes(guruH)) {
      tags.push({id: 'guru_blessing', tone: 'good', label: `Guru Blessing (H${guruH})`, severity: -2});
    } else if (guruH === 8 || guruH === 12) {
      tags.push({id: 'guru_test', tone: 'gold', label: `Guru Introspective (H${guruH})`, severity: 1});
    }
    if ([3, 6, 11].includes(rahuH)) {
      tags.push({id: 'rahu_surge', tone: 'blue', label: `Rahu Surge (H${rahuH})`, severity: -1});
    } else if (rahuH === 1 || rahuH === 8) {
      tags.push({id: 'rahu_alert', tone: 'gold', label: `Rahu Intensity (H${rahuH})`, severity: 1});
    }

    const dashas = Array.from({length: 9}, (_, lord) => {
      const score = Math.round(clamp(dashaEff[lord], 22, 97));
      const lordHouse = mod(anchorSky.grahas[lord].rashi - r, 12) + 1;
      const tier = score >= 76 ? 'peak' : score <= 53 ? 'care' : 'steady';
      return {lord, score, lordHouse, tier};
    });

    const rDims = {
      artha: Math.round(clamp(artha, 20, 96)),
      dharma: Math.round(clamp(dharma, 20, 96)),
      kama: Math.round(clamp(kama, 20, 96)),
      moksha: Math.round(clamp(moksha, 20, 96)),
      vitality: Math.round(clamp(vitality, 20, 96)),
    };
    const score = Math.round((rDims.artha + rDims.dharma + rDims.kama + rDims.moksha + rDims.vitality) / 5);

    return {
      rashi: r,
      score,
      dims: rDims,
      shaniH,
      guruH,
      rahuH,
      chandrashtamaFrac,
      chandrashtamaDates,
      tags,
      dashas,
    };
  });

  // 2. Evaluate all 36 Rashi × Nakshatra-Pada combos (combining Rashi Gochara + Nakshatra Tarabala + Birth-Lord Dasha ladder!)
  const combos = RASHI_NAK_BANDS.map((band) => {
    const rd = rashiData[band.rashi];
    let goodTaraFrac = 0;
    let cautionTaraFrac = 0;
    let taraBoost = 0;
    let taraArtha = 0, taraDharma = 0, taraKama = 0, taraMoksha = 0, taraVitality = 0;

    for (const sk of sampleSkies) {
      const tIdx = mod(sk.naks[1] - band.nakshatra, 9);
      const tInfo = TARABALA_INFO[tIdx];
      if (tInfo.quality === 'good') {
        goodTaraFrac += sk.weight;
        taraBoost += (tIdx === 8 || tIdx === 5 ? 11 : 8) * sk.weight;
      } else if (tInfo.quality === 'caution') {
        cautionTaraFrac += sk.weight;
        taraBoost -= (tIdx === 6 ? 12 : 9) * sk.weight;
      } else {
        taraBoost -= 1 * sk.weight;
      }
      // Tara-specific dimension signatures:
      // Sampat(2)->Artha, Sadhaka(6)->Artha/Dharma, Kshema(4)->Moksha/Vitality, Mitra/Parama(8,9)->Kama/Dharma, Vadha(7)->Vitality/Moksha caution
      if (tIdx === 1) taraArtha += 8 * sk.weight;
      if (tIdx === 5) { taraArtha += 7 * sk.weight; taraDharma += 7 * sk.weight; }
      if (tIdx === 3) { taraMoksha += 8 * sk.weight; taraVitality += 6 * sk.weight; }
      if (tIdx === 7 || tIdx === 8) { taraKama += 8 * sk.weight; taraDharma += 6 * sk.weight; }
      if (tIdx === 2 || tIdx === 4) { taraArtha -= 6 * sk.weight; taraKama -= 5 * sk.weight; }
      if (tIdx === 6) { taraVitality -= 9 * sk.weight; taraMoksha -= 8 * sk.weight; }
    }

    const anchorTaraIdx = mod(anchorSky.moonNak - band.nakshatra, 9);
    const anchorTara = TARABALA_INFO[anchorTaraIdx];

    // Also factor the Nakshatra's ruling Birth Dasha Lord current sky support (gentle cohort resonance)
    const rulerDasha = rd.dashas[band.birthLord];
    const rulerShift = (rulerDasha.score - 62) * 0.16;

    const dims = {
      artha: Math.round(clamp(rd.dims.artha + (taraBoost * 0.65 + taraArtha) * lunarW + rulerShift, 18, 97)),
      dharma: Math.round(clamp(rd.dims.dharma + (taraBoost * 0.60 + taraDharma) * lunarW + rulerShift, 18, 97)),
      kama: Math.round(clamp(rd.dims.kama + (taraBoost * 0.70 + taraKama) * lunarW + rulerShift, 18, 97)),
      moksha: Math.round(clamp(rd.dims.moksha + (taraBoost * 0.78 + taraMoksha) * lunarW + rulerShift, 18, 97)),
      vitality: Math.round(clamp(rd.dims.vitality + (taraBoost * 0.72 + taraVitality) * lunarW + rulerShift, 18, 97)),
    };
    const composite = Math.round((dims.artha + dims.dharma + dims.kama + dims.moksha + dims.vitality) / 5);

    const dimEntries = Object.entries(dims).sort((a, b) => b[1] - a[1]);
    const focusDim = dimEntries[0][0];
    const careDim = dimEntries[dimEntries.length - 1][0];

    // Natural Vimshottari Dasha Pattern Ladder starting from this Nakshatra's Birth Lord!
    const seedPos = VIMSHOTTARI_ORDER.indexOf(band.birthLord);
    const dashaPattern = Array.from({length: 9}, (_, step) => {
      const lord = VIMSHOTTARI_ORDER[(seedPos + step) % 9];
      const dObj = rd.dashas[lord];
      return {
        step,
        lord,
        years: GRAHAS[lord].dashaYears,
        score: dObj.score,
        lordHouse: dObj.lordHouse,
        tier: dObj.tier,
      };
    });

    const peakDashas = [...dashaPattern].sort((a, b) => b.score - a.score).slice(0, 2);
    const careDashas = [...dashaPattern].sort((a, b) => a.score - b.score).slice(0, 2);

    const tags = [...rd.tags];
    if (period === 'day') {
      if (anchorTara.quality === 'caution') {
        tags.unshift({id: `tara_${anchorTara.num}`, tone: anchorTara.num === 7 ? 'accent' : 'gold', label: `${anchorTara.name} Tara`, taraNum: anchorTara.num, severity: anchorTara.num === 7 ? 3 : 2});
      } else if (anchorTara.num === 6 || anchorTara.num === 9 || anchorTara.num === 2) {
        tags.unshift({id: `tara_${anchorTara.num}`, tone: 'good', label: `${anchorTara.name} Tara`, taraNum: anchorTara.num, severity: -2});
      }
    } else if (goodTaraFrac >= 0.62) {
      tags.unshift({id: 'tara_strong', tone: 'good', label: `${Math.round(goodTaraFrac * 100)}% Favorable Stars`, severity: -1});
    } else if (cautionTaraFrac >= 0.45) {
      tags.unshift({id: 'tara_caution', tone: 'gold', label: `${Math.round(cautionTaraFrac * 100)}% Caution Stars`, severity: 1});
    }

    const carePressure =
      (100 - composite) +
      (rd.chandrashtamaFrac > 0.01 ? (period === 'day' ? 28 : 14) : 0) +
      (period === 'day' && anchorTara.num === 7 ? 18 : period === 'day' && anchorTara.quality === 'caution' ? 10 : 0) +
      (rd.shaniH === 8 || rd.shaniH === 1 ? 14 : rd.shaniH === 12 || rd.shaniH === 4 ? 8 : 0);

    const status =
      composite <= 52 || (period === 'day' && rd.chandrashtamaFrac > 0.5) || (period === 'day' && anchorTara.num === 7 && composite < 62)
        ? 'care'
        : composite >= 73
        ? 'peak'
        : 'steady';

    return {
      ...band,
      composite,
      dims,
      focusDim,
      careDim,
      status,
      carePressure: Math.round(carePressure),
      anchorTara,
      goodTaraPct: Math.round(goodTaraFrac * 100),
      cautionTaraPct: Math.round(cautionTaraFrac * 100),
      chandrashtamaFrac: rd.chandrashtamaFrac,
      chandrashtamaDates: rd.chandrashtamaDates,
      shaniH: rd.shaniH,
      guruH: rd.guruH,
      rahuH: rd.rahuH,
      tags,
      dashaPattern,
      peakDashas,
      careDashas,
    };
  });

  // 3. Aggregate 27-Nakshatra Board (averaging bridging Nakshatras across their 1 or 2 Rashis)
  const nakshatraBoard = Array.from({length: 27}, (_, nakIdx) => {
    const parts = combos.filter((c) => c.nakshatra === nakIdx);
    const totalPadas = parts.reduce((acc, p) => acc + p.padas.length, 0) || 4;
    const avgDim = (k) => Math.round(parts.reduce((acc, p) => acc + p.dims[k] * p.padas.length, 0) / totalPadas);
    const dims = {
      artha: avgDim('artha'),
      dharma: avgDim('dharma'),
      kama: avgDim('kama'),
      moksha: avgDim('moksha'),
      vitality: avgDim('vitality'),
    };
    const composite = Math.round((dims.artha + dims.dharma + dims.kama + dims.moksha + dims.vitality) / 5);
    const sortedD = Object.entries(dims).sort((a, b) => b[1] - a[1]);
    return {
      nakshatra: nakIdx,
      birthLord: NAKSHATRAS[nakIdx].lord,
      rashis: parts.map((p) => p.rashi),
      primaryComboId: parts.sort((a, b) => b.padas.length - a.padas.length)[0].id,
      dims,
      composite,
      focusDim: sortedD[0][0],
      careDim: sortedD[sortedD.length - 1][0],
      anchorTara: parts[0].anchorTara,
      goodTaraPct: parts[0].goodTaraPct,
      hasChandrashtama: parts.some((p) => p.chandrashtamaFrac > 0.01),
    };
  });

  // 4. Ranked Care Radar ("Who to Take Care of") & Peak Tailwind Radar
  const careWatch = [...combos]
    .sort((a, b) => b.carePressure - a.carePressure || a.composite - b.composite)
    .slice(0, 6);
  const peakFlow = [...combos]
    .sort((a, b) => b.composite - a.composite || a.carePressure - b.carePressure)
    .slice(0, 6);

  // 5. Global Regional Sunrise Comparison across 6 major world zones for this anchor date!
  const compareRegionIds = ['east_asia', 'in_south', 'in_raman', 'middle_east', 'europe', 'americas_west'];
  const regionalComparison = compareRegionIds.map((rid) => {
    const reg = REGIONAL_PRESETS.find((x) => x.id === rid);
    const sr = computeLocalSunriseJD(year, month, day, reg.lat, reg.lon, reg.tz);
    const raw = rawSiderealLongitudes(sr.jd, reg.ayanamsha);
    const moonR = Math.floor(raw[1].lon / 30);
    const moonN = Math.floor(raw[1].lon / (360 / 27));
    const el = mod(raw[1].lon - raw[0].lon, 360);
    const tNum = Math.floor(el / 12) + 1;
    return {
      id: reg.id,
      short: reg.short,
      tz: reg.tz,
      ayanamsha: reg.ayanamsha,
      sunriseLocal: sr.localTimeStr,
      moonRashi: moonR,
      moonNak: moonN,
      chandrashtamaRashi: mod(moonR - 7, 12),
      tithiNum: tNum,
      paksha: tNum <= 15 ? 'Shukla' : 'Krishna',
    };
  });

  const distinctNaks = new Set(regionalComparison.map((x) => x.moonNak)).size;
  const distinctChandra = new Set(regionalComparison.map((x) => x.chandrashtamaRashi)).size;
  const distinctTithis = new Set(regionalComparison.map((x) => x.tithiNum)).size;

  return {
    period,
    region,
    anchorDate: {year, month, day},
    anchorSky,
    rashiData,
    combos,
    nakshatraBoard,
    careWatch,
    peakFlow,
    regionalComparison,
    hasRegionalShift: distinctNaks > 1 || distinctChandra > 1 || distinctTithis > 1,
  };
}

// Fast on-demand trajectory curve for a single selected Rashi × Nakshatra combo:
// - Day / Week: 7-day daily curve starting at anchorDate (shows when Chandrashtama/Vadha clears!)
// - Month: 15 bi-daily samples across the month
// - Year: 12 monthly samples across the calendar year
export function computeComboTrajectory({rashi, nakshatra, anchorDate, period = 'day', region}) {
  const reg = region || REGIONAL_PRESETS[0];
  const {year, month, day} = anchorDate;
  const ayan = reg.ayanamsha || 'lahiri';
  const baseSr = computeLocalSunriseJD(year, month, day, reg.lat, reg.lon, reg.tz);
  const pts = [];

  const lunarW = period === 'year' ? 0.3 : period === 'month' ? 0.65 : 1.0;
  const fastW = period === 'year' ? 0.55 : 0.78;
  const slowW = period === 'year' ? 1.15 : 0.65;

  const evalPoint = (jd, label, isAnchor = false) => {
    const raw = rawSiderealLongitudes(jd, ayan);
    const rashis = raw.map((p) => Math.floor(p.lon / 30));
    const moonNak = Math.floor(raw[1].lon / (360 / 27));
    const h = rashis.map((tr) => mod(tr - rashi, 12) + 1);
    const e = rashis.map((tr, gIdx) => gocharaHouseEffect(gIdx, h[gIdx]) + skyDignityFactor(gIdx, tr, raw[gIdx].retro) * 0.4);
    const tIdx = mod(moonNak - nakshatra, 9);
    const tInfo = TARABALA_INFO[tIdx];
    const taraBoost = tInfo.quality === 'good' ? (tIdx === 8 || tIdx === 5 ? 11 : 8) : tInfo.quality === 'caution' ? (tIdx === 6 ? -12 : -9) : -1;

    const baseScore =
      62 +
      (e[4] * 12 + e[6] * 10 + e[7] * 4 + e[8] * 3) * slowW +
      (e[0] * 7 + e[2] * 5 + e[3] * 5 + e[5] * 6) * fastW +
      (e[1] * 10 + taraBoost * 0.72) * lunarW;

    return {
      label,
      score: Math.round(clamp(baseScore, 18, 97)),
      chandrashtama: h[1] === 8,
      taraNum: tInfo.num,
      taraQuality: tInfo.quality,
      isAnchor,
    };
  };

  if (period === 'day' || period === 'week') {
    for (let i = 0; i < 7; i++) {
      const jd = baseSr.jd + i;
      const c = fromJulianDay(jd, reg.tz);
      pts.push(evalPoint(jd, `${c.day} ${c.monthYear.slice(0, 3)}`, i === 0));
    }
  } else if (period === 'month') {
    const dim = new Date(year, month, 0).getDate();
    const firstSr = computeLocalSunriseJD(year, month, 1, reg.lat, reg.lon, reg.tz);
    const step = dim / 15;
    for (let i = 0; i < 15; i++) {
      const jd = firstSr.jd + i * step;
      const c = fromJulianDay(jd, reg.tz);
      pts.push(evalPoint(jd, `${c.day}`, Math.abs(c.day - day) <= 1));
    }
  } else {
    for (let m = 1; m <= 12; m++) {
      const sr = computeLocalSunriseJD(year, m, 15, reg.lat, reg.lon, reg.tz);
      const c = fromJulianDay(sr.jd, reg.tz);
      pts.push(evalPoint(sr.jd, c.monthYear.slice(0, 3), m === month));
    }
  }

  return pts;
}
