// Partner Studio:
// 1) Hypothetical Spouse Discovery Engine (Rust WebAssembly + Multivariate OLS Linear Regression)
//    Filter by Entire World, Multi-Country list, Indian State, Specific District/City, or Map Pin,
//    plus Comfortable Age Gap or Custom Date Window & Birth-Time Lagna sweep resolution.
//    Predicts the Absolute Best vs. Average Baseline hypothetical match and ranks top diverse windows.
// 2) Full Partner Synastry & Calendar-Aligned Joint Life Timeline (36-Pt Ashtakoota, Kuja, D-9, Kundalis).

import {RASHIS} from '../engine/ephemeris.js';
import {
  estimateTimezone,
  GAZETTEER,
  getCountries,
  getIndianStates,
  resolveSearchLocations,
  reverseGeocode,
  searchLocalPlaces,
} from '../engine/places.js';
import {runHypotheticalSpouseSearch} from '../engine/spouse-search.js';
import {buildSpouseAnalysis} from '../engine/synastry.js';
import {renderKundali} from './kundali.js';
import {createMapPicker} from './map-picker.js';
import {getChartPalette, isDarkTheme} from './theme.js';

// Persistent per-profile finder query & last result cache (survives tab switches cleanly)
const finderCache = new Map();

function getFinderState(profile) {
  const key = `${profile.birth.jd}|${profile.birth.lat.toFixed(3)}|${profile.birth.lon.toFixed(3)}|${profile.settings.ayanamsha}`;
  if (!finderCache.has(key)) {
    const birthYear = profile.birth.year;
    finderCache.set(key, {
      query: {
        scope: 'world', // 'world' | 'countries' | 'state' | 'city' | 'pin'
        countries: ['India', 'USA', 'UK'],
        state: 'Tamil Nadu',
        cityId: 'chennai',
        cityFilter: '',
        customPin: {name: profile.birth.placeName, lat: profile.birth.lat, lon: profile.birth.lon, tz: profile.birth.tz},
        dateMode: 'gap', // 'gap' | 'custom'
        minGap: -4,
        maxGap: 4,
        startDate: `${Math.max(1900, birthYear - 4)}-01-01`,
        endDate: `${Math.min(2030, birthYear + 4)}-12-31`,
        slotsPerDay: 6,
      },
      result: null,
      loading: false,
      error: null,
    });
  }
  return finderCache.get(key);
}

function formatAgeGap(gap) {
  if (Math.abs(gap) < 0.15) return 'Same age';
  const yrs = Math.abs(gap).toFixed(1);
  return gap > 0 ? `+${yrs}y older` : `-${yrs}y younger`;
}

function renderDistributionAndCalibrationSvg(result, dark) {
  const pal = getChartPalette(dark);
  const {histogram, summary, scatter} = result;

  // Dual panel SVG: Left = Score Histogram (0..100), Right = Predicted ŷ vs Actual y Scatter
  const W = 760;
  const H = 224;
  let svg = `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="${pal.bg}"/>`;

  // --- LEFT PANEL: Score Distribution Histogram (x: 34..376) ---
  const hL = 34;
  const hR = 372;
  const hT = 36;
  const hB = 192;
  const hW = hR - hL;
  const hH = hB - hT;
  const maxBin = Math.max(1, ...histogram);

  svg += `<text x="${hL}" y="16" font-size="10.5" font-weight="800" fill="${pal.inkSec}">COMPATIBILITY SCORE DISTRIBUTION (N = ${summary.evaluated.toLocaleString()})</text>`;
  svg += `<line x1="${hL}" y1="${hB}" x2="${hR}" y2="${hB}" stroke="${pal.lineStrong}" stroke-width="1"/>`;

  const binW = hW / 20;
  histogram.forEach((cnt, i) => {
    const bh = (cnt / maxBin) * hH;
    const x = hL + i * binW + 1;
    const y = hB - bh;
    const mid = i * 5 + 2.5;
    const fill =
      mid >= summary.p90
        ? (dark ? '#10b981' : '#059669')
        : mid >= summary.meanScore - summary.stdScore * 0.4
          ? (dark ? '#38bdf8' : '#0284c7')
          : (dark ? '#475569' : '#94a3b8');
    svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, binW - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${fill}" opacity="0.86"><title>${i * 5}–${(i + 1) * 5}: ${cnt.toLocaleString()} profiles</title></rect>`;
  });

  // Axis ticks 0..100
  for (const v of [0, 25, 50, 75, 100]) {
    const x = hL + (v / 100) * hW;
    svg += `<text x="${x.toFixed(1)}" y="${hB + 14}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${pal.inkMute}">${v}</text>`;
  }

  // Vertical markers: Average μ and Absolute Best
  const meanX = hL + (summary.meanScore / 100) * hW;
  const bestX = hL + (summary.maxScore / 100) * hW;
  svg += `<line x1="${meanX.toFixed(1)}" y1="${hT}" x2="${meanX.toFixed(1)}" y2="${hB}" stroke="${pal.partnerB}" stroke-width="1.8" stroke-dasharray="4 3"/>`;
  svg += `<text x="${Math.min(hR - 26, Math.max(hL + 26, meanX)).toFixed(1)}" y="${hT - 2}" text-anchor="middle" font-size="9" font-weight="800" fill="${pal.partnerB}">Avg μ ${summary.meanScore}</text>`;

  svg += `<line x1="${bestX.toFixed(1)}" y1="${hT}" x2="${bestX.toFixed(1)}" y2="${hB}" stroke="${pal.accent}" stroke-width="2"/>`;
  svg += `<text x="${Math.min(hR - 22, bestX - 4).toFixed(1)}" y="${hT + 11}" text-anchor="end" font-size="9" font-weight="800" fill="${pal.accent}">Best ${summary.maxScore}</text>`;

  // --- RIGHT PANEL: Linear Regression Fit (Actual y vs Predicted ŷ, x: 422..740) ---
  const sL = 422;
  const sR = 740;
  const sT = 36;
  const sB = 192;
  const sW = sR - sL;
  const sH = sB - sT;
  const minAxis = Math.max(0, Math.floor((summary.minScore - 5) / 10) * 10);
  const maxAxis = 100;
  const span = Math.max(10, maxAxis - minAxis);
  const sx = (v) => sL + ((v - minAxis) / span) * sW;
  const sy = (v) => sB - ((v - minAxis) / span) * sH;

  svg += `<text x="${sL}" y="16" font-size="10.5" font-weight="800" fill="${pal.inkSec}">OLS LINEAR REGRESSION FIT (R² = ${summary.rSquared.toFixed(3)} · RMSE ${summary.rmse})</text>`;
  svg += `<rect x="${sL}" y="${sT}" width="${sW}" height="${sH}" fill="none" stroke="${pal.line}" stroke-width="1"/>`;
  // Ideal 45-degree fit line y = ŷ
  svg += `<line x1="${sx(minAxis).toFixed(1)}" y1="${sy(minAxis).toFixed(1)}" x2="${sx(maxAxis).toFixed(1)}" y2="${sy(maxAxis).toFixed(1)}" stroke="${pal.accent}" stroke-width="1.6" stroke-dasharray="4 3"/>`;

  for (const pt of scatter) {
    const cx = sx(pt.predicted);
    const cy = sy(pt.actual);
    const col = pt.actual >= summary.p90 ? (dark ? '#34d399' : '#059669') : (dark ? '#60a5fa' : '#2563eb');
    svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.6" fill="${col}" opacity="0.65"/>`;
  }

  // Plot Best & Avg markers prominently on scatter
  svg += `<circle cx="${sx(result.average.predY).toFixed(1)}" cy="${sy(result.average.score).toFixed(1)}" r="5" fill="${pal.partnerB}" stroke="${pal.bg}" stroke-width="1.5"/>`;
  svg += `<circle cx="${sx(result.best.predY).toFixed(1)}" cy="${sy(result.best.score).toFixed(1)}" r="5.5" fill="${pal.accent}" stroke="${pal.bg}" stroke-width="1.5"/>`;

  svg += `<text x="${(sL + sR) / 2}" y="${sB + 15}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${pal.inkMute}">Regression Predicted ŷ</text>`;
  svg += `<text x="${sL - 8}" y="${sB}" text-anchor="end" font-size="9" fill="${pal.inkMute}">${minAxis}</text>`;
  svg += `<text x="${sL - 8}" y="${sT + 6}" text-anchor="end" font-size="9" fill="${pal.inkMute}">100</text>`;
  svg += `<text x="${sL}" y="${sB + 14}" font-size="9" fill="${pal.inkMute}">${minAxis}</text>`;
  svg += `<text x="${sR}" y="${sB + 14}" text-anchor="end" font-size="9" fill="${pal.inkMute}">100</text>`;

  return svg;
}

