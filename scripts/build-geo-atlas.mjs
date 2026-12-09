// Build-time Open Geographic Atlas Compiler
// Uses open-source Natural Earth (world-atlas 110m) & country-state-city datasets to emit:
//   1. dist/assets/world-coastlines.json  (~80 KB)  — 3D globe country polygons keyed by ISO-2 code
//   2. dist/assets/world-geo-core.json    (~220 KB) — All countries + all 4,900+ states/prefectures/counties
//   3. dist/assets/geo-cities/<CC>.json   (on-demand per-country city/district shards)

import {City, Country, State} from 'country-state-city';
import fs from 'node:fs';
import path from 'node:path';
import {feature} from 'topojson-client';

const ADMIN_TERMS = {
  IN: ['State / UT', 'District / City'],
  JP: ['Prefecture', 'City / Ward'],
  US: ['State', 'City / Area'],
  GB: ['County / Council', 'Town / City'],
  CA: ['Province / Territory', 'City'],
  AU: ['State / Territory', 'City'],
  DE: ['State (Land)', 'City / District'],
  FR: ['Region', 'City / Commune'],
  IT: ['Region', 'City / Province'],
  ES: ['Autonomous Community', 'City'],
  CH: ['Canton', 'Municipality'],
  AE: ['Emirate', 'City'],
  CN: ['Province / Municipality', 'City'],
  KR: ['Province / Metro', 'City / District'],
  TW: ['County / City', 'District'],
  ID: ['Province', 'Regency / City'],
  MY: ['State', 'District / City'],
  TH: ['Province', 'District / City'],
  VN: ['Province', 'City / District'],
  PH: ['Province', 'City / Municipality'],
  NP: ['Province', 'District / City'],
  LK: ['Province / District', 'City'],
  BD: ['Division / District', 'City'],
  PK: ['Province', 'District / City'],
  BR: ['State', 'Municipality'],
  MX: ['State', 'City'],
  AR: ['Province', 'City'],
  RU: ['Oblast / Republic', 'City'],
  UA: ['Oblast', 'City'],
  PL: ['Voivodeship', 'City'],
  NL: ['Province', 'City'],
  BE: ['Province / Region', 'City'],
  SE: ['County (Län)', 'City'],
  NO: ['County (Fylke)', 'City'],
  IE: ['County', 'Town / City'],
  NZ: ['Region', 'City / District'],
  ZA: ['Province', 'City'],
  NG: ['State', 'City'],
  KE: ['County', 'Town / City'],
  EG: ['Governorate', 'City'],
  SA: ['Province / Region', 'City'],
  TR: ['Province', 'District / City'],
  SG: ['District', 'Area'],
};

// Map Natural Earth countries-110m names -> ISO-2 codes where wording differs
const NE_NAME_ALIASES = {
  'United States of America': 'US',
  'United Kingdom': 'GB',
  'Russia': 'RU',
  'South Korea': 'KR',
  'North Korea': 'KP',
  'Vietnam': 'VN',
  'Taiwan': 'TW',
  'Czechia': 'CZ',
  'Bosnia and Herz.': 'BA',
  'Central African Rep.': 'CF',
  'Dem. Rep. Congo': 'CD',
  'Congo': 'CG',
  'Dominican Rep.': 'DO',
  'Eq. Guinea': 'GQ',
  'eSwatini': 'SZ',
  'Falkland Is.': 'FK',
  'Fr. S. Antarctic Lands': 'TF',
  'Macedonia': 'MK',
  'N. Cyprus': 'CY',
  'Palestine': 'PS',
  'S. Sudan': 'SS',
  'Solomon Is.': 'SB',
  'Somaliland': 'SO',
  'W. Sahara': 'EH',
  'Côte d\'Ivoire': 'CI',
  'Cote d\'Ivoire': 'CI',
  'Laos': 'LA',
  'Syria': 'SY',
  'Iran': 'IR',
  'Venezuela': 'VE',
  'Bolivia': 'BO',
  'Tanzania': 'TZ',
  'Moldova': 'MD',
  'Brunei': 'BN',
  'Myanmar': 'MM',
  'Timor-Leste': 'TL',
  'Bahamas': 'BS',
  'The Bahamas': 'BS',
  'Gambia': 'GM',
  'Turkiye': 'TR',
  'Turkey': 'TR',
  'Fiji': 'FJ',
};

