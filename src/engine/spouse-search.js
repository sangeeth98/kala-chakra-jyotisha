// Main-Thread Bridge for the Rust WebAssembly Hypothetical Spouse Finder & Linear Regression Engine
// Spawns a single reusable Web Worker (off-main-thread), auto-budgets temporal sampling so
// searches complete in ~15–60 ms without overwhelming the device, and decodes binary WASM output
// into rich astrological profiles ready for 1-click full Partner View simulation.

import {AYANAMSHAS, fromJulianDay, NAKSHATRAS, parseBirthToJD, RASHIS, SIDEREAL_YEAR} from './ephemeris.js';
import {loadGeoCore, resolveTargetsToLocations} from './geo-atlas.js';
import {resolveSearchLocations} from './places.js';

export const REGRESSION_FEATURES = [
  {key: 'ashtakoota', label: 'Ashtakoota Guna (36-pt)', short: 'Guna /36', color: '#f59e0b'},
  {key: 'navamsha', label: 'Navamsha D-9 Marriage Axis', short: 'D-9 Axis', color: '#22d3ee'},
  {key: 'kuja', label: 'Kuja (Manglik) Symmetry', short: 'Kuja Fit', color: '#fb7185'},
  {key: 'lagnaMoon', label: 'D-1 Lagna & Moon Geometry', short: 'Lagna/Moon', color: '#a78bfa'},
  {key: 'guruShukra', label: 'Guru–Shukra Mutual Blessing', short: 'Guru/Venus', color: '#34d399'},
  {key: 'dashaSade', label: 'Dasha Sync & Sade Sati Cushion', short: 'Dasha/Shani', color: '#60a5fa'},
  {key: 'seventhFit', label: '7th House & Birth-Time Lagna', short: '7th/Time', color: '#fb923c'},
];

const KUJA_LABELS = [
  'Clean (No Kuja Friction)',
  'Mutually Balanced Kuja',
  'Softened by Dignity / Guru',
  'Asymmetric Mars Drive',
];

let worker = null;
let reqSeq = 0;
const pending = new Map();

function getWorker() {
  if (!worker) {
    worker = new Worker('./spouse-worker.js');
    worker.addEventListener('message', (e) => {
      const msg = e.data;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok) entry.resolve(msg);
      else entry.reject(new Error(msg.error || 'Worker search error'));
    });
    worker.addEventListener('error', (err) => {
      for (const [, p] of pending) p.reject(new Error(err.message || 'Worker runtime error'));
      pending.clear();
      worker = null;
    });
  }
  return worker;
}

function decodeCandidate(out, base, locations, labelPrefix) {
  const jd = out[base];
  const locIdx = Math.max(0, Math.min(locations.length - 1, Math.round(out[base + 1])));
  const loc = locations[locIdx];
  const cal = fromJulianDay(jd, loc.tz);
  const score = Number(out[base + 3].toFixed(1));
  const predY = Number(out[base + 4].toFixed(1));
  const guna36 = Number(out[base + 5].toFixed(1));
  const lagnaIdx = Math.round(out[base + 6]) % 12;
  const moonRashiIdx = Math.round(out[base + 7]) % 12;
  const moonNakIdx = Math.round(out[base + 8]) % 27;
  const moonPada = Math.max(1, Math.min(4, Math.round(out[base + 9])));
  const navLagnaIdx = Math.round(out[base + 10]) % 12;
  const kujaCode = Math.max(0, Math.min(3, Math.round(out[base + 11])));
  const feats = [];
  for (let j = 0; j < 7; j++) feats.push(Number(out[base + 12 + j].toFixed(3)));
  const ageGap = Number(out[base + 19].toFixed(2));

  const cityShort = loc.name.split(',')[0].trim();
  const birthPayload = {
    name: `${labelPrefix} (${cityShort})`,
    date: cal.dateStr,
    time: cal.timeStr,
    placeName: loc.name,
    lat: loc.lat,
    lon: loc.lon,
    tz: loc.tz,
    isHypothetical: true,
    hypotheticalMeta: {score, predY, guna36, ageGap},
  };

  return {
    jd,
    dateStr: cal.dateStr,
    timeStr: cal.timeStr,
    displayDate: cal.displayDate,
    placeName: loc.name,
    region: loc.region,
    lat: loc.lat,
    lon: loc.lon,
    tz: loc.tz,
    score,
    predY,
    guna36,
    lagnaIdx,
    lagnaName: RASHIS[lagnaIdx].sanskrit,
    lagnaEng: RASHIS[lagnaIdx].english,
    moonRashiIdx,
    moonRashiName: RASHIS[moonRashiIdx].sanskrit,
    nakshatraIdx: moonNakIdx,
    nakshatraName: NAKSHATRAS[moonNakIdx].name,
    pada: moonPada,
    navLagnaName: RASHIS[navLagnaIdx].sanskrit,
    kujaCode,
    kujaLabel: KUJA_LABELS[kujaCode],
    feats,
    ageGap,
    birthPayload,
  };
}