function renderFinderTab(host, appState, actions) {
  const {profile} = appState;
  const state = getFinderState(profile);
  const {query} = state;
  const dark = isDarkTheme();
  const countries = getCountries();
  const states = getIndianStates();

  const renderScopeControls = () => {
    if (query.scope === 'world') {
      const worldCount = resolveSearchLocations({scope: 'world'}).length;
      return `<div class="finder-scope-note">Sweeps <b>${worldCount} balanced global hubs</b> across India, Americas, Europe, Middle East, Asia-Pacific, and Africa to capture all global timezones and local Ascendants (Lagnas).</div>`;
    }
    if (query.scope === 'countries') {
      return `
        <div class="stack" style="gap:8px">
          <div class="row" style="justify-content:space-between;align-items:center">
            <span style="font-size:11.5px;color:var(--ink-mute)">Toggle one or more countries (${query.countries.length} selected):</span>
            <div class="row" style="gap:5px">
              <button type="button" class="btn btn-sm btn-subtle" data-ctry-preset="india_diaspora">India + Diaspora</button>
              <button type="button" class="btn btn-sm btn-subtle" data-ctry-preset="all">All (${countries.length})</button>
            </div>
          </div>
          <div class="finder-chip-grid">
            ${countries
              .map((c) => {
                const on = query.countries.includes(c.country);
                return `<button type="button" class="finder-chip ${on ? 'active' : ''}" data-ctry-toggle="${c.country}" aria-pressed="${on}">${c.country} <span>${c.count}</span></button>`;
              })
              .join('')}
          </div>
        </div>
      `;
    }
    if (query.scope === 'state') {
      return `
        <div class="form-grid">
          <div class="field">
            <label for="sfStateSelect">Indian State / Union Territory</label>
            <select id="sfStateSelect" class="input">
              ${states.map((s) => `<option value="${s.state}" ${s.state === query.state ? 'selected' : ''}>${s.state} (${s.count} districts)</option>`).join('')}
            </select>
          </div>
        </div>
      `;
    }
    if (query.scope === 'city') {
      const filtered = searchLocalPlaces(query.cityFilter, 18);
      const activeCity = GAZETTEER.find((p) => p.id === query.cityId) || GAZETTEER[0];
      return `
        <div class="stack" style="gap:8px">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
            <input id="sfCitySearch" class="input" type="search" value="${query.cityFilter}" placeholder="Filter any district or world city (e.g., Madurai, Kochi, Pune, London, New York)..." style="max-inline-size:440px"/>
            <span class="badge badge-blue">Active: ${activeCity.name}</span>
          </div>
          <div class="finder-chip-grid">
            ${filtered
              .map(
                (p) => `<button type="button" class="finder-chip ${p.id === query.cityId ? 'active' : ''}" data-city-pick="${p.id}">${p.name}</button>`,
              )
              .join('')}
          </div>
        </div>
      `;
    }
    // scope === 'pin'
    return `
      <div class="stack" style="gap:8px">
        <div class="row" style="justify-content:space-between;align-items:center">
          <span style="font-size:12px;color:var(--ink-sec)">Tap any district, coast, or city on the map to search hypothetical births at that exact latitude &amp; longitude:</span>
          <span id="sfPinLabel" class="badge badge-accent">${query.customPin.name} (${query.customPin.lat.toFixed(2)}°, ${query.customPin.lon.toFixed(2)}°)</span>
        </div>
        <div id="sfMapHost"></div>
      </div>
    `;
  };

  const renderResultsHtml = () => {
    if (state.loading && !state.result) {
      return `<section class="card" style="text-align:center;padding:34px 18px"><div style="font-size:14px;font-weight:700">Running Rust WebAssembly compatibility sweep &amp; OLS regression...</div></section>`;
    }
    if (state.error) {
      return `<section class="card" style="border-color:var(--accent)"><b>Search failed:</b> ${state.error}</section>`;
    }
    if (!state.result) return '';

    const res = state.result;
    const {summary, regression, best, average, topMatches} = res;
    const liftPts = (best.score - summary.meanScore).toFixed(1);
    const maxImpact = Math.max(1, ...regression.rankedDrivers.map((d) => Math.abs(d.stdImpact)));
    const eqTerms = regression.features
      .slice(0, 4)
      .map((f) => `${f.beta >= 0 ? '+' : ''}${f.beta}·${f.short}`)
      .join(' ');

    return `
      <!-- STATUS STRIP -->
      <div class="finder-status-bar" role="status">
        <div class="row" style="gap:6px">
          <span class="badge badge-good">${res.engine} · ${res.elapsedMs} ms</span>
          <span class="badge badge-blue">${summary.evaluated.toLocaleString()} hypothetical charts</span>
          <span class="badge badge-mute">${res.locationCount} ${res.locationCount === 1 ? 'location' : 'locations'} · ${res.windowLabel}</span>
        </div>
        <span style="font-size:11.5px;color:var(--ink-mute)">Linear Fit R² = <b>${summary.rSquared.toFixed(3)}</b> · RMSE ${summary.rmse} pts</span>
      </div>

      <!-- PREDICTED ABSOLUTE BEST vs AVERAGE BASELINE COMPARISON -->
      <div class="grid-2">
        <section class="card finder-hero-best" aria-label="Predicted Absolute Best Hypothetical Match">
          <div class="card-head">
            <div>
              <span class="badge badge-good">ABSOLUTE BEST MATCH (+${liftPts} PTS ABOVE AVG)</span>
              <h3 style="font-size:16px;font-weight:800;margin-top:5px">${best.placeName}</h3>
              <div class="card-subtitle">Born ${best.displayDate} at ${best.timeStr} local · ${formatAgeGap(best.ageGap)}</div>
            </div>
            <div style="text-align:end">
              <div class="finder-big-score" style="color:var(--good)">${best.score}</div>
              <div style="font-size:10.5px;font-weight:700;color:var(--ink-mute)">OLS ŷ = ${best.predY}</div>
            </div>
          </div>

          <div class="grid-metrics" style="font-size:12px">
            <div class="metric-tile">
              <div class="metric-k">ASHTAKOOTA</div>
              <div class="metric-v">${best.guna36} / 36</div>
              <div class="metric-s">Guna Milan</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">LAGNA &amp; D-9</div>
              <div class="metric-v">${best.lagnaName}</div>
              <div class="metric-s">D-9: ${best.navLagnaName}</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">JANMA STAR</div>
              <div class="metric-v">${best.nakshatraName} P${best.pada}</div>
              <div class="metric-s">${best.moonRashiName} Rashi</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">KUJA BALANCE</div>
              <div class="metric-v" style="font-size:12.5px">${best.kujaLabel.split(' ')[0]}</div>
              <div class="metric-s">${best.kujaLabel}</div>
            </div>
          </div>

          <div class="row" style="justify-content:flex-end;margin-top:12px">
            <button type="button" class="btn btn-primary btn-sm" data-sim-kind="best">Inspect Full 36-Pt &amp; Joint Timeline →</button>
          </div>
        </section>

        <section class="card finder-hero-avg" aria-label="Predicted Average Baseline Match">
          <div class="card-head">
            <div>
              <span class="badge badge-blue">POPULATION AVERAGE BASELINE (50TH PERCENTILE)</span>
              <h3 style="font-size:16px;font-weight:800;margin-top:5px">${average.placeName}</h3>
              <div class="card-subtitle">Representative chart: ${average.displayDate} · ${average.timeStr} · ${formatAgeGap(average.ageGap)}</div>
            </div>
            <div style="text-align:end">
              <div class="finder-big-score" style="color:var(--blue)">${summary.meanScore}</div>
              <div style="font-size:10.5px;font-weight:700;color:var(--ink-mute)">σ = ±${summary.stdScore} · ŷ = ${summary.predAvgY}</div>
            </div>
          </div>

          <div class="grid-metrics" style="font-size:12px">
            <div class="metric-tile">
              <div class="metric-k">AVG ASHTAKOOTA</div>
              <div class="metric-v">${summary.meanGuna} / 36</div>
              <div class="metric-s">Sampled: ${average.guna36}/36</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">LAGNA &amp; D-9</div>
              <div class="metric-v">${average.lagnaName}</div>
              <div class="metric-s">D-9: ${average.navLagnaName}</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">JANMA STAR</div>
              <div class="metric-v">${average.nakshatraName} P${average.pada}</div>
              <div class="metric-s">${average.moonRashiName} Rashi</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">SCORE RANGE</div>
              <div class="metric-v">${summary.minScore} – ${summary.maxScore}</div>
              <div class="metric-s">90th pct: ${summary.p90}</div>
            </div>
          </div>

          <div class="row" style="justify-content:flex-end;margin-top:12px">
            <button type="button" class="btn btn-sm" data-sim-kind="avg">Compare Baseline in Partner View →</button>
          </div>
        </section>
      </div>

      <!-- LINEAR REGRESSION MATHEMATICAL MODEL & DIAGNOSTICS -->
      <section class="card" aria-label="Multivariate Linear Regression Compatibility Model">
        <div class="card-head">
          <div>
            <h3 class="card-title">Multivariate Linear Regression Model (OLS)</h3>
            <div class="card-subtitle mono" style="font-size:11px">ŷ = ${regression.intercept} ${eqTerms} + ... (7 astrological predictors, R² = ${summary.rSquared.toFixed(3)})</div>
          </div>
          <span class="badge badge-violet">β Weights &amp; Lift Drivers</span>
        </div>

        <div class="finder-reg-grid">
          <div class="stack" style="gap:7px">
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:var(--ink-mute);text-transform:uppercase">What Moves Compatibility Most for ${profile.birth.name}</div>
            ${regression.rankedDrivers
              .map((d) => {
                const pct = Math.min(100, Math.max(6, (Math.abs(d.stdImpact) / maxImpact) * 100));
                return `
                  <div class="finder-driver-row">
                    <div class="row" style="justify-content:space-between;font-size:11.5px">
                      <span><b>${d.label}</b></span>
                      <span class="mono" style="font-size:11px;color:var(--ink-sec)">β=${d.beta >= 0 ? '+' : ''}${d.beta} · ±1σ: <b>+${d.stdImpact} pts</b></span>
                    </div>
                    <div class="ck-gauge-bar"><div class="ck-gauge-fill" style="width:${pct.toFixed(1)}%;background:${d.color}"></div></div>
                    <div style="font-size:10.5px;color:var(--ink-mute)">Best match: ${Math.round(d.bestVal * 100)}% vs Average: ${Math.round(d.avgVal * 100)}%</div>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="table-wrap" style="border:0;align-self:center">
            <svg viewBox="0 0 760 224" role="img" aria-label="Score Distribution Histogram and OLS Linear Regression Calibration Plot" style="width:100%;min-inline-size:480px;height:auto;display:block">
              ${renderDistributionAndCalibrationSvg(res, dark)}
            </svg>
          </div>
        </div>
      </section>

      <!-- TOP 10 DIVERSE HYPOTHETICAL CANDIDATE PROFILES -->
      <section class="card" aria-label="Top Ranked Hypothetical Spouse Profiles">
        <div class="card-head">
          <div>
            <h3 class="card-title">Top ${topMatches.length} Diverse Hypothetical Profiles</h3>
            <div class="card-subtitle">Separated across distinct birth dates &amp; regional Lagna windows; click any row to inspect its full 36-point Kundali &amp; Joint Life Timeline</div>
          </div>
        </div>

        <div class="table-wrap" tabindex="0" role="region" aria-label="Top Hypothetical Profiles">
          <table class="data-table stackable">
            <thead>
              <tr>
                <th>#</th>
                <th>Birth Date &amp; Time</th>
                <th>District / Region</th>
                <th>Age Gap</th>
                <th>Lagna · Janma Star</th>
                <th>Guna /36</th>
                <th>Score (ŷ)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${topMatches
                .map(
                  (m, i) => `
                <tr>
                  <th data-label="#">#${i + 1}</th>
                  <td data-label="Date &amp; Time"><b>${m.displayDate}</b> <span class="mono" style="color:var(--ink-mute)">${m.timeStr}</span></td>
                  <td data-label="Location">${m.placeName}</td>
                  <td data-label="Age Gap"><span class="badge badge-mute">${formatAgeGap(m.ageGap)}</span></td>
                  <td data-label="Chart">${m.lagnaName} Lagna · <b>${m.nakshatraName} P${m.pada}</b></td>
                  <td data-label="Ashtakoota"><b>${m.guna36}</b> / 36</td>
                  <td data-label="Score"><b style="color:var(--good)">${m.score}</b> <span style="color:var(--ink-mute);font-size:11px">(ŷ ${m.predY})</span></td>
                  <td data-label="Simulate"><button type="button" class="btn btn-sm btn-primary" data-sim-idx="${i}">Inspect Chart</button></td>
                </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  };

  host.innerHTML = `
    <div class="stack">
      <section class="card" aria-label="Hypothetical Spouse Discovery Filters">
        <div class="card-head">
          <div>
            <h2 class="card-title">Hypothetical Spouse Compatibility Finder</h2>
            <div class="card-subtitle">Adjust region, comfortable age gap or date window, and birth-time resolution — powered by Rust WebAssembly &amp; OLS Linear Regression</div>
          </div>
          <button type="button" id="sfRunBtn" class="btn btn-primary btn-sm">${state.loading ? 'Computing...' : 'Run Search'}</button>
        </div>

        <div class="stack" style="gap:14px">
          <!-- Geographic Scope Selector -->
          <div class="stack" style="gap:8px">
            <div class="row" style="justify-content:space-between;align-items:center">
              <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:var(--ink-sec);text-transform:uppercase">1. Birth Region / Geography</span>
              <div class="finder-scope-tabs" role="radiogroup" aria-label="Geographic Scope">
                ${[
                  ['world', 'Entire World'],
                  ['countries', 'Countries'],
                  ['state', 'Indian State'],
                  ['city', 'District / City'],
                  ['pin', 'Map Pin'],
                ]
                  .map(
                    ([id, lbl]) => `<button type="button" class="btn btn-sm ${query.scope === id ? 'active' : ''}" data-sf-scope="${id}" aria-pressed="${query.scope === id}">${lbl}</button>`,
                  )
                  .join('')}
              </div>
            </div>
            <div id="sfScopeHost">${renderScopeControls()}</div>
          </div>

          <!-- Age Gap / Date Range & Time Sweep -->
          <div class="finder-time-grid">
            <div class="stack" style="gap:8px">
              <div class="row" style="justify-content:space-between;align-items:center">
                <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:var(--ink-sec);text-transform:uppercase">2. Age Gap / Birth Date Window</span>
                <div class="row" style="gap:4px">
                  <button type="button" class="btn btn-sm ${query.dateMode === 'gap' ? 'active' : ''}" data-sf-dmode="gap">Age Gap</button>
                  <button type="button" class="btn btn-sm ${query.dateMode === 'custom' ? 'active' : ''}" data-sf-dmode="custom">Date Range</button>
                </div>
              </div>

              ${
                query.dateMode === 'gap'
                  ? `
                <div class="form-grid" style="grid-template-columns:repeat(2, minmax(120px, 1fr))">
                  <div class="field">
                    <label for="sfMinGap">Younger Bound (yrs, e.g. -5)</label>
                    <input id="sfMinGap" class="input" type="number" min="-15" max="15" step="1" value="${query.minGap}"/>
                  </div>
                  <div class="field">
                    <label for="sfMaxGap">Older Bound (yrs, e.g. +4)</label>
                    <input id="sfMaxGap" class="input" type="number" min="-15" max="15" step="1" value="${query.maxGap}"/>
                  </div>
                </div>
                <div class="row" style="gap:5px">
                  ${[
                    [-2, 2, '±2 yrs'],
                    [-4, 4, '±4 yrs'],
                    [-5, 0, '0–5y younger'],
                    [0, 5, '0–5y older'],
                    [-8, 8, '±8 yrs'],
                  ]
                    .map(([lo, hi, lbl]) => `<button type="button" class="btn btn-sm btn-subtle" data-gap-preset="${lo},${hi}">${lbl}</button>`)
                    .join('')}
                </div>
              `
                  : `
                <div class="form-grid" style="grid-template-columns:repeat(2, minmax(130px, 1fr))">
                  <div class="field">
                    <label for="sfStartDate">Earliest Birth Date</label>
                    <input id="sfStartDate" class="input" type="date" value="${query.startDate}"/>
                  </div>
                  <div class="field">
                    <label for="sfEndDate">Latest Birth Date</label>
                    <input id="sfEndDate" class="input" type="date" value="${query.endDate}"/>
                  </div>
                </div>
              `
              }
            </div>

            <div class="stack" style="gap:8px">
              <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:var(--ink-sec);text-transform:uppercase">3. Birth-Time Lagna Sweep</span>
              <div class="field">
                <label for="sfSlots">Daily Time-of-Birth Granularity</label>
                <select id="sfSlots" class="input">
                  <option value="4" ${query.slotsPerDay === 4 ? 'selected' : ''}>4 times/day (every 6h · Fastest)</option>
                  <option value="6" ${query.slotsPerDay === 6 ? 'selected' : ''}>6 times/day (every 4h · Balanced)</option>
                  <option value="12" ${query.slotsPerDay === 12 ? 'selected' : ''}>12 Lagnas/day (every 2h · Full Ascendant Sweep)</option>
                </select>
              </div>
              <div style="font-size:11.5px;color:var(--ink-mute)">
                Sweeps all rising Lagnas across each day in your selected regions without blocking the UI.
              </div>
            </div>
          </div>
        </div>
      </section>

      <div id="sfResultsHost" class="stack">${renderResultsHtml()}</div>
    </div>
  `;

  // Mount interactive map pin picker when scope === 'pin'
  if (query.scope === 'pin') {
    const mapHost = host.querySelector('#sfMapHost');
    if (mapHost) {
      let pinSeq = 0;
      createMapPicker(mapHost, {
        lat: query.customPin.lat,
        lon: query.customPin.lon,
        zoom: 5,
        onPick: async (lat, lon) => {
          const seq = ++pinSeq;
          const tz = estimateTimezone(lat, lon);
          query.customPin = {name: `Pin (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`, lat, lon, tz};
          const lblEl = host.querySelector('#sfPinLabel');
          if (lblEl) lblEl.textContent = `${query.customPin.name}`;
          const rev = await reverseGeocode(lat, lon);
          if (seq !== pinSeq) return;
          query.customPin = {name: rev.name, lat, lon, tz: rev.tz};
          if (lblEl) lblEl.textContent = `${rev.name} (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
          executeSearch();
        },
      });
    }
  }

  async function executeSearch() {
    state.loading = true;
    state.error = null;
    const btn = host.querySelector('#sfRunBtn');
    if (btn) btn.textContent = 'Computing...';
    try {
      const res = await runHypotheticalSpouseSearch(profile, query);
      if (res.stale) return;
      state.result = res;
      state.loading = false;
      const resultsHost = host.querySelector('#sfResultsHost');
      if (resultsHost && host.isConnected) {
        resultsHost.innerHTML = renderResultsHtml();
      }
      if (btn && host.isConnected) btn.textContent = 'Run Search';
    } catch (err) {
      state.loading = false;
      state.error = err?.message || 'Unable to run search';
      const resultsHost = host.querySelector('#sfResultsHost');
      if (resultsHost && host.isConnected) {
        resultsHost.innerHTML = renderResultsHtml();
      }
      if (btn && host.isConnected) btn.textContent = 'Run Search';
    }
  }

  host.addEventListener('click', (e) => {
    const scope = e.target.closest('[data-sf-scope]')?.dataset.sfScope;
    if (scope && scope !== query.scope) {
      query.scope = scope;
      renderFinderTab(host, appState, actions);
      executeSearch();
      return;
    }

    const dmode = e.target.closest('[data-sf-dmode]')?.dataset.sfDmode;
    if (dmode && dmode !== query.dateMode) {
      query.dateMode = dmode;
      renderFinderTab(host, appState, actions);
      return;
    }

    const ctry = e.target.closest('[data-ctry-toggle]')?.dataset.ctryToggle;
    if (ctry) {
      if (query.countries.includes(ctry)) {
        if (query.countries.length > 1) query.countries = query.countries.filter((x) => x !== ctry);
      } else {
        query.countries = [...query.countries, ctry];
      }
      renderFinderTab(host, appState, actions);
      executeSearch();
      return;
    }

    const cPreset = e.target.closest('[data-ctry-preset]')?.dataset.ctryPreset;
    if (cPreset) {
      query.countries = cPreset === 'all' ? countries.map((c) => c.country) : ['India', 'USA', 'UK', 'Canada', 'Australia', 'UAE', 'Singapore'];
      renderFinderTab(host, appState, actions);
      executeSearch();
      return;
    }

    const cityId = e.target.closest('[data-city-pick]')?.dataset.cityPick;
    if (cityId) {
      query.cityId = cityId;
      renderFinderTab(host, appState, actions);
      executeSearch();
      return;
    }

    const gPreset = e.target.closest('[data-gap-preset]')?.dataset.gapPreset;
    if (gPreset) {
      const [lo, hi] = gPreset.split(',').map(Number);
      query.minGap = lo;
      query.maxGap = hi;
      renderFinderTab(host, appState, actions);
      executeSearch();
      return;
    }

    const simKind = e.target.closest('[data-sim-kind]')?.dataset.simKind;
    if (simKind && state.result) {
      const cand = simKind === 'best' ? state.result.best : state.result.average;
      actions.simulateHypotheticalSpouse(cand.birthPayload);
      return;
    }

    const simIdx = e.target.closest('[data-sim-idx]')?.dataset.simIdx;
    if (simIdx !== undefined && state.result) {
      const cand = state.result.topMatches[Number(simIdx)];
      if (cand) actions.simulateHypotheticalSpouse(cand.birthPayload);
      return;
    }

    if (e.target.closest('#sfRunBtn')) {
      executeSearch();
    }
  });

  host.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sfStateSelect') {
      query.state = t.value;
      executeSearch();
    } else if (t.id === 'sfMinGap') {
      query.minGap = Number(t.value);
      executeSearch();
    } else if (t.id === 'sfMaxGap') {
      query.maxGap = Number(t.value);
      executeSearch();
    } else if (t.id === 'sfStartDate') {
      query.startDate = t.value;
      executeSearch();
    } else if (t.id === 'sfEndDate') {
      query.endDate = t.value;
      executeSearch();
    } else if (t.id === 'sfSlots') {
      query.slotsPerDay = Number(t.value);
      executeSearch();
    }
  });

  const citySearch = host.querySelector('#sfCitySearch');
  if (citySearch) {
    citySearch.addEventListener('input', () => {
      query.cityFilter = citySearch.value;
      const grid = host.querySelector('.finder-chip-grid');
      if (grid) {
        const filtered = searchLocalPlaces(query.cityFilter, 18);
        grid.innerHTML = filtered
          .map(
            (p) => `<button type="button" class="finder-chip ${p.id === query.cityId ? 'active' : ''}" data-city-pick="${p.id}">${p.name}</button>`,
          )
          .join('');
      }
    });
  }

  // Run automatically on first open so users get immediate Rust WASM regression insights!
  if (!state.result && !state.loading) {
    executeSearch();
  }
}