const SOUTH_AMERICA_CC = new Set([
  'AR', 'BO', 'BR', 'CL', 'CO', 'EC', 'FK', 'GF', 'GY', 'PE', 'PY', 'SR', 'UY', 'VE',
]);

function inferContinent(country) {
  const cc = country.isoCode;
  if (SOUTH_AMERICA_CC.has(cc)) return 'South America';
  const z = country.timezones?.[0]?.zoneName || '';
  if (z.startsWith('Asia/')) return 'Asia';
  if (z.startsWith('Europe/')) return 'Europe';
  if (z.startsWith('Africa/')) return 'Africa';
  if (z.startsWith('Australia/') || z.startsWith('Pacific/')) return 'Oceania';
  if (z.startsWith('America/')) return 'North America';
  const lat = Number(country.latitude);
  const lon = Number(country.longitude);
  if (lon < -30) return lat < 12 ? 'South America' : 'North America';
  if (lon > 110 && lat < -8) return 'Oceania';
  if (lat > 35 && lon >= -15 && lon <= 45) return 'Europe';
  if (lat < 35 && lon >= -20 && lon <= 52) return 'Africa';
  return 'Asia';
}

function estimateOffsetForSub(country, lon) {
  const tzs = country.timezones || [];
  if (tzs.length === 1 && Number.isFinite(tzs[0].gmtOffset)) {
    return Number((tzs[0].gmtOffset / 3600).toFixed(2));
  }
  if (country.isoCode === 'IN') return 5.5;
  if (country.isoCode === 'CN') return 8.0;
  if (country.isoCode === 'JP') return 9.0;
  if (country.isoCode === 'NP') return 5.75;
  if (country.isoCode === 'LK') return 5.5;
  // Multi-timezone countries (US, CA, RU, AU, BR, ID, MX): pick nearest country timezone or solar meridian
  const solar = Math.round(lon / 15);
  if (tzs.length > 1) {
    let best = tzs[0].gmtOffset / 3600;
    let bestD = Infinity;
    for (const tz of tzs) {
      const h = tz.gmtOffset / 3600;
      const d = Math.abs(h - solar);
      if (d < bestD) { bestD = d; best = h; }
    }
    return Number(best.toFixed(2));
  }
  return Math.max(-12, Math.min(14, solar));
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function buildGeoAtlas(rootDir, assetsDir) {
  const t0 = performance.now();
  const citiesDir = path.join(assetsDir, 'geo-cities');
  fs.mkdirSync(citiesDir, {recursive: true});

  const allCountries = Country.getAllCountries();
  const nameToCc = new Map();
  const countriesOut = [];
  const ccToIdx = new Map();
  const adminsOut = [];

  for (const c of allCountries) {
    const lat = Number(c.latitude);
    const lon = Number(c.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const cc = c.isoCode;
    const continent = inferContinent(c);
    const terms = ADMIN_TERMS[cc] || ['State / Region', 'City / District'];
    const tz = estimateOffsetForSub(c, lon);
    const idx = countriesOut.length;

    ccToIdx.set(cc, idx);
    nameToCc.set(c.name.toLowerCase(), cc);

    // Compact tuple: [cc, name, continent, adminLabel, childLabel, lat, lon, tz, adminCount]
    const states = State.getStatesOfCountry(cc) || [];
    const validStates = [];
    for (const st of states) {
      const sLat = Number(st.latitude);
      const sLon = Number(st.longitude);
      const fLat = Number.isFinite(sLat) ? sLat : lat;
      const fLon = Number.isFinite(sLon) ? sLon : lon;
      validStates.push({
        code: st.isoCode,
        name: st.name,
        lat: round2(fLat),
        lon: round2(fLon),
        tz: estimateOffsetForSub(c, fLon),
      });
    }

    countriesOut.push([cc, c.name, continent, terms[0], terms[1], round2(lat), round2(lon), tz, validStates.length]);

    for (const st of validStates) {
      // Compact tuple: [countryIdx, stateCode, name, lat, lon, tz]
      adminsOut.push([idx, st.code, st.name, st.lat, st.lon, st.tz]);
    }

    // Write per-country city/district shard: [[stateCode, name, lat, lon], ...]
    const rawCities = City.getCitiesOfCountry(cc) || [];
    if (rawCities.length) {
      const seen = new Set();
      const shard = [];
      for (const ct of rawCities) {
        const cLat = Number(ct.latitude);
        const cLon = Number(ct.longitude);
        if (!Number.isFinite(cLat) || !Number.isFinite(cLon)) continue;
        const key = `${ct.stateCode}|${ct.name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        shard.push([ct.stateCode || '', ct.name, round2(cLat), round2(cLon)]);
      }
      if (shard.length) {
        fs.writeFileSync(path.join(citiesDir, `${cc}.json`), JSON.stringify(shard));
      }
    }
  }

  // Write world-geo-core.json (all countries + all ~4,960 states/prefectures/counties)
  const corePayload = {c: countriesOut, a: adminsOut};
  const corePath = path.join(assetsDir, 'world-geo-core.json');
  fs.writeFileSync(corePath, JSON.stringify(corePayload));

  // Build compact Natural Earth 110m country polygons keyed by ISO-2 code for the 3D Globe
  const topoPath = path.join(rootDir, 'node_modules/world-atlas/countries-110m.json');
  const topo = JSON.parse(fs.readFileSync(topoPath, 'utf8'));
  const fc = feature(topo, topo.objects.countries);

  const globeCountries = [];
  for (const feat of fc.features) {
    const rawName = feat.properties?.name || '';
    const cc =
      NE_NAME_ALIASES[rawName] ||
      nameToCc.get(rawName.toLowerCase()) ||
      '';
    if (!feat.geometry) continue;
    const rings = [];
    const pushPoly = (poly) => {
      if (!poly || !poly[0] || poly[0].length < 4) return;
      const outer = poly[0];
      // Quantize to 0.1 deg & drop redundant adjacent duplicates
      const flat = [];
      let prevLon = null;
      let prevLat = null;
      for (let i = 0; i < outer.length; i++) {
        const lo = round1(outer[i][0]);
        const la = round1(outer[i][1]);
        if (lo === prevLon && la === prevLat) continue;
        flat.push(lo, la);
        prevLon = lo;
        prevLat = la;
      }
      if (flat.length >= 6) rings.push(flat);
    };
    if (feat.geometry.type === 'Polygon') {
      pushPoly(feat.geometry.coordinates);
    } else if (feat.geometry.type === 'MultiPolygon') {
      for (const poly of feat.geometry.coordinates) pushPoly(poly);
    }
    if (rings.length) {
      globeCountries.push([cc, rawName, rings]);
    }
  }

  const coastPath = path.join(assetsDir, 'world-coastlines.json');
  fs.writeFileSync(coastPath, JSON.stringify(globeCountries));

  const coreKb = (fs.statSync(corePath).size / 1024).toFixed(1);
  const coastKb = (fs.statSync(coastPath).size / 1024).toFixed(1);
  const dt = (performance.now() - t0).toFixed(0);
  console.log(
    `Geo Atlas built in ${dt}ms — ${countriesOut.length} countries, ${adminsOut.length} states/prefectures/counties (core: ${coreKb} KB, coastlines: ${coastKb} KB)`,
  );
}