export async function runHypotheticalSpouseSearch(profile, query) {
  let locations;
  if (Array.isArray(query.targets) && query.targets.length) {
    const core = await loadGeoCore().catch(() => null);
    locations = resolveTargetsToLocations(query.targets, core);
  } else {
    locations = resolveSearchLocations(query);
  }
  const userBirth = profile.birth;
  const ayanSpec = AYANAMSHAS.find((a) => a.id === (profile.settings?.ayanamsha || 'lahiri')) || AYANAMSHAS[0];

  // Resolve search date window from either Age Gap or explicit Custom Date Range
  let startJd;
  let endJd;
  let prefGapCenter;
  let gapSpan;

  if (query.dateMode === 'custom' && query.startDate && query.endDate) {
    const jd1 = parseBirthToJD(query.startDate, '00:00', 0);
    const jd2 = parseBirthToJD(query.endDate, '23:59', 0);
    startJd = Math.min(jd1, jd2);
    endJd = Math.max(jd1, jd2);
    const g1 = (userBirth.jd - endJd) / SIDEREAL_YEAR;
    const g2 = (userBirth.jd - startJd) / SIDEREAL_YEAR;
    prefGapCenter = (g1 + g2) * 0.5;
    gapSpan = Math.max(1.5, Math.abs(g2 - g1) * 0.5);
  } else {
    // minGap / maxGap in years relative to user:
    // e.g. minGap = -4 (partner 4 yrs younger -> born LATER), maxGap = +4 (partner 4 yrs older -> born EARLIER)
    const minGap = Number(query.minGap ?? -4);
    const maxGap = Number(query.maxGap ?? 4);
    const loGap = Math.min(minGap, maxGap);
    const hiGap = Math.max(minGap, maxGap);
    startJd = userBirth.jd - hiGap * SIDEREAL_YEAR;
    endJd = userBirth.jd - loGap * SIDEREAL_YEAR;
    prefGapCenter = (loGap + hiGap) * 0.5;
    gapSpan = Math.max(1.5, (hiGap - loGap) * 0.5);
  }

  // Adaptive sampling budget so total evaluations target ~15,000–36,000 (completes in ~15–45 ms!)
  const spanDays = Math.max(30, endJd - startJd);
  const slotsPerDay = Math.max(2, Math.min(24, Number(query.slotsPerDay || 6)));
  const targetEvals = 28000;
  const rawStep = (spanDays * slotsPerDay * locations.length) / targetEvals;
  const dayStep = Math.max(1.0, Math.min(14.0, Math.round(rawStep * 2) / 2));

  const cfg = new Float64Array([
    userBirth.jd,
    userBirth.lat,
    userBirth.lon,
    ayanSpec.offsetAtJ2000,
    startJd,
    endJd,
    dayStep,
    slotsPerDay,
    prefGapCenter,
    gapSpan,
    10, // top 10 diverse hypothetical matches
    0,
  ]);

  const locsFlat = new Float64Array(locations.length * 3);
  locations.forEach((l, i) => {
    locsFlat[i * 3] = l.lat;
    locsFlat[i * 3 + 1] = l.lon;
    locsFlat[i * 3 + 2] = l.tz;
  });

  const id = ++reqSeq;
  const w = getWorker();
  const res = await new Promise((resolve, reject) => {
    pending.set(id, {resolve, reject});
    w.postMessage(
      {
        id,
        wasmUrl: './assets/synastry_search.wasm',
        cfg,
        locsFlat,
        numLocs: locations.length,
      },
      [cfg.buffer, locsFlat.buffer],
    );
  });

  const out = res.out;
  const topCount = Math.round(out[9]);
  const scatterCount = Math.round(out[10]);

  const average = decodeCandidate(out, 84, locations, 'Average Match');
  const topMatches = [];
  for (let i = 0; i < topCount; i++) {
    topMatches.push(decodeCandidate(out, 104 + i * 20, locations, i === 0 ? 'Best Match' : `Match #${i + 1}`));
  }
  const best = topMatches[0] || average;

  const betaIntercept = Number(out[32].toFixed(2));
  const features = REGRESSION_FEATURES.map((f, j) => ({
    ...f,
    beta: Number(out[33 + j].toFixed(2)),
    mean: Number(out[40 + j].toFixed(3)),
    std: Number(out[47 + j].toFixed(3)),
    stdImpact: Number(out[54 + j].toFixed(2)),
    bestVal: best.feats[j],
    avgVal: average.feats[j],
  }));

  const histogram = [];
  for (let i = 0; i < 20; i++) histogram.push(Math.round(out[64 + i]));

  const scatter = [];
  for (let i = 0; i < scatterCount; i++) {
    const b = 344 + i * 4;
    scatter.push({
      actual: Number(out[b].toFixed(1)),
      predicted: Number(out[b + 1].toFixed(1)),
      guna36: Number(out[b + 2].toFixed(1)),
      ageGap: Number(out[b + 3].toFixed(2)),
    });
  }

  const startCal = fromJulianDay(startJd, 0);
  const endCal = fromJulianDay(endJd, 0);

  return {
    stale: id !== reqSeq,
    engine: res.engine,
    elapsedMs: Number(res.elapsedMs.toFixed(1)),
    locationCount: locations.length,
    windowLabel: `${startCal.displayDate} – ${endCal.displayDate}`,
    dayStep,
    slotsPerDay,
    summary: {
      evaluated: Math.round(out[0]),
      meanScore: Number(out[1].toFixed(1)),
      stdScore: Number(out[2].toFixed(1)),
      minScore: Number(out[3].toFixed(1)),
      maxScore: Number(out[4].toFixed(1)),
      rSquared: Number(out[5].toFixed(4)),
      rmse: Number(out[6].toFixed(2)),
      predBestY: Number(out[7].toFixed(1)),
      predAvgY: Number(out[8].toFixed(1)),
      meanGuna: Number(out[11].toFixed(1)),
      p90: Number(out[12].toFixed(1)),
      p50: Number(out[13].toFixed(1)),
    },
    regression: {
      intercept: betaIntercept,
      features,
      rankedDrivers: [...features].sort((a, b) => Math.abs(b.stdImpact) - Math.abs(a.stdImpact)),
    },
    histogram,
    best,
    average,
    topMatches,
    scatter,
  };
}