function renderAnalysisTab(host, appState, actions) {
  const {profile, spouseProfile, isSimulatedSpouse, astro, spouseChartMode} = appState;
  const dark = isDarkTheme();
  const pal = getChartPalette(dark);

  if (!spouseProfile) {
    host.innerHTML = `
      <div class="stack" style="max-inline-size:780px;margin:8px auto">
        <section class="card" style="text-align:center;padding:28px 20px">
          <h2 style="font-size:clamp(1.2rem, 1rem + 0.9vw, 1.55rem);font-weight:800">Partner &amp; Joint Life Analysis</h2>
          <p style="color:var(--ink-sec);max-inline-size:600px;margin:10px auto 18px;font-size:13.5px">
            Enter a partner’s birth date, time, and birthplace to compare both charts side by side across shared calendar years.
          </p>
          <div class="grid-metrics" style="text-align:start;margin-bottom:20px">
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle)">
              <b style="color:var(--violet)">Ashtakoota (36 Points)</b>
              <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-sec)">All 8 Kootas (Varna, Vashya, Tara, Yoni, Maitri, Gana, Bhakoot, Nadi) with classical cancellations.</p>
            </div>
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle)">
              <b style="color:var(--accent)">Mutual Synastry &amp; D-9</b>
              <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-sec)">House activations by Jupiter, Venus, and Saturn, plus Kuja balance and Navamsha axis.</p>
            </div>
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle)">
              <b style="color:var(--good)">Joint Life Timeline</b>
              <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-sec)">Calendar-aligned dual Dasha curves showing shared peaks and mutual cushioning during Sade Sati.</p>
            </div>
          </div>
          <div class="row" style="justify-content:center;gap:10px">
            <button type="button" class="btn btn-primary" id="spEnterCustom">Enter Partner Birth Details</button>
          </div>
        </section>

        <details class="hypo-lab-disclosure">
          <summary>Advanced · Explore hypothetical match windows (experimental)</summary>
          <div class="hypo-lab-body">
            <span>Run a Rust WebAssembly + linear regression sweep across age gaps and regions to inspect hypothetical best and average birth windows for your chart.</span>
            <button type="button" class="btn btn-sm" id="spOpenFinder">Open Hypothetical Lab</button>
          </div>
        </details>
      </div>
    `;
    host.querySelector('#spEnterCustom').addEventListener('click', () => actions.openSpouseModal());
    host.querySelector('#spOpenFinder').addEventListener('click', () => actions.setSpouseTab('finder'));
    return;
  }

  const analysis = buildSpouseAnalysis(profile, spouseProfile, profile.settings);
  const {ashtakoota, kuja, synastry, jointTimeline} = analysis;
  const {points, startYear, endYear, jointEvents} = jointTimeline;
  const currYear = astro.cal.year + (astro.cal.month - 1) / 12;

  const W = 960;
  const H = 235;
  const PADL = 38;
  const PADR = 18;
  const PADT = 22;
  const PADB = 28;
  const PW = W - PADL - PADR;
  const PH = H - PADT - PADB;
  const X = (yr) => PADL + ((yr - startYear) / Math.max(1, endYear - startYear)) * PW;
  const Y = (s) => PADT + PH - ((s - 15) / 85) * PH;

  let jSvg = `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="${pal.bg}"/>`;
  for (const v of [30, 55, 80]) {
    const yy = Y(v);
    jSvg += `<line x1="${PADL}" y1="${yy.toFixed(1)}" x2="${W - PADR}" y2="${yy.toFixed(1)}" stroke="${pal.grid}" stroke-dasharray="3 3" stroke-width="1"/>`;
    jSvg += `<text x="${PADL - 6}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="600" fill="${pal.inkMute}">${v}</text>`;
  }

  const pPath = (k) => points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${X(pt.year).toFixed(1)} ${Y(pt[k]).toFixed(1)}`).join(' ');
  const combPath = pPath('combinedFlow');
  jSvg += `<path d="${combPath} L ${X(endYear).toFixed(1)} ${(PADT + PH).toFixed(1)} L ${X(startYear).toFixed(1)} ${(PADT + PH).toFixed(1)} Z" fill="${dark ? 'rgba(52,211,153,0.12)' : 'rgba(5,150,105,0.10)'}"/>`;
  jSvg += `<path d="${pPath('compA')}" fill="none" stroke="${pal.partnerA}" stroke-width="1.9" stroke-dasharray="5 3" opacity="0.9"/>`;
  jSvg += `<path d="${pPath('compB')}" fill="none" stroke="${pal.partnerB}" stroke-width="1.9" stroke-dasharray="5 3" opacity="0.9"/>`;
  jSvg += `<path d="${combPath}" fill="none" stroke="${pal.coupleFlow}" stroke-width="2.6"/>`;

  jSvg += `<line x1="${PADL}" y1="${PADT + PH}" x2="${W - PADR}" y2="${PADT + PH}" stroke="${pal.lineStrong}" stroke-width="1.2"/>`;
  for (let yr = Math.ceil(startYear / 5) * 5; yr <= endYear; yr += 5) {
    const x = X(yr);
    jSvg += `<line x1="${x.toFixed(1)}" y1="${PADT + PH}" x2="${x.toFixed(1)}" y2="${PADT + PH + 5}" stroke="${pal.lineStrong}" stroke-width="1"/>`;
    jSvg += `<text x="${x.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="${pal.inkSec}">${yr}</text>`;
  }

  for (const je of jointEvents) {
    const x = X(je.year);
    jSvg += `<circle data-joint-year="${je.year}" cx="${x.toFixed(1)}" cy="${(PADT + PH - 9).toFixed(1)}" r="5" fill="${pal.bg}" stroke="${je.color}" stroke-width="2" style="cursor:pointer"><title>${je.year}: ${je.title}</title></circle>`;
  }
  if (currYear >= startYear && currYear <= endYear) {
    const px = X(currYear);
    jSvg += `<line x1="${px.toFixed(1)}" y1="${PADT}" x2="${px.toFixed(1)}" y2="${PADT + PH}" stroke="${pal.accent}" stroke-width="2"/>`;
  }

  const pct = ashtakoota.total / 36;
  const circ = 2 * Math.PI * 44;

  host.innerHTML = `
    <div class="stack">
      ${
        isSimulatedSpouse
          ? `<div class="daily-banner">
              <span><b>Hypothetical Simulation:</b> Viewing discovered profile <b>${spouseProfile.birth.name}</b> (${spouseProfile.birth.date} ${spouseProfile.birth.time}, ${spouseProfile.birth.placeName}).</span>
              <div class="row" style="gap:6px">
                <button type="button" class="btn btn-sm" id="spBackFinder">← Back to Finder</button>
                <button type="button" class="btn btn-primary btn-sm" id="spSaveSim">Save as Partner</button>
              </div>
            </div>`
          : ''
      }

      <section class="card" aria-label="Partner Chart Summary">
        <div class="row" style="justify-content:space-between;align-items:center">
          <div>
            <h2 style="font-size:18px;font-weight:800">${profile.birth.name} &amp; ${spouseProfile.birth.name}</h2>
            <div style="font-size:12.5px;color:var(--ink-mute);margin-top:2px">
              <b>${profile.birth.name}:</b> ${RASHIS[profile.natal.lagna.rashi].sanskrit} Lagna · ${profile.natal.grahas[1].rashiName} Rashi · ${profile.natal.grahas[1].nakshatraName} P${profile.natal.grahas[1].pada} (${profile.birth.date})
              &nbsp;|&nbsp;
              <b>${spouseProfile.birth.name}:</b> ${RASHIS[spouseProfile.natal.lagna.rashi].sanskrit} Lagna · ${spouseProfile.natal.grahas[1].rashiName} Rashi · ${spouseProfile.natal.grahas[1].nakshatraName} P${spouseProfile.natal.grahas[1].pada} (${spouseProfile.birth.date})
            </div>
          </div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-primary btn-sm" id="spEditBtn">Edit Partner</button>
            <button type="button" class="btn btn-sm" id="spClearBtn">Clear</button>
          </div>
        </div>
      </section>

      <div class="grid-2">
        <section class="card" aria-label="Ashtakoota 36-Point Guna Milan">
          <div class="card-head">
            <h2 class="card-title">Ashtakoota Guna Milan (36 Points)</h2>
            <span class="badge badge-good">${ashtakoota.tier.label}</span>
          </div>
          <div class="row" style="gap:16px;align-items:center;margin-bottom:14px">
            <svg width="108" height="108" viewBox="0 0 108 108" role="img" aria-label="${ashtakoota.total} out of 36 Gunas" style="flex-shrink:0">
              <circle cx="54" cy="54" r="44" fill="none" stroke="${pal.line}" stroke-width="10"/>
              <circle cx="54" cy="54" r="44" fill="none" stroke="${ashtakoota.tier.color}" stroke-width="10" stroke-linecap="round"
                stroke-dasharray="${(circ * pct).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 54 54)"/>
              <text x="54" y="52" text-anchor="middle" font-size="22" font-weight="800" fill="${pal.ink}">${ashtakoota.total}</text>
              <text x="54" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pal.inkMute}">OUT OF 36</text>
            </svg>
            <div style="flex:1;min-inline-size:180px">
              <div style="font-size:13px;font-weight:700;color:var(--ink)">Kuja (Manglik) Balance Check</div>
              <p style="margin:3px 0 0;font-size:12.5px;color:var(--ink-sec)">${kuja.verdict}</p>
            </div>
          </div>

          <div class="stack" style="gap:7px">
            ${ashtakoota.kootas
              .map(
                (k) => `
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div class="row" style="justify-content:space-between">
                  <b style="font-size:12.5px">${k.name} <span style="font-weight:500;color:var(--ink-mute)">· ${k.pair}</span></b>
                  <span class="badge ${k.score / k.max >= 0.7 ? 'badge-good' : k.score / k.max >= 0.4 ? 'badge-gold' : 'badge-accent'}">${k.score} / ${k.max}</span>
                </div>
                <div style="font-size:11.5px;color:var(--ink-sec);margin-top:2px">${k.desc}</div>
              </div>`,
              )
              .join('')}
          </div>
        </section>

        <section class="card" aria-label="Mutual Planetary Synastry Insights">
          <div class="card-head">
            <h2 class="card-title">How Your Charts Activate Each Other (Mutual Synastry)</h2>
            <span class="badge badge-blue">D-1 &amp; D-9 Resonance</span>
          </div>
          <div class="stack" style="gap:10px">
            ${synastry
              .map(
                (s) => `
              <div style="padding:10px 12px;border-radius:9px;background:var(--bg-subtle);border-inline-start:3px solid ${s.color}">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.06em;color:${s.color}">${s.tag}</div>
                <div style="font-size:13.5px;font-weight:700;margin-top:2px">${s.title}</div>
                <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-sec)">${s.desc}</p>
              </div>`,
              )
              .join('')}
          </div>
        </section>
      </div>

      <section class="card" aria-label="Calendar-Aligned Joint Life-Unfolding Timeline">
        <div class="card-head">
          <div>
            <h2 class="card-title">Joint Life Timeline (${startYear}–${endYear})</h2>
            <div class="card-subtitle">Both charts aligned on shared calendar years</div>
          </div>
          <div class="row" style="gap:10px;font-size:11.5px;font-weight:700">
            <span style="color:${pal.coupleFlow}">━ Shared Household</span>
            <span style="color:${pal.partnerA}">┄ ${profile.birth.name}</span>
            <span style="color:${pal.partnerB}">┄ ${spouseProfile.birth.name}</span>
          </div>
        </div>

        <div class="table-wrap" style="border:0" tabindex="0" role="region" aria-label="Joint Life Curve">
          <svg id="jointTimelineSvg" viewBox="0 0 ${W} ${H}" style="width:100%;min-inline-size:600px;height:auto;display:block;cursor:pointer">${jSvg}</svg>
        </div>

        <div class="stack" style="gap:10px;margin-top:14px">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--ink-mute)">Key Shared Couple Chapters &amp; Mutual Cushioning Windows</div>
          ${jointEvents
            .map(
              (je) => `
            <article class="event-card" style="border-inline-start:4px solid ${je.color}">
              <div class="row" style="justify-content:space-between">
                <div>
                  <span class="badge" style="background:var(--bg-subtle);color:${je.color}">${je.type}</span>
                  <h3 style="font-size:14.5px;font-weight:800;margin-top:4px">${je.title}</h3>
                </div>
                <button type="button" class="btn btn-sm" data-joint-year="${je.year}">Jump to ${je.year}</button>
              </div>
              <div style="font-size:11.5px;font-weight:600;color:var(--ink-mute);margin-top:3px">${je.dashas}</div>
              <p style="margin:6px 0 0;font-size:13px;color:var(--ink-sec)">${je.summary}</p>
            </article>`,
            )
            .join('')}
        </div>
      </section>

      <section class="card" aria-label="Side-by-Side Partner Kundali Charts">
        <div class="card-head">
          <h2 class="card-title">Side-by-Side Kundali Comparison</h2>
          <div class="row" style="gap:4px">
            ${[
              ['north', 'North D-1'],
              ['south', 'South Rashi'],
              ['navamsha', 'Navamsha D-9 (Marriage)'],
            ]
              .map(([id, lbl]) => `<button type="button" class="btn btn-sm ${spouseChartMode === id ? 'active' : ''}" data-sp-chart="${id}">${lbl}</button>`)
              .join('')}
          </div>
        </div>
        <div class="grid-2">
          <div>
            <div style="font-size:12px;font-weight:700;text-align:center;margin-bottom:6px">${profile.birth.name}</div>
            <svg id="spChartA" viewBox="0 0 400 296" style="width:100%;max-inline-size:400px;margin:0 auto;display:block"></svg>
          </div>
          <div>
            <div style="font-size:12px;font-weight:700;text-align:center;margin-bottom:6px">${spouseProfile.birth.name}</div>
            <svg id="spChartB" viewBox="0 0 400 296" style="width:100%;max-inline-size:400px;margin:0 auto;display:block"></svg>
          </div>
        </div>
      </section>

      <details class="hypo-lab-disclosure">
        <summary>Advanced · Hypothetical match lab (WASM + linear regression)</summary>
        <div class="hypo-lab-body">
          <span>Compare hypothetical partner birth dates, times, and regions statistically against your natal chart.</span>
          <button type="button" class="btn btn-sm" id="spOpenFinderBottom">Open Hypothetical Lab</button>
        </div>
      </details>
    </div>
  `;

  renderKundali(host.querySelector('#spChartA'), profile.natal, profile.natal, spouseChartMode, -1, 400, 296);
  renderKundali(host.querySelector('#spChartB'), spouseProfile.natal, spouseProfile.natal, spouseChartMode, -1, 400, 296);

  host.querySelector('#spEditBtn').addEventListener('click', () => actions.openSpouseModal());
  host.querySelector('#spClearBtn').addEventListener('click', () => actions.clearSpouse());
  const openLabBottom = host.querySelector('#spOpenFinderBottom');
  if (openLabBottom) openLabBottom.addEventListener('click', () => actions.setSpouseTab('finder'));
  const backBtn = host.querySelector('#spBackFinder');
  if (backBtn) backBtn.addEventListener('click', () => actions.setSpouseTab('finder'));
  const saveSimBtn = host.querySelector('#spSaveSim');
  if (saveSimBtn) saveSimBtn.addEventListener('click', () => actions.saveSimulatedSpouse());

  host.addEventListener('click', (e) => {
    const cm = e.target.closest('[data-sp-chart]')?.dataset.spChart;
    if (cm) { actions.setSpouseChartMode(cm); return; }
    const jy = e.target.closest('[data-joint-year]')?.dataset.jointYear;
    if (jy) { actions.setDate(Number(jy), 6, 15); }
  });
}

export function renderSpouseView(container, appState, actions) {
  const {spouseTab} = appState;

  if (spouseTab === 'finder') {
    container.innerHTML = `
      <div class="stack">
        <div class="hypo-lab-bar">
          <div class="row" style="gap:8px;align-items:center">
            <button type="button" class="btn btn-sm" id="spReturnPartner">← Back to Partner</button>
            <span style="font-size:12px;color:var(--ink-mute)">Experimental Lab · Hypothetical Compatibility Explorer</span>
          </div>
          <button type="button" class="btn btn-sm" id="spTopEnterPartner">Enter Real Partner</button>
        </div>
        <div id="spSubHost"></div>
      </div>
    `;
    container.querySelector('#spReturnPartner').addEventListener('click', () => actions.setSpouseTab('analysis'));
    container.querySelector('#spTopEnterPartner').addEventListener('click', () => actions.openSpouseModal());
    renderFinderTab(container.querySelector('#spSubHost'), appState, actions);
    return;
  }

  renderAnalysisTab(container, appState, actions);
}
