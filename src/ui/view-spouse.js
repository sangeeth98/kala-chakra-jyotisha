// Partner Studio:
// 1) Primary View: Real Partner Analysis (36-Pt Ashtakoota, Kuja Balance, Mutual Synastry,
//    Calendar-Aligned Joint Life Timeline & Side-by-Side D-1/D-9 Kundalis)
// 2) Secondary Hidden Lab ("Advanced · Explore hypothetical match windows"):
//    Gamified 3D Interactive Globe + Global Hierarchical Multi-Select Region Explorer
//    (250 Countries -> 4,963 Native States/Prefectures/Counties -> 148,000+ Cities/Districts)
//    powered by Rust WebAssembly & Multivariate OLS Linear Regression.

import {RASHIS} from '../engine/ephemeris.js';
import {kootaName, nakshatraName, rashiName, t} from '../i18n/index.js';
import {
  loadCountryCities,
  loadGeoCore,
  searchGeoAtlas,
} from '../engine/geo-atlas.js';
import {estimateTimezone, reverseGeocode} from '../engine/places.js';
import {runHypotheticalSpouseSearch} from '../engine/spouse-search.js';
import {buildSpouseAnalysis} from '../engine/synastry.js';
import {createGlobe3D} from './globe-3d.js';
import {renderKundali} from './kundali.js';
import {getChartPalette, isDarkTheme} from './theme.js';

const finderCache = new Map();
const CONTINENTS = ['All', 'Asia', 'Europe', 'North America', 'South America', 'Africa', 'Oceania'];

