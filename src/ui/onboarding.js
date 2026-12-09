// Clean First-Visit Birth Profile Onboarding Screen (No Preloaded Sample User)
// Shown automatically when the browser cache has zero saved profiles.
// Uses accessible post-interaction form validation (:user-invalid + aria-invalid sync),
// live district/city search, and an interactive map pin picker.

import {loadGeoCore, searchGeoAtlas} from '../engine/geo-atlas.js';
import {estimateTimezone, reverseGeocode, searchRemotePlaces} from '../engine/places.js';
import {createGlobe3D} from './globe-3d.js';
import {createRegionCascade} from './region-cascade.js';
import {themeLabel} from './theme.js';

export function createOnboardingView({root, brandSvg, onCreateProfile, onCycleTheme, onOpenHelp}) {
  const wrap = document.createElement('div');
  wrap.className = 'onboard-shell';
  wrap.innerHTML = `
    <header class="onboard-top">
      <div class="row" style="gap:10px">
        <span class="brand-mark" aria-hidden="true">${brandSvg}</span>
        <div>
          <div class="brand-title">Kala-Chakra · Jyotisha Observatory</div>
          <div class="card-subtitle">Sidereal birth chart, 3D planetary astrolabe, life timeline &amp; partner synastry</div>
        </div>
      </div>
      <div class="row" style="gap:6px">
        <button type="button" id="obThemeBtn" class="btn btn-sm">Auto</button>
        <button type="button" id="obHelpBtn" class="btn btn-sm">? Guide</button>
      </div>
    </header>

    <main class="onboard-main">
      <section class="card onboard-card" aria-labelledby="obHeading">
        <div class="onboard-head">
          <h1 id="obHeading" class="onboard-title">Create Your Birth Profile</h1>
          <p class="onboard-sub">
            Enter your name, date, time, and birthplace to compute your Lahiri sidereal Kundali, Janma Nakshatra, 120-year Vimshottari Dashas, and live 3D sky. Saved locally in your browser—add as many family or partner profiles as you like.
          </p>
        </div>

        <form id="obForm" class="stack" style="gap:14px" novalidate>
          <div class="form-grid">
            <div class="field">
              <label for="obName">Name <span aria-hidden="true">*</span></label>
              <input id="obName" name="name" class="input" type="text" required autocomplete="name" enterkeyhint="next" placeholder="e.g., Sangeeth / Ananya" data-error="obNameErr"/>
              <div id="obNameErr" class="field-error">Enter a name for this profile.</div>
            </div>
            <div class="field">
              <label for="obDate">Date of Birth <span aria-hidden="true">*</span></label>
              <input id="obDate" name="date" class="input" type="date" required min="1850-01-01" max="2035-12-31" enterkeyhint="next" data-error="obDateErr"/>
              <div id="obDateErr" class="field-error">Choose a valid birth date (1850–2035).</div>
            </div>
            <div class="field">
              <label for="obTime">Time of Birth (24h Local) <span aria-hidden="true">*</span></label>
              <input id="obTime" name="time" class="input" type="time" step="60" required value="06:30" enterkeyhint="next" aria-describedby="obTimeHint" data-error="obTimeErr"/>
              <span id="obTimeHint" class="field-hint">Exact minute sharpens Lagna &amp; D-9; use 12:00 if unknown.</span>
              <div id="obTimeErr" class="field-error">Enter a valid 24-hour birth time.</div>
            </div>
          </div>

          <div class="field">
            <label for="obPlaceSearch">Birth Location (City, District, State, Prefecture, or Address) <span aria-hidden="true">*</span></label>
            <input id="obPlaceSearch" name="placeSearch" class="input" type="search" placeholder="Search any city, district, state, prefecture, county (e.g., Madurai, Kyoto, Surrey, Austin)..." autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"/>
            <div id="obSearchStatus" class="field-hint">Search worldwide (250 countries · 4,963 states/prefectures/counties + OpenStreetMap), browse below, or spin &amp; zoom the 3D globe.</div>
            <div id="obResults" class="search-results" hidden></div>
          </div>

          <div id="obCascadeHost"></div>

          <div id="obMapHost"></div>

          <div class="onboard-loc-bar">
            <div>
              <div class="metric-k">SELECTED BIRTHPLACE</div>
              <div id="obLocReadout" style="font-size:13.5px;font-weight:700;color:var(--ink)">Not selected yet — search above or tap the map</div>
            </div>
            <span id="obCoordBadge" class="badge badge-mute mono">--</span>
          </div>
          <div id="obLocErr" class="field-error field-error-standalone" hidden>Please search a birthplace or tap a spot on the map.</div>

          <details class="astro-details">
            <summary>Edit exact coordinates &amp; UTC timezone manually</summary>
            <div class="form-grid" style="margin-top:10px">
              <div class="field">
                <label for="obPlaceLabel">Place Label</label>
                <input id="obPlaceLabel" name="placeName" class="input" type="text" placeholder="City, State"/>
              </div>
              <div class="field">
                <label for="obLat">Latitude (°N)</label>
                <input id="obLat" name="lat" class="input" type="number" step="0.0001" min="-75" max="75"/>
              </div>
              <div class="field">
                <label for="obLon">Longitude (°E)</label>
                <input id="obLon" name="lon" class="input" type="number" step="0.0001" min="-180" max="180"/>
              </div>
              <div class="field">
                <label for="obTz">UTC Offset (hrs, IST = 5.5)</label>
                <input id="obTz" name="tz" class="input" type="number" step="0.25" min="-12" max="14" value="5.5"/>
              </div>
            </div>
          </details>

          <div class="row" style="justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border)">
            <span style="font-size:12px;color:var(--ink-mute)">100% private · computed locally in your browser</span>
            <button type="submit" id="obSubmit" class="btn btn-primary">Compute Chart &amp; Open Observatory</button>
          </div>
        </form>
      </section>
    </main>
  `;
  root.appendChild(wrap);

  const $ = (s) => wrap.querySelector(s);
  let abortCtrl = null;
  let debounceTimer = null;
  let revGeoSeq = 0;
  let hasLocation = false;

  const updateLocReadout = (name, lat, lon, tz) => {
    hasLocation = true;
    $('#obPlaceLabel').value = name;
    $('#obLat').value = Number(lat).toFixed(4);
    $('#obLon').value = Number(lon).toFixed(4);
    $('#obTz').value = tz;
    $('#obLocReadout').textContent = name;
    $('#obCoordBadge').textContent = `${Number(lat).toFixed(2)}°, ${Number(lon).toFixed(2)}° · UTC${tz >= 0 ? '+' : ''}${tz}`;
    $('#obLocErr').hidden = true;
  };

  const globe = createGlobe3D($('#obMapHost'), {
    mode: 'single',
    compact: true,
    onPickLocation: async ({lat, lon, name, tz, cc}) => {
      const seq = ++revGeoSeq;
      if (name && Number.isFinite(tz)) {
        updateLocReadout(name, lat, lon, tz);
        return;
      }
      const estTz = estimateTimezone(lat, lon);
      updateLocReadout(`Locating (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)...`, lat, lon, estTz);
      const rev = await reverseGeocode(lat, lon);
      if (seq !== revGeoSeq) return;
      updateLocReadout(rev.name, lat, lon, rev.tz);
      if (cc) globe.setState({inspectCc: cc});
    },
  });
  globe.setPin(20.5937, 78.9629, 1.55, 'IN');

  // Preload open global geo atlas & wire Country -> State/Prefecture/County -> City/District selector
  loadGeoCore().catch(() => {});
  createRegionCascade($('#obCascadeHost'), {
    idPrefix: 'obReg',
    onPick: ({name, lat, lon, tz, zoom, cc}) => {
      revGeoSeq++;
      updateLocReadout(name, lat, lon, tz);
      $('#obPlaceSearch').value = name;
      $('#obResults').hidden = true;
      const gZoom = zoom >= 9 ? 3.8 : zoom >= 7 ? 2.8 : 2.1;
      globe.setPin(lat, lon, gZoom, cc || null);
    },
  });

  const renderResults = (items) => {
    const box = $('#obResults');
    if (!items.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = items
      .map(
        (p, i) => `
      <button type="button" class="search-item" data-idx="${i}">
        <span><b>${p.name}</b> <span style="color:var(--ink-mute);font-size:11px">(${p.lat.toFixed(2)}°, ${p.lon.toFixed(2)}°)</span></span>
        <span class="badge ${p.source === 'osm' ? 'badge-blue' : 'badge-mute'}">${p.source === 'osm' ? 'Map' : 'District'} · UTC${p.tz >= 0 ? '+' : ''}${p.tz}</span>
      </button>`,
      )
      .join('');
    box._items = items;
  };

  $('#obResults').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-idx]');
    if (!btn) return;
    const p = $('#obResults')._items[Number(btn.dataset.idx)];
    if (!p) return;
    revGeoSeq++;
    updateLocReadout(p.name, p.lat, p.lon, p.tz);
    $('#obPlaceSearch').value = p.name;
    $('#obResults').hidden = true;
    globe.setPin(p.lat, p.lon, 3.2, p.cc || null);
  });

  $('#obPlaceSearch').addEventListener('input', () => {
    const q = $('#obPlaceSearch').value.trim();
    const local = searchGeoAtlas(q, {limit: 7, includeCountries: false}).map((h) => ({
      name: h.label,
      lat: h.lat,
      lon: h.lon,
      tz: h.tz,
      cc: h.cc || '',
      source: h.kind === 'admin' ? 'region' : 'offline',
    }));
    renderResults(local);
    clearTimeout(debounceTimer);
    if (abortCtrl) abortCtrl.abort();
    if (q.length < 2) return;
    $('#obSearchStatus').textContent = 'Searching global atlas & OpenStreetMap...';
    debounceTimer = setTimeout(async () => {
      abortCtrl = new AbortController();
      const remote = await searchRemotePlaces(q, abortCtrl.signal);
      if (remote.length) {
        const merged = [...local];
        for (const r of remote) {
          if (!merged.some((m) => Math.hypot(m.lat - r.lat, m.lon - r.lon) < 0.15)) merged.push(r);
        }
        renderResults(merged.slice(0, 9));
        $('#obSearchStatus').textContent = `Found ${merged.length} matching places.`;
      } else {
        $('#obSearchStatus').textContent = local.length
          ? `Showing ${local.length} global atlas matches.`
          : 'No match found — browse by Country/Region below or spin the 3D globe.';
      }
    }, 320);
  });

  const syncManual = () => {
    const la = Number($('#obLat').value);
    const lo = Number($('#obLon').value);
    const tz = Number($('#obTz').value);
    if (Number.isFinite(la) && Number.isFinite(lo)) {
      const lbl = $('#obPlaceLabel').value.trim() || `Coordinates (${la.toFixed(2)}°, ${lo.toFixed(2)}°)`;
      updateLocReadout(lbl, la, lo, Number.isFinite(tz) ? tz : estimateTimezone(la, lo));
      globe.setPin(la, lo, 2.8);
    }
  };
  $('#obLat').addEventListener('change', syncManual);
  $('#obLon').addEventListener('change', syncManual);
  $('#obTz').addEventListener('change', syncManual);

  // Sync aria-invalid & error visibility cleanly after user interaction (Modern Web Guidance)
  const syncFieldAria = (input) => {
    if (!input.matches?.('input')) return;
    const bad = !input.validity.valid;
    input.setAttribute('aria-invalid', bad ? 'true' : 'false');
    input.classList.toggle('is-invalid', bad);
    const errId = input.dataset.error;
    if (errId) {
      const ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter((x) => x && x !== errId);
      if (bad) ids.push(errId);
      if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
      else input.removeAttribute('aria-describedby');
    }
  };

  wrap.querySelectorAll('#obForm input[required]').forEach((el) => {
    el.setAttribute('aria-invalid', 'false');
    el.addEventListener('blur', () => {
      if (el.value.trim() !== '') syncFieldAria(el);
    });
    el.addEventListener('input', () => {
      if (el.classList.contains('is-invalid')) syncFieldAria(el);
    });
  });

  $('#obForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const requiredInputs = [...wrap.querySelectorAll('#obForm input[required]')];
    let firstBad = null;
    for (const inp of requiredInputs) {
      syncFieldAria(inp);
      if (!inp.validity.valid && !firstBad) firstBad = inp;
    }

    // If user typed a city name without clicking a dropdown item, auto-resolve top atlas match
    if (!hasLocation && $('#obPlaceSearch').value.trim()) {
      const topHit = searchGeoAtlas($('#obPlaceSearch').value.trim(), {limit: 1, includeCountries: false})[0];
      if (topHit) updateLocReadout(topHit.label, topHit.lat, topHit.lon, topHit.tz);
    }

    if (!hasLocation) {
      $('#obLocErr').hidden = false;
      if (!firstBad) firstBad = $('#obPlaceSearch');
    }

    if (firstBad) {
      firstBad.focus();
      return;
    }

    onCreateProfile({
      name: $('#obName').value.trim(),
      date: $('#obDate').value,
      time: $('#obTime').value || '12:00',
      placeName: $('#obPlaceLabel').value.trim() || 'Custom Coordinates',
      lat: Number($('#obLat').value),
      lon: Number($('#obLon').value),
      tz: Number($('#obTz').value),
    });
  });

  $('#obThemeBtn').addEventListener('click', () => onCycleTheme());
  $('#obHelpBtn').addEventListener('click', () => onOpenHelp());

  return {
    el: wrap,
    show() {
      wrap.hidden = false;
      $('#obThemeBtn').textContent = themeLabel();
      setTimeout(() => globe.draw(), 50);
    },
    hide() {
      wrap.hidden = true;
    },
    refreshTheme() {
      $('#obThemeBtn').textContent = themeLabel();
    },
  };
}
