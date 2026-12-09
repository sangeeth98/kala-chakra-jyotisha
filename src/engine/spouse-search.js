// Main-Thread Bridge for the Rust WebAssembly Cohort Window & OLS Linear Regression Engine
// Evaluates thousands of candidate charts off-main-thread and returns meaningful regional
// Date + Local Birth-Time Cohort Windows (not single hyper-specific timestamps).

import {AYANAMSHAS, fromJulianDay, NAKSHATRAS, parseBirthToJD, RASHIS, SIDEREAL_YEAR} from './ephemeris.js';
import {loadGeoCore, resolveTargetsToLocations} from './geo-atlas.js';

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

function fmtHourRange(h0, h1) {
  const f = (h) => `${String(Math.round(h) % 24).padStart(2, '0')}:00`;
  return `${f(h0)} – ${f(h1)} local`;
}

function fmtDateRange(jd0, jd1, tz) {
  const c0 = fromJulianDay(jd0, tz);
  const c1 = fromJulianDay(jd1, tz);
  if (c0.dateStr === c1.dateStr) return c0.displayDate;
  if (c0.year === c1.year && c0.month === c1.month) {
    return `${c0.day}–${c1.day} ${c0.monthYear}`;
  }
  if (c0.year === c1.year) {
    return `${c0.displayDate.replace(` ${c0.year}`, '')} – ${c1.displayDate}`;
  }
  return `${c0.displayDate} – ${c1.displayDate}`;
}

function decodeCandidateBase(out, base, locations, labelPrefix) {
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

function decodeCohortWindow(out, base, locations, labelPrefix) {
  const c = decodeCandidateBase(out, base, locations, labelPrefix);
  const winMinJd = out[base + 20];
  const winMaxJd = out[base + 21];
  const hourStart = out[base + 22];
  const hourEnd = out[base + 23];
  const scoreLow = Number(out[base + 24].toFixed(1));
  const scoreHigh = Number(out[base + 25].toFixed(1));
  const gunaLow = Number(out[base + 26].toFixed(1));
  const gunaHigh = Number(out[base + 27].toFixed(1));
  const cohortHits = Math.max(1, Math.round(out[base + 28]));
  const locId1 = Math.round(out[base + 29]);
  const locId2 = Math.round(out[base + 30]);
  const lagnaMask = Math.round(out[base + 31]);

  // Build crisp list of top matching districts/states inside this window
  const locNames = [c.placeName];
  for (const lid of [locId1, locId2]) {
    if (lid >= 0 && lid < locations.length) {
      const nm = locations[lid].name;
      if (!locNames.includes(nm)) locNames.push(nm);
    }
  }
  const shortLocs = locNames.map((n) => n.split(',')[0].trim());
  const parentRegion = c.placeName.includes(',') ? c.placeName.split(',').slice(1).join(',').trim() : c.region;
  const regionSummary =
    locNames.length === 1
      ? c.placeName
      : `${shortLocs.join(' · ')}${parentRegion ? ` (${parentRegion})` : ''}`;

  const favorableLagnas = [];
  for (let r = 0; r < 12; r++) {
    if (lagnaMask & (1 << r)) favorableLagnas.push(RASHIS[r].sanskrit);
  }
  if (!favorableLagnas.length) favorableLagnas.push(c.lagnaName);

  const dateWindow = fmtDateRange(winMinJd, winMaxJd, c.tz);
  const timeWindow = fmtHourRange(hourStart, hourEnd);
  const scoreRange = scoreHigh - scoreLow >= 1.0 ? `${scoreLow} – ${scoreHigh}` : `${scoreHigh}`;
  const gunaRange = gunaHigh - gunaLow >= 1.0 ? `${gunaLow} – ${gunaHigh}` : `${gunaHigh}`;

  c.birthPayload.name = `${labelPrefix} · ${shortLocs[0]}`;
  c.birthPayload.hypotheticalMeta = {
    ...c.birthPayload.hypotheticalMeta,
    dateWindow,
    timeWindow,
    regionSummary,
    scoreRange,
    gunaRange,
  };

  return {
    ...c,
    dateWindow,
    timeWindow,
    regionSummary,
    locNames,
    scoreLow,
    scoreHigh,
    scoreRange,
    gunaLow,
    gunaHigh,
    gunaRange,
    cohortHits,
    favorableLagnas: favorableLagnas.slice(0, 3),
  };
}

export async function runHypotheticalSpouseSearch(profile, query) {
  const core = await loadGeoCore().catch(() => null);
  const locations = resolveTargetsToLocations(query.targets, core);
  const userBirth = profile.birth;
  const ayanSpec = AYANAMSHAS.find((a) => a.id === (profile.settings?.ayanamsha || 'lahiri')) || AYANAMSHAS[0];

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
    const minGap = Number(query.minGap ?? -4);
    const maxGap = Number(query.maxGap ?? 4);
    const loGap = Math.min(minGap, maxGap);
    const hiGap = Math.max(minGap, maxGap);
    startJd = userBirth.jd - hiGap * SIDEREAL_YEAR;
    endJd = userBirth.jd - loGap * SIDEREAL_YEAR;
    prefGapCenter = (loGap + hiGap) * 0.5;
    gapSpan = Math.max(1.5, (hiGap - loGap) * 0.5);
  }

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
    10,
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

  const average = decodeCandidateBase(out, 84, locations, 'Average Cohort');
  const avgStart = fromJulianDay(average.jd - 7, average.tz);
  const avgEnd = fromJulianDay(average.jd + 7, average.tz);
  average.dateWindow = `${avgStart.displayDate} – ${avgEnd.displayDate}`;
  average.timeWindow = fmtHourRange(Math.floor(Number(average.timeStr.slice(0, 2)) / 2) * 2, Math.floor(Number(average.timeStr.slice(0, 2)) / 2) * 2 + 4);
  average.regionSummary = average.placeName;

  const topMatches = [];
  for (let i = 0; i < topCount; i++) {
    topMatches.push(decodeCohortWindow(out, 104 + i * 32, locations, i === 0 ? 'Peak Cohort' : `Cohort #${i + 1}`));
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
    const b = 424 + i * 4;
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