function getFinderState(profile) {
  const key = `${profile.birth.jd}|${profile.birth.lat.toFixed(3)}|${profile.birth.lon.toFixed(3)}|${profile.settings.ayanamsha}`;
  if (!finderCache.has(key)) {
    const birthYear = profile.birth.year;
    finderCache.set(key, {
      query: {
        targets: [{kind: 'world', key: 'world', label: 'Entire World'}],
        dateMode: 'gap', // 'gap' | 'custom'
        minGap: -4,
        maxGap: 4,
        startDate: `${Math.max(1900, birthYear - 4)}-01-01`,
        endDate: `${Math.min(2030, birthYear + 4)}-12-31`,
        slotsPerDay: 6,
      },
      ui: {
        continent: 'All',
        browseLevel: 'countries', // 'countries' | 'admins' | 'cities'
        browseCc: null,
        browseAdminCode: null,
        browseFilter: '',
        globalSearch: '',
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

  const W = 760;
  const H = 224;
  let svg = `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="${pal.bg}"/>`;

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

  for (const v of [0, 25, 50, 75, 100]) {
    const x = hL + (v / 100) * hW;
    svg += `<text x="${x.toFixed(1)}" y="${hB + 14}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${pal.inkMute}">${v}</text>`;
  }

  const meanX = hL + (summary.meanScore / 100) * hW;
  const bestX = hL + (summary.maxScore / 100) * hW;
  svg += `<line x1="${meanX.toFixed(1)}" y1="${hT}" x2="${meanX.toFixed(1)}" y2="${hB}" stroke="${pal.partnerB}" stroke-width="1.8" stroke-dasharray="4 3"/>`;
  svg += `<text x="${Math.min(hR - 26, Math.max(hL + 26, meanX)).toFixed(1)}" y="${hT - 4}" text-anchor="middle" font-size="9" font-weight="800" fill="${pal.partnerB}">Avg μ ${summary.meanScore}</text>`;

  svg += `<line x1="${bestX.toFixed(1)}" y1="${hT}" x2="${bestX.toFixed(1)}" y2="${hB}" stroke="${pal.accent}" stroke-width="2"/>`;
  svg += `<text x="${Math.min(hR - 22, bestX - 4).toFixed(1)}" y="${hT + 11}" text-anchor="end" font-size="9" font-weight="800" fill="${pal.accent}">Best ${summary.maxScore}</text>`;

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
  svg += `<line x1="${sx(minAxis).toFixed(1)}" y1="${sy(minAxis).toFixed(1)}" x2="${sx(maxAxis).toFixed(1)}" y2="${sy(maxAxis).toFixed(1)}" stroke="${pal.accent}" stroke-width="1.6" stroke-dasharray="4 3"/>`;

  for (const pt of scatter) {
    const cx = sx(pt.predicted);
    const cy = sy(pt.actual);
    const col = pt.actual >= summary.p90 ? (dark ? '#34d399' : '#059669') : (dark ? '#60a5fa' : '#2563eb');
    svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.6" fill="${col}" opacity="0.65"/>`;
  }

  svg += `<circle cx="${sx(result.average.predY).toFixed(1)}" cy="${sy(result.average.score).toFixed(1)}" r="5" fill="${pal.partnerB}" stroke="${pal.bg}" stroke-width="1.5"/>`;
  svg += `<circle cx="${sx(result.best.predY).toFixed(1)}" cy="${sy(result.best.score).toFixed(1)}" r="5.5" fill="${pal.accent}" stroke="${pal.bg}" stroke-width="1.5"/>`;

  svg += `<text x="${(sL + sR) / 2}" y="${sB + 15}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${pal.inkMute}">Regression Predicted ŷ</text>`;
  svg += `<text x="${sL - 8}" y="${sB}" text-anchor="end" font-size="9" fill="${pal.inkMute}">${minAxis}</text>`;
  svg += `<text x="${sL - 8}" y="${sT + 6}" text-anchor="end" font-size="9" fill="${pal.inkMute}">100</text>`;
  svg += `<text x="${sL}" y="${sB + 14}" font-size="9" fill="${pal.inkMute}">${minAxis}</text>`;
  svg += `<text x="${sR}" y="${sB + 14}" text-anchor="end" font-size="9" fill="${pal.inkMute}">100</text>`;

  return svg;
}

// Stateful single-mount Hypothetical Spouse Lab controller (zero duplicate listeners!)
function mountFinderTab(host, appState, actions) {
  const {profile} = appState;
  const state = getFinderState(profile);
  const {query, ui} = state;
  const dark = isDarkTheme();

  let geoCore = null;
  let activeCityShard = null;
  let searchDebounce = null;

  // Mount static shell ONCE — only targeted inner containers re-render!
  host.innerHTML = `
    <div class="stack">
      <section class="card" aria-label="Gamified 3D Globe & Global Region Selector">
        <div class="card-head">
          <div>
            <h2 class="card-title">Hypothetical Spouse Compatibility Lab</h2>
            <div class="card-subtitle">Spin the 3D globe or drill into any country’s native states, prefectures, counties, and districts — powered by Rust WASM &amp; OLS Linear Regression</div>
          </div>
          <button type="button" id="sfRunBtn" class="btn btn-primary btn-sm">Run Search</button>
        </div>

        <!-- Selected Targets Tray (1-click remove on any chip, zero locked items!) -->
        <div id="sfTray" class="geo-tray"></div>

        <!-- 2-Column Gamified Command Deck: 3D Globe + Global Hierarchical Explorer -->
        <div class="geo-command-grid">
          <div id="sfGlobeHost"></div>

          <div class="geo-browser">
            <div class="geo-search-wrap">
              <input id="sfGlobalSearch" class="input" type="search" value="${ui.globalSearch}" placeholder="Search any country, state, prefecture, county, district, or city..." autocomplete="off" autocorrect="off" spellcheck="false"/>
              <div id="sfSearchDrops" class="search-results" hidden></div>
            </div>
            <div id="sfBrowserBody" class="geo-browser-body">
              <div style="padding:18px;font-size:12.5px;color:var(--ink-mute)">Loading global atlas (250 countries, 4,963 subdivisions)...</div>
            </div>
          </div>
        </div>

        <!-- Age Gap / Date Range & Birth-Time Sweep -->
        <div id="sfTimeHost" class="finder-time-grid" style="margin-top:14px"></div>
      </section>

      <div id="sfResultsHost" class="stack"></div>
    </div>
  `;

  const $ = (s) => host.querySelector(s);

  const globe = createGlobe3D($('#sfGlobeHost'), {
    onToggleCountry(cc) {
      if (!geoCore) return;
      const c = geoCore.countryByCc.get(cc);
      if (!c) return;
      toggleTarget({
        kind: 'country',
        key: `country:${c.cc}`,
        cc: c.cc,
        name: c.name,
        label: c.name,
        lat: c.lat,
        lon: c.lon,
        tz: c.tz,
      });
      // Also inspect this country in the side explorer so its states/prefectures/counties appear immediately!
      ui.browseLevel = 'admins';
      ui.browseCc = c.cc;
      ui.browseAdminCode = null;
      ui.browseFilter = '';
      renderBrowser();
      syncGlobe();
    },
    onToggleAdmin(item) {
      if (item.kind === 'city' || item.kind === 'pin') {
        toggleTarget(item);
      } else {
        toggleTarget({
          kind: 'admin',
          key: `admin:${item.cc}:${item.code}`,
          cc: item.cc,
          code: item.code,
          name: item.name,
          countryName: item.countryName,
          label: `${item.name}, ${item.countryName}`,
          lat: item.lat,
          lon: item.lon,
          tz: item.tz,
        });
      }
      renderBrowser();
      syncGlobe();
    },
    onInspectCountry(cc) {
      if (!geoCore?.countryByCc.has(cc)) return;
      const c = geoCore.countryByCc.get(cc);
      ui.browseLevel = 'admins';
      ui.browseCc = cc;
      ui.browseAdminCode = null;
      ui.browseFilter = '';
      globe.flyTo(c.lat, c.lon, c.cc === 'JP' || c.cc === 'GB' || c.cc === 'IN' ? 2.4 : 2.0);
      renderBrowser();
      syncGlobe();
    },
    async onDropPin(lat, lon) {
      const tz = estimateTimezone(lat, lon);
      const pinKey = `pin:${lat.toFixed(2)},${lon.toFixed(2)}`;
      const pinObj = {
        kind: 'pin',
        key: pinKey,
        name: `Pin (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`,
        label: `Pin (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`,
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        tz,
      };
      query.targets = query.targets.filter((t) => t.kind !== 'world' && t.key !== pinKey);
      query.targets.push(pinObj);
      renderTray();
      syncGlobe();
      scheduleSearch();
      const rev = await reverseGeocode(lat, lon);
      pinObj.name = rev.name;
      pinObj.label = rev.name;
      pinObj.tz = rev.tz;
      renderTray();
      syncGlobe();
    },
  });

  function hasTarget(key) {
    return query.targets.some((t) => t.key === key);
  }

  function toggleTarget(targetObj) {
    const exists = hasTarget(targetObj.key);
    if (targetObj.kind === 'world') {
      query.targets = [{kind: 'world', key: 'world', label: 'Entire World'}];
    } else if (exists) {
      // Cleanly remove — NEVER blocked from deselecting!
      query.targets = query.targets.filter((t) => t.key !== targetObj.key);
    } else {
      // Adding any specific region clears the broad "Entire World" placeholder automatically
      query.targets = [...query.targets.filter((t) => t.kind !== 'world'), targetObj];
    }
    renderTray();
    syncGlobe();
    scheduleSearch();
  }

  function syncGlobe() {
    globe.setState({
      home: {name: profile.birth.placeName, lat: profile.birth.lat, lon: profile.birth.lon},
      targets: query.targets,
      inspectCc: ui.browseCc,
      results: state.result,
    });
  }

  function renderTray() {
    const tray = $('#sfTray');
    if (!tray) return;
    const isWorld = query.targets.some((t) => t.kind === 'world');
    const count = query.targets.length;

    tray.innerHTML = `
      <div class="row" style="gap:6px;align-items:center;flex:1">
        <span style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:var(--ink-mute);text-transform:uppercase">SELECTED REGIONS:</span>
        ${
          count === 0
            ? `<span style="font-size:12px;color:var(--accent);font-weight:600">None selected — pick any country/prefecture/district below or click Entire World</span>`
            : query.targets
                .map(
                  (t) => `
              <button type="button" class="geo-sel-pill ${t.kind === 'world' ? 'world' : ''}" data-remove-key="${t.key}" title="Click to deselect ${t.label}">
                <span>${t.label}</span>
                <b aria-hidden="true">✕</b>
              </button>`,
                )
                .join('')
        }
      </div>
      <div class="row" style="gap:5px;flex-shrink:0">
        <button type="button" class="btn btn-sm ${isWorld ? 'active' : 'btn-subtle'}" data-tray-action="world">Entire World</button>
        ${count > 0 && !isWorld ? `<button type="button" class="btn btn-sm btn-subtle" data-tray-action="clear">Clear All</button>` : ''}
      </div>
    `;
  }

  function renderBrowser() {
    const body = $('#sfBrowserBody');
    if (!body || !geoCore) return;

    const qFilt = ui.browseFilter.trim().toLowerCase();

    // LEVEL 1: ALL 250 COUNTRIES WITH CONTINENT FILTER + DRILL-DOWN TO NATIVE SUBDIVISIONS
    if (ui.browseLevel === 'countries' || !ui.browseCc) {
      const priority = ['IN', 'JP', 'US', 'GB', 'CA', 'AU', 'DE', 'FR', 'SG', 'AE', 'KR', 'BR'];
      let list = geoCore.countries.filter((c) => ui.continent === 'All' || c.continent === ui.continent);
      if (qFilt) list = list.filter((c) => c.name.toLowerCase().includes(qFilt) || c.cc.toLowerCase() === qFilt);

      list = [...list].sort((a, b) => {
        const sa = hasTarget(`country:${a.cc}`) ? 0 : 1;
        const sb = hasTarget(`country:${b.cc}`) ? 0 : 1;
        if (sa !== sb) return sa - sb;
        const pa = priority.indexOf(a.cc);
        const pb = priority.indexOf(b.cc);
        if (pa >= 0 && pb >= 0) return pa - pb;
        if (pa >= 0) return -1;
        if (pb >= 0) return 1;
        return a.name.localeCompare(b.name);
      });

      body.innerHTML = `
        <div class="geo-browser-head">
          <div class="geo-cont-bar">
            ${CONTINENTS.map((cn) => `<button type="button" class="geo-mini-btn ${ui.continent === cn ? 'active' : ''}" data-cont="${cn}">${cn}</button>`).join('')}
          </div>
          <input id="sfBrowseFilter" class="input geo-filter-inp" type="search" value="${ui.browseFilter}" placeholder="Filter countries (${list.length})..."/>
        </div>
        <div class="geo-list" role="list">
          ${list
            .slice(0, 120)
            .map((c) => {
              const on = hasTarget(`country:${c.cc}`);
              const subCount = query.targets.filter((t) => (t.kind === 'admin' || t.kind === 'city') && t.cc === c.cc).length;
              return `
                <div class="geo-row ${on ? 'selected' : subCount > 0 ? 'partial' : ''}" role="listitem">
                  <button type="button" class="geo-row-toggle" data-toggle-cc="${c.cc}" aria-pressed="${on}">
                    <span class="geo-check" aria-hidden="true">${on ? '✓' : subCount > 0 ? '•' : ''}</span>
                    <span class="geo-row-name">${c.name} <small>${c.cc}</small></span>
                  </button>
                  ${
                    c.adminCount > 0
                      ? `<button type="button" class="geo-drill-btn" data-drill-cc="${c.cc}" title="Explore ${c.adminCount} ${c.adminLabel}s in ${c.name}">
                          ${subCount > 0 ? `<b>${subCount}</b> · ` : ''}${c.adminCount} ${c.adminLabel}s ▸
                        </button>`
                      : ''
                  }
                </div>`;
            })
            .join('')}
        </div>
      `;
      return;
    }

    const country = geoCore.countryByCc.get(ui.browseCc);
    if (!country) return;

    // LEVEL 2: NATIVE SUBDIVISIONS (States / Prefectures / Counties / Provinces / Emirates)
    if (ui.browseLevel === 'admins' || !ui.browseAdminCode) {
      let adms = geoCore.adminsByCc.get(country.cc) || [];
      if (qFilt) adms = adms.filter((a) => a.name.toLowerCase().includes(qFilt) || a.code.toLowerCase() === qFilt);
      const wholeOn = hasTarget(`country:${country.cc}`);

      body.innerHTML = `
        <div class="geo-browser-head">
          <div class="row" style="justify-content:space-between;align-items:center;gap:6px">
            <button type="button" class="geo-mini-btn" data-nav-back="countries">← All Countries</button>
            <b style="font-size:12.5px">${country.name} · ${adms.length} ${country.adminLabel}s</b>
            <button type="button" class="geo-mini-btn ${wholeOn ? 'active' : ''}" data-toggle-cc="${country.cc}">${wholeOn ? '✓ Whole Country' : '＋ Whole Country'}</button>
          </div>
          <input id="sfBrowseFilter" class="input geo-filter-inp" type="search" value="${ui.browseFilter}" placeholder="Filter ${country.adminLabel.toLowerCase()}s in ${country.name}..."/>
        </div>
        <div class="geo-list" role="list">
          ${adms
            .map((a) => {
              const key = `admin:${a.cc}:${a.code}`;
              const on = hasTarget(key);
              const cityCnt = query.targets.filter((t) => t.kind === 'city' && t.cc === a.cc && t.stateCode === a.code).length;
              return `
                <div class="geo-row ${on ? 'selected' : cityCnt > 0 ? 'partial' : ''}" role="listitem">
                  <button type="button" class="geo-row-toggle" data-toggle-adm="${a.cc}|${a.code}" aria-pressed="${on}">
                    <span class="geo-check" aria-hidden="true">${on ? '✓' : cityCnt > 0 ? '•' : ''}</span>
                    <span class="geo-row-name">${a.name}</span>
                  </button>
                  <button type="button" class="geo-drill-btn" data-drill-adm="${a.cc}|${a.code}" title="Explore ${country.childLabel}s inside ${a.name}">
                    ${cityCnt > 0 ? `<b>${cityCnt}</b> · ` : ''}${country.childLabel}s ▸
                  </button>
                </div>`;
            })
            .join('')}
        </div>
      `;
      return;
    }

    // LEVEL 3: DISTRICTS / CITIES / WARDS INSIDE THE CHOSEN STATE / PREFECTURE / COUNTY
    const adm = geoCore.adminByKey.get(`${country.cc}:${ui.browseAdminCode}`);
    const admName = adm?.name || ui.browseAdminCode;
    const admKey = `admin:${country.cc}:${ui.browseAdminCode}`;
    const admOn = hasTarget(admKey);
    const rawCities = activeCityShard?.byState.get(ui.browseAdminCode) || [];
    const cities = qFilt ? rawCities.filter((ct) => ct.name.toLowerCase().includes(qFilt)) : rawCities;

    body.innerHTML = `
      <div class="geo-browser-head">
        <div class="row" style="justify-content:space-between;align-items:center;gap:6px">
          <button type="button" class="geo-mini-btn" data-nav-back="admins">← ${country.name}</button>
          <b style="font-size:12.5px">${admName} (${cities.length})</b>
          <button type="button" class="geo-mini-btn ${admOn ? 'active' : ''}" data-toggle-adm="${country.cc}|${ui.browseAdminCode}">${admOn ? `✓ Whole ${country.adminLabel}` : `＋ Whole ${country.adminLabel}`}</button>
        </div>
        <input id="sfBrowseFilter" class="input geo-filter-inp" type="search" value="${ui.browseFilter}" placeholder="Filter ${country.childLabel.toLowerCase()}s in ${admName}..."/>
      </div>
      <div class="geo-list" role="list">
        ${
          cities.length === 0
            ? `<div style="padding:14px;font-size:12px;color:var(--ink-mute)">No sub-cities listed for this ${country.adminLabel.toLowerCase()} — select the whole ${country.adminLabel.toLowerCase()} above or drop a pin on the 3D globe.</div>`
            : cities
                .slice(0, 180)
                .map((ct) => {
                  const key = `city:${ct.cc}:${ct.stateCode}:${ct.name}`;
                  const on = hasTarget(key);
                  return `
                    <div class="geo-row ${on ? 'selected' : ''}" role="listitem">
                      <button type="button" class="geo-row-toggle" data-toggle-city="${ct.cc}|${ct.stateCode}|${ct.name}|${ct.lat}|${ct.lon}|${ct.tz}" aria-pressed="${on}">
                        <span class="geo-check" aria-hidden="true">${on ? '✓' : ''}</span>
                        <span class="geo-row-name">${ct.name} <small>${ct.lat.toFixed(1)}°, ${ct.lon.toFixed(1)}°</small></span>
                      </button>
                    </div>`;
                })
                .join('')
        }
      </div>
    `;
  }

  function renderTimePanel() {
    const el = $('#sfTimeHost');
    if (!el) return;
    el.innerHTML = `
      <div class="stack" style="gap:8px">
        <div class="row" style="justify-content:space-between;align-items:center">
          <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:var(--ink-sec);text-transform:uppercase">Age Gap / Birth Date Window</span>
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
              <label for="sfMinGap">Younger Bound (yrs)</label>
              <input id="sfMinGap" class="input" type="number" min="-15" max="15" step="1" value="${query.minGap}"/>
            </div>
            <div class="field">
              <label for="sfMaxGap">Older Bound (yrs)</label>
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
        <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:var(--ink-sec);text-transform:uppercase">Birth-Time Lagna Sweep</span>
        <div class="field">
          <label for="sfSlots">Daily Time-of-Birth Granularity</label>
          <select id="sfSlots" class="input">
            <option value="4" ${query.slotsPerDay === 4 ? 'selected' : ''}>4 times/day (every 6h · Fastest)</option>
            <option value="6" ${query.slotsPerDay === 6 ? 'selected' : ''}>6 times/day (every 4h · Balanced)</option>
            <option value="12" ${query.slotsPerDay === 12 ? 'selected' : ''}>12 Lagnas/day (every 2h · Full Ascendant Sweep)</option>
          </select>
        </div>
        <div style="font-size:11.5px;color:var(--ink-mute)">
          Sweeps rising Lagnas across every selected region in a background Rust WebAssembly worker.
        </div>
      </div>
    `;
  }

  function renderResults() {
    const outEl = $('#sfResultsHost');
    if (!outEl) return;

    if (query.targets.length === 0) {
      outEl.innerHTML = `<section class="card" style="text-align:center;padding:24px 18px;color:var(--ink-sec)">Select at least one country, state/prefecture, district, or <b>Entire World</b> above to run the compatibility regression.</section>`;
      return;
    }
    if (state.loading && !state.result) {
      outEl.innerHTML = `<section class="card" style="text-align:center;padding:30px 18px"><div style="font-size:14px;font-weight:700">Running Rust WebAssembly compatibility sweep &amp; OLS regression...</div></section>`;
      return;
    }
    if (state.error) {
      outEl.innerHTML = `<section class="card" style="border-color:var(--accent)"><b>Search failed:</b> ${state.error}</section>`;
      return;
    }
    if (!state.result) {
      outEl.innerHTML = '';
      return;
    }

    const res = state.result;
    const {summary, regression, best, average, topMatches} = res;
    const liftPts = (best.score - summary.meanScore).toFixed(1);
    const maxImpact = Math.max(1, ...regression.rankedDrivers.map((d) => Math.abs(d.stdImpact)));
    const eqTerms = regression.features
      .slice(0, 4)
      .map((f) => `${f.beta >= 0 ? '+' : ''}${f.beta}·${f.short}`)
      .join(' ');

    outEl.innerHTML = `
      <div class="finder-status-bar" role="status">
        <div class="row" style="gap:6px">
          <span class="badge badge-good">${res.engine} · ${res.elapsedMs} ms</span>
          <span class="badge badge-blue">${summary.evaluated.toLocaleString()} hypothetical charts</span>
          <span class="badge badge-mute">${res.locationCount} ${res.locationCount === 1 ? 'location' : 'locations'} · ${res.windowLabel}</span>
        </div>
        <span style="font-size:11.5px;color:var(--ink-mute)">Linear Fit R² = <b>${summary.rSquared.toFixed(3)}</b> · RMSE ${summary.rmse} pts</span>
      </div>

      <div class="grid-2">
        <section class="card finder-hero-best" aria-label="Strongest Regional Compatibility Cohort Window">
          <div class="card-head">
            <div>
              <span class="badge badge-good">${t('sp.strongestCohort').toUpperCase()} (+${liftPts})</span>
              <h3 style="font-size:15.5px;font-weight:800;margin-top:5px">${best.regionSummary}</h3>
              <div class="card-subtitle">${t('term.born')} <b>${best.dateWindow}</b> · <b>${best.timeWindow}</b> (${formatAgeGap(best.ageGap)})</div>
            </div>
            <div style="text-align:end">
              <div class="finder-big-score" style="color:var(--good)">${best.scoreHigh}</div>
              <div style="font-size:10.5px;font-weight:700;color:var(--ink-mute)">Band ${best.scoreRange} · ŷ ${best.predY}</div>
            </div>
          </div>

          <p style="margin:0 0 10px;font-size:12.5px;color:var(--ink-sec);line-height:1.45">
            People born across <b>${best.regionSummary}</b> during <b>${best.dateWindow}</b> around <b>${best.timeWindow}</b> (${best.favorableLagnas.join(' / ')} Lagna band) hit ${best.cohortHits} high-affinity windows with ${best.kujaLabel.toLowerCase()}.
          </p>

          <div class="finder-hero-metrics">
            <div class="metric-tile">
              <div class="metric-k">${t('term.ashtakoota').toUpperCase()}</div>
              <div class="metric-v">${best.gunaRange} / 36</div>
              <div class="metric-s">${t('sp.colGunaBand')}</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">${t('term.lagna').toUpperCase()}</div>
              <div class="metric-v" style="font-size:13px">${best.favorableLagnas.slice(0, 2).join(' · ')}</div>
              <div class="metric-s">D-9: ${rashiName(best.navLagna)}</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">${t('term.janmaNakshatra').toUpperCase()}</div>
              <div class="metric-v">${nakshatraName(best.nakshatra)} P${best.pada}</div>
              <div class="metric-s">${rashiName(best.moonRashi)} ${t('term.rashi')}</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">${t('term.kujaDosha').toUpperCase()}</div>
              <div class="metric-v" style="font-size:13px">${best.kujaLabel.includes('Balanced') ? 'Balanced' : best.kujaLabel.includes('No Kuja') ? 'Clear' : 'Review'}</div>
              <div class="metric-s">${best.kujaLabel}</div>
            </div>
          </div>

          <div class="row" style="justify-content:flex-end;margin-top:12px">
            <button type="button" class="btn btn-primary btn-sm" data-sim-kind="best">Inspect Representative Chart →</button>
          </div>
        </section>

        <section class="card finder-hero-avg" aria-label="Typical Population Baseline Cohort">
          <div class="card-head">
            <div>
              <span class="badge badge-blue">${t('sp.typicalCohort').toUpperCase()}</span>
              <h3 style="font-size:15.5px;font-weight:800;margin-top:5px">${average.regionSummary}</h3>
              <div class="card-subtitle">${average.dateWindow} · <b>${average.timeWindow}</b></div>
            </div>
            <div style="text-align:end">
              <div class="finder-big-score" style="color:var(--blue)">${summary.meanScore}</div>
              <div style="font-size:10.5px;font-weight:700;color:var(--ink-mute)">σ = ±${summary.stdScore} · ŷ ${summary.predAvgY}</div>
            </div>
          </div>

          <p style="margin:0 0 10px;font-size:12.5px;color:var(--ink-sec);line-height:1.45">
            An average profile across your selected region &amp; age span scores <b>${Math.max(10, summary.meanScore - summary.stdScore * 0.5).toFixed(0)} – ${Math.min(99, summary.meanScore + summary.stdScore * 0.5).toFixed(0)}</b> with ~<b>${summary.meanGuna}/36</b> Gunas. Top 10% cohorts clear <b>${summary.p90}+</b>.
          </p>

          <div class="finder-hero-metrics">
            <div class="metric-tile">
              <div class="metric-k">AVG ASHTAKOOTA</div>
              <div class="metric-v">${summary.meanGuna} / 36</div>
              <div class="metric-s">Sampled: ${average.guna36}/36</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">SAMPLE LAGNA &amp; D-9</div>
              <div class="metric-v">${average.lagnaName}</div>
              <div class="metric-s">D-9: ${average.navLagnaName}</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">SAMPLE STAR</div>
              <div class="metric-v">${average.nakshatraName} P${average.pada}</div>
              <div class="metric-s">${average.moonRashiName} Rashi</div>
            </div>
            <div class="metric-tile">
              <div class="metric-k">FULL RANGE</div>
              <div class="metric-v">${summary.minScore} – ${summary.maxScore}</div>
              <div class="metric-s">Top 10%: ${summary.p90}+</div>
            </div>
          </div>

          <div class="row" style="justify-content:flex-end;margin-top:12px">
            <button type="button" class="btn btn-sm" data-sim-kind="avg">Compare Baseline Chart →</button>
          </div>
        </section>
      </div>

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

      <section class="card" aria-label="Top Ranked Regional Birth Cohort Windows">
        <div class="card-head">
          <div>
            <h3 class="card-title">${t('sp.topCohorts', {n: topMatches.length})}</h3>
            <div class="card-subtitle">Date ranges, local birth-time bands, and strongest matching districts/states</div>
          </div>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Top Regional Birth Cohort Windows">
          <table class="data-table stackable">
            <thead>
              <tr>
                <th>#</th>
                <th>${t('sp.colDateWindow')}</th>
                <th>${t('sp.colTimeBand')}</th>
                <th>${t('sp.colRegions')}</th>
                <th>${t('sp.colChartBand')}</th>
                <th>${t('sp.colGunaBand')}</th>
                <th>${t('sp.colScoreBand')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${topMatches
                .map(
                  (m, i) => `
                <tr>
                  <th data-label="#">#${i + 1}</th>
                  <td data-label="${t('sp.colDateWindow')}"><b>${m.dateWindow}</b> <span class="badge badge-mute" style="margin-inline-start:4px">${formatAgeGap(m.ageGap)}</span></td>
                  <td data-label="${t('sp.colTimeBand')}"><span class="mono" style="font-size:11.5px;font-weight:700">${m.timeWindow}</span></td>
                  <td data-label="${t('sp.colRegions')}">${m.regionSummary}</td>
                  <td data-label="${t('sp.colChartBand')}">${m.favorableLagnas.slice(0, 2).join('/')} · <b>${nakshatraName(m.nakshatra)} P${m.pada}</b></td>
                  <td data-label="${t('sp.colGunaBand')}"><b>${m.gunaRange}</b> / 36</td>
                  <td data-label="${t('sp.colScoreBand')}"><b style="color:var(--good)">${m.scoreRange}</b> <span style="color:var(--ink-mute);font-size:11px">(ŷ ${m.predY})</span></td>
                  <td data-label=""><button type="button" class="btn btn-sm btn-primary" data-sim-idx="${i}">${t('sp.sampleChart')}</button></td>
                </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  async function executeSearch() {
    if (query.targets.length === 0) {
      state.result = null;
      state.loading = false;
      renderResults();
      syncGlobe();
      return;
    }
    state.loading = true;
    state.error = null;
    const btn = $('#sfRunBtn');
    if (btn) btn.textContent = 'Computing...';
    if (!state.result) renderResults();
    try {
      const res = await runHypotheticalSpouseSearch(profile, query);
      if (res.stale || !host.isConnected) return;
      state.result = res;
      state.loading = false;
      renderResults();
      syncGlobe();
      if (btn) btn.textContent = 'Run Search';
    } catch (err) {
      state.loading = false;
      state.error = err?.message || 'Unable to run search';
      renderResults();
      if (btn) btn.textContent = 'Run Search';
    }
  }

  function scheduleSearch() {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => executeSearch(), 180);
  }

  // Global search dropdown handler (searches all 250 countries + 4,963 states/prefectures/counties + loaded shards!)
  const globalSearchInput = $('#sfGlobalSearch');
  const searchDrops = $('#sfSearchDrops');
  const renderSearchDrops = () => {
    const q = globalSearchInput.value.trim();
    ui.globalSearch = q;
    if (q.length < 2) {
      searchDrops.hidden = true;
      searchDrops.innerHTML = '';
      return;
    }
    const items = searchGeoAtlas(q, {limit: 12});
    if (!items.length) {
      searchDrops.hidden = true;
      return;
    }
    searchDrops.hidden = false;
    searchDrops._items = items;
    searchDrops.innerHTML = items
      .map((it, idx) => {
        const on = hasTarget(it.key);
        return `
          <button type="button" class="search-item" data-gsearch-idx="${idx}">
            <span><b>${on ? '✓ ' : ''}${it.label}</b> <span style="color:var(--ink-mute);font-size:11px">· ${it.subtitle}</span></span>
            <span class="badge ${on ? 'badge-good' : 'badge-mute'}">${on ? 'Selected' : '＋ Add'}</span>
          </button>`;
      })
      .join('');
  };
  globalSearchInput.addEventListener('input', renderSearchDrops);

  // SINGLE delegated event listener attached ONCE to host (ZERO listener stacking!)
  host.addEventListener('click', async (e) => {
    // 1. Search result click -> toggle item & fly 3D globe!
    const gsIdx = e.target.closest('[data-gsearch-idx]')?.dataset.gsearchIdx;
    if (gsIdx !== undefined) {
      const it = searchDrops._items?.[Number(gsIdx)];
      if (it) {
        toggleTarget(it);
        globe.flyTo(it.lat, it.lon, it.kind === 'country' ? 2.0 : 2.6);
        if (it.kind === 'country') {
          ui.browseLevel = 'admins';
          ui.browseCc = it.cc;
          ui.browseAdminCode = null;
        }
        renderSearchDrops();
        renderBrowser();
      }
      return;
    }

    // 2. Selected tray pill removal or World/Clear buttons
    const remKey = e.target.closest('[data-remove-key]')?.dataset.removeKey;
    if (remKey) {
      query.targets = query.targets.filter((t) => t.key !== remKey);
      renderTray();
      renderBrowser();
      syncGlobe();
      scheduleSearch();
      return;
    }

    const trayAct = e.target.closest('[data-tray-action]')?.dataset.trayAction;
    if (trayAct === 'world') {
      query.targets = [{kind: 'world', key: 'world', label: 'Entire World'}];
      ui.browseLevel = 'countries';
      ui.browseCc = null;
      ui.browseAdminCode = null;
      globe.flyTo(20, 55, 1.05);
      renderTray();
      renderBrowser();
      syncGlobe();
      scheduleSearch();
      return;
    }
    if (trayAct === 'clear') {
      query.targets = [];
      renderTray();
      renderBrowser();
      syncGlobe();
      executeSearch();
      return;
    }

    // 3. Browser continent filter
    const cont = e.target.closest('[data-cont]')?.dataset.cont;
    if (cont) {
      ui.continent = cont;
      renderBrowser();
      return;
    }

    // 4. Browser back navigation
    const back = e.target.closest('[data-nav-back]')?.dataset.navBack;
    if (back === 'countries') {
      ui.browseLevel = 'countries';
      ui.browseCc = null;
      ui.browseAdminCode = null;
      ui.browseFilter = '';
      renderBrowser();
      syncGlobe();
      return;
    }
    if (back === 'admins') {
      ui.browseLevel = 'admins';
      ui.browseAdminCode = null;
      ui.browseFilter = '';
      renderBrowser();
      syncGlobe();
      return;
    }

    // 5. Toggle whole country
    const tCc = e.target.closest('[data-toggle-cc]')?.dataset.toggleCc;
    if (tCc && geoCore) {
      const c = geoCore.countryByCc.get(tCc);
      if (c) {
        toggleTarget({
          kind: 'country',
          key: `country:${c.cc}`,
          cc: c.cc,
          name: c.name,
          label: c.name,
          lat: c.lat,
          lon: c.lon,
          tz: c.tz,
        });
        if (hasTarget(`country:${c.cc}`)) globe.flyTo(c.lat, c.lon, 2.0);
        renderBrowser();
      }
      return;
    }

    // 6. Drill into country's native States / Prefectures / Counties
    const dCc = e.target.closest('[data-drill-cc]')?.dataset.drillCc;
    if (dCc && geoCore) {
      const c = geoCore.countryByCc.get(dCc);
      if (c) {
        ui.browseLevel = 'admins';
        ui.browseCc = c.cc;
        ui.browseAdminCode = null;
        ui.browseFilter = '';
        globe.flyTo(c.lat, c.lon, c.cc === 'JP' || c.cc === 'GB' || c.cc === 'IN' ? 2.45 : 2.1);
        renderBrowser();
        syncGlobe();
        // Preload this country's city/district shard silently in background!
        loadCountryCities(c.cc).then((sh) => {
          if (ui.browseCc === c.cc) activeCityShard = sh;
        });
      }
      return;
    }

    // 7. Toggle native State / Prefecture / County
    const tAdm = e.target.closest('[data-toggle-adm]')?.dataset.toggleAdm;
    if (tAdm && geoCore) {
      const [cc, code] = tAdm.split('|');
      const adm = geoCore.adminByKey.get(`${cc}:${code}`);
      if (adm) {
        toggleTarget({
          kind: 'admin',
          key: `admin:${adm.cc}:${adm.code}`,
          cc: adm.cc,
          code: adm.code,
          name: adm.name,
          countryName: adm.countryName,
          label: `${adm.name}, ${adm.countryName}`,
          lat: adm.lat,
          lon: adm.lon,
          tz: adm.tz,
        });
        if (hasTarget(`admin:${adm.cc}:${adm.code}`)) globe.flyTo(adm.lat, adm.lon, 2.65);
        renderBrowser();
      }
      return;
    }

    // 8. Drill into Districts / Cities inside a State / Prefecture / County
    const dAdm = e.target.closest('[data-drill-adm]')?.dataset.drillAdm;
    if (dAdm && geoCore) {
      const [cc, code] = dAdm.split('|');
      const adm = geoCore.adminByKey.get(`${cc}:${code}`);
      ui.browseLevel = 'cities';
      ui.browseCc = cc;
      ui.browseAdminCode = code;
      ui.browseFilter = '';
      if (adm) globe.flyTo(adm.lat, adm.lon, 2.8);
      activeCityShard = await loadCountryCities(cc);
      renderBrowser();
      syncGlobe();
      return;
    }

    // 9. Toggle specific District / City
    const tCity = e.target.closest('[data-toggle-city]')?.dataset.toggleCity;
    if (tCity && geoCore) {
      const [cc, stateCode, name, latS, lonS, tzS] = tCity.split('|');
      const adm = geoCore.adminByKey.get(`${cc}:${stateCode}`);
      const c = geoCore.countryByCc.get(cc);
      const lat = Number(latS);
      const lon = Number(lonS);
      const tz = Number(tzS);
      const label = adm ? `${name}, ${adm.name}, ${c?.name || cc}` : `${name}, ${c?.name || cc}`;
      toggleTarget({
        kind: 'city',
        key: `city:${cc}:${stateCode}:${name}`,
        cc,
        stateCode,
        name,
        countryName: c?.name || cc,
        label,
        lat,
        lon,
        tz,
      });
      if (hasTarget(`city:${cc}:${stateCode}:${name}`)) globe.flyTo(lat, lon, 3.0);
      renderBrowser();
      return;
    }

    // 10. Age gap / date mode controls
    const dmode = e.target.closest('[data-sf-dmode]')?.dataset.sfDmode;
    if (dmode && dmode !== query.dateMode) {
      query.dateMode = dmode;
      renderTimePanel();
      return;
    }
    const gPreset = e.target.closest('[data-gap-preset]')?.dataset.gapPreset;
    if (gPreset) {
      const [lo, hi] = gPreset.split(',').map(Number);
      query.minGap = lo;
      query.maxGap = hi;
      renderTimePanel();
      scheduleSearch();
      return;
    }

    // 11. Simulate discovered match in full Partner Analysis
    const simKind = e.target.closest('[data-sim-kind]')?.dataset.simKind;
    if (simKind && state.result) {
      const cand = simKind === 'best' ? state.result.best : state.result.average;
      globe.destroy();
      actions.simulateHypotheticalSpouse(cand.birthPayload);
      return;
    }
    const simIdx = e.target.closest('[data-sim-idx]')?.dataset.simIdx;
    if (simIdx !== undefined && state.result) {
      const cand = state.result.topMatches[Number(simIdx)];
      if (cand) {
        globe.destroy();
        actions.simulateHypotheticalSpouse(cand.birthPayload);
      }
      return;
    }

    if (e.target.closest('#sfRunBtn')) {
      executeSearch();
    }
  });

  host.addEventListener('input', (e) => {
    if (e.target.id === 'sfBrowseFilter') {
      ui.browseFilter = e.target.value;
      const caret = e.target.selectionStart;
      renderBrowser();
      const inp = $('#sfBrowseFilter');
      if (inp) {
        inp.focus();
        try { inp.setSelectionRange(caret, caret); } catch {}
      }
    }
  });

  host.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sfMinGap') { query.minGap = Number(t.value); scheduleSearch(); }
    else if (t.id === 'sfMaxGap') { query.maxGap = Number(t.value); scheduleSearch(); }
    else if (t.id === 'sfStartDate') { query.startDate = t.value; scheduleSearch(); }
    else if (t.id === 'sfEndDate') { query.endDate = t.value; scheduleSearch(); }
    else if (t.id === 'sfSlots') { query.slotsPerDay = Number(t.value); scheduleSearch(); }
  });

  // Initial render + load open geo atlas
  renderTray();
  renderTimePanel();
  renderResults();
  syncGlobe();

  loadGeoCore().then(async (core) => {
    geoCore = core;
    if (ui.browseCc) {
      activeCityShard = await loadCountryCities(ui.browseCc);
    }
    renderBrowser();
    syncGlobe();
    if (!state.result && !state.loading && query.targets.length > 0) {
      executeSearch();
    }
  });

  return globe;
}

function renderAnalysisTab(host, appState, actions) {
  const {profile, spouseProfile, isSimulatedSpouse, astro, spouseChartMode} = appState;
  const dark = isDarkTheme();
  const pal = getChartPalette(dark);

  if (!spouseProfile) {
    host.innerHTML = `
      <div class="stack" style="max-inline-size:780px;margin:8px auto">
        <section class="card" style="text-align:center;padding:28px 20px">
          <h2 style="font-size:clamp(1.2rem, 1rem + 0.9vw, 1.55rem);font-weight:800">${t('drawer.spouse.title')}</h2>
          <p style="color:var(--ink-sec);max-inline-size:600px;margin:10px auto 18px;font-size:13.5px">
            ${t('drawer.spouse.sub')}
          </p>
          <div class="grid-metrics" style="text-align:start;margin-bottom:20px">
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle)">
              <b style="color:var(--violet)">${t('sp.ashtakootaTitle')}</b>
              <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-sec)">${['varna', 'vashya', 'tara', 'yoni', 'maitri', 'gana', 'bhakoot', 'nadi'].map((id) => kootaName(id)).join(' · ')}</p>
            </div>
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle)">
              <b style="color:var(--accent)">${t('term.kujaDosha')} &amp; D-9</b>
              <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-sec)">House activations by Jupiter, Venus, and Saturn, plus Kuja balance and Navamsha axis.</p>
            </div>
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle)">
              <b style="color:var(--good)">${t('nav.timeline')}</b>
              <p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-sec)">Calendar-aligned dual Dasha curves showing shared peaks and mutual cushioning during Sade Sati.</p>
            </div>
          </div>
          <div class="row" style="justify-content:center;gap:10px">
            <button type="button" class="btn btn-primary" id="spEnterCustom">${t('sp.enterPartner')}</button>
          </div>
        </section>

        <details class="hypo-lab-disclosure">
          <summary>${t('sp.advancedLab')}</summary>
          <div class="hypo-lab-body">
            <span>Spin a 3D globe to pick countries, states, prefectures, or districts and run a Rust WASM + linear regression sweep for regional cohort windows.</span>
            <button type="button" class="btn btn-sm" id="spOpenFinder">${t('sp.openLab')}</button>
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
              <span><b>Cohort Sample Simulation:</b> ${
                spouseProfile.birth.hypotheticalMeta?.dateWindow
                  ? `<b>${spouseProfile.birth.hypotheticalMeta.regionSummary}</b> · Window <b>${spouseProfile.birth.hypotheticalMeta.dateWindow}</b> (${spouseProfile.birth.hypotheticalMeta.timeWindow}) — sample chart ${spouseProfile.birth.date} ${spouseProfile.birth.time}.`
                  : `Viewing representative profile <b>${spouseProfile.birth.name}</b> (${spouseProfile.birth.date} ${spouseProfile.birth.time}, ${spouseProfile.birth.placeName}).`
              }</span>
              <div class="row" style="gap:6px">
                <button type="button" class="btn btn-sm" id="spBackFinder">← Back to Lab</button>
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
              <b>${profile.birth.name}:</b> ${rashiName(profile.natal.lagna.rashi)} ${t('term.lagna')} · ${rashiName(profile.natal.grahas[1].rashi)} ${t('term.rashi')} · ${nakshatraName(profile.natal.grahas[1].nakshatra)} P${profile.natal.grahas[1].pada} (${profile.birth.date})
              &nbsp;|&nbsp;
              <b>${spouseProfile.birth.name}:</b> ${rashiName(spouseProfile.natal.lagna.rashi)} ${t('term.lagna')} · ${rashiName(spouseProfile.natal.grahas[1].rashi)} ${t('term.rashi')} · ${nakshatraName(spouseProfile.natal.grahas[1].nakshatra)} P${spouseProfile.natal.grahas[1].pada} (${spouseProfile.birth.date})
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
            <h2 class="card-title">${t('sp.ashtakootaTitle')}</h2>
            <span class="badge badge-good">${ashtakoota.tier.label}</span>
          </div>
          <div class="row" style="gap:16px;align-items:center;margin-bottom:14px">
            <svg width="108" height="108" viewBox="0 0 108 108" role="img" aria-label="${ashtakoota.total} out of 36 Gunas" style="flex-shrink:0">
              <circle cx="54" cy="54" r="44" fill="none" stroke="${pal.line}" stroke-width="10"/>
              <circle cx="54" cy="54" r="44" fill="none" stroke="${ashtakoota.tier.color}" stroke-width="10" stroke-linecap="round"
                stroke-dasharray="${(circ * pct).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 54 54)"/>
              <text x="54" y="52" text-anchor="middle" font-size="22" font-weight="800" fill="${pal.ink}">${ashtakoota.total}</text>
              <text x="54" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="${pal.inkMute}">/ 36</text>
            </svg>
            <div style="flex:1;min-inline-size:180px">
              <div style="font-size:13px;font-weight:700;color:var(--ink)">${t('term.kujaDosha')}</div>
              <p style="margin:3px 0 0;font-size:12.5px;color:var(--ink-sec)">${kuja.verdict}</p>
            </div>
          </div>

          <div class="stack" style="gap:7px">
            ${ashtakoota.kootas
              .map(
                (k) => `
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div class="row" style="justify-content:space-between">
                  <b style="font-size:12.5px">${kootaName(k.name)} <span style="font-weight:500;color:var(--ink-mute)">· ${k.pair}</span></b>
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
        <summary>Advanced · Hypothetical match lab (3D Globe + WASM linear regression)</summary>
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
            <span style="font-size:12px;color:var(--ink-mute)">Experimental Lab · 3D Globe &amp; Hypothetical Compatibility Explorer</span>
          </div>
          <button type="button" class="btn btn-sm" id="spTopEnterPartner">Enter Real Partner</button>
        </div>
        <div id="spSubHost"></div>
      </div>
    `;
    const globe = mountFinderTab(container.querySelector('#spSubHost'), appState, actions);
    container.querySelector('#spReturnPartner').addEventListener('click', () => {
      globe.destroy();
      actions.setSpouseTab('analysis');
    });
    container.querySelector('#spTopEnterPartner').addEventListener('click', () => actions.openSpouseModal());
    return;
  }

  renderAnalysisTab(container, appState, actions);
}
