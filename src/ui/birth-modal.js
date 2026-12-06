// Reusable Birth Profile & Partner Profile Editor Modal with District/City Search + Interactive Map Picker

import {PRESETS} from '../engine/ephemeris.js';
import {estimateTimezone, reverseGeocode, searchLocalPlaces, searchRemotePlaces} from '../engine/places.js';
import {createMapPicker} from './map-picker.js';

export function wireLightDismiss(dlg) {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let downOut = false;
    dlg.addEventListener('pointerdown', (e) => { downOut = outside(e); });
    dlg.addEventListener('pointerup', (e) => { if (downOut && outside(e)) dlg.close(); });
  }
}

export function createBirthModal({onSave}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal';
  dlg.setAttribute('closedby', 'any');
  dlg.setAttribute('aria-labelledby', 'bmTitle');
  dlg.innerHTML = `
    <div class="modal-head">
      <div>
        <h2 id="bmTitle" style="font-size:17px;font-weight:800">Birth Chart Details &amp; Location Picker</h2>
        <div id="bmSub" style="font-size:12px;color:var(--ink-mute)">Search any Indian district, city, or drop a pin directly on the map.</div>
      </div>
      <button type="button" class="btn btn-sm" id="bmClose">✕ Close</button>
    </div>
    <div class="modal-body">
      <div id="bmPresetRow" class="row" style="margin-bottom:12px">
        <span style="font-size:11px;font-weight:700;color:var(--ink-mute);text-transform:uppercase">Quick Sample:</span>
        ${PRESETS.map((p) => `<button type="button" class="btn btn-sm btn-subtle" data-bm-preset="${p.id}">${p.name.split(' ')[0]} (${p.date.slice(0, 4)})</button>`).join('')}
      </div>

      <form id="bmForm" class="stack" style="gap:14px">
        <div class="form-grid">
          <div class="field">
            <label for="bmName">Full Name</label>
            <input id="bmName" class="input" type="text" required placeholder="e.g., Karthik / Priya" autocomplete="name"/>
          </div>
          <div class="field">
            <label for="bmDate">Date of Birth</label>
            <input id="bmDate" class="input" type="date" required/>
          </div>
          <div class="field">
            <label for="bmTime">Exact Time of Birth (24h Local)</label>
            <input id="bmTime" class="input" type="time" step="60" required/>
          </div>
        </div>

        <div class="field">
          <label for="bmPlaceSearch">Search Birth District, City, or Town</label>
          <div class="row" style="flex-wrap:nowrap">
            <input id="bmPlaceSearch" class="input" type="search" placeholder="Type district or city (e.g., Madurai, Thrissur, Pune, Jaipur, London)..." autocomplete="off"/>
          </div>
          <div id="bmSearchStatus" style="font-size:11px;color:var(--ink-mute)">Showing local districts &amp; live OpenStreetMap lookup when online.</div>
          <div id="bmResults" class="search-results" hidden></div>
        </div>

        <div id="bmMapHost"></div>

        <div class="form-grid">
          <div class="field">
            <label for="bmPlaceLabel">Selected Place Label</label>
            <input id="bmPlaceLabel" class="input" type="text" required/>
          </div>
          <div class="field">
            <label for="bmLat">Latitude (°N positive)</label>
            <input id="bmLat" class="input" type="number" step="0.0001" min="-75" max="75" required/>
          </div>
          <div class="field">
            <label for="bmLon">Longitude (°E positive)</label>
            <input id="bmLon" class="input" type="number" step="0.0001" min="-180" max="180" required/>
          </div>
          <div class="field">
            <label for="bmTz">Timezone (UTC Offset hrs, IST = 5.5)</label>
            <input id="bmTz" class="input" type="number" step="0.25" min="-12" max="14" required/>
          </div>
        </div>

        <div class="row" style="justify-content:flex-end;padding-top:6px;border-top:1px solid var(--border)">
          <button type="button" class="btn" id="bmCancel">Cancel</button>
          <button type="submit" class="btn btn-primary" id="bmSubmit">Compute Full Jyotisha Analysis</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(dlg);
  wireLightDismiss(dlg);

  const $ = (s) => dlg.querySelector(s);
  let targetRole = 'primary';
  let abortCtrl = null;
  let debounceTimer = null;
  let revGeoSeq = 0;

  const map = createMapPicker($('#bmMapHost'), {
    lat: 26.9124,
    lon: 75.7873,
    zoom: 5,
    onPick: async (lat, lon) => {
      const seq = ++revGeoSeq;
      $('#bmLat').value = lat.toFixed(4);
      $('#bmLon').value = lon.toFixed(4);
      $('#bmTz').value = estimateTimezone(lat, lon);
      $('#bmPlaceLabel').value = `Locating (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)…`;
      const rev = await reverseGeocode(lat, lon);
      if (seq !== revGeoSeq) return;
      $('#bmPlaceLabel').value = rev.name;
      $('#bmTz').value = rev.tz;
    },
  });

  const renderResults = (items) => {
    const box = $('#bmResults');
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

  $('#bmResults').addEventListener('click', (e) => {
    const itemBtn = e.target.closest('[data-idx]');
    if (!itemBtn) return;
    const p = $('#bmResults')._items[Number(itemBtn.dataset.idx)];
    if (!p) return;
    revGeoSeq++;
    $('#bmPlaceLabel').value = p.name;
    $('#bmLat').value = p.lat;
    $('#bmLon').value = p.lon;
    $('#bmTz').value = p.tz;
    $('#bmPlaceSearch').value = p.name;
    $('#bmResults').hidden = true;
    map.setPin(p.lat, p.lon, 8);
  });

  $('#bmPlaceSearch').addEventListener('input', () => {
    const q = $('#bmPlaceSearch').value.trim();
    const local = searchLocalPlaces(q, 6);
    renderResults(local);
    clearTimeout(debounceTimer);
    if (abortCtrl) abortCtrl.abort();
    if (q.length < 2) return;
    $('#bmSearchStatus').textContent = 'Searching OpenStreetMap districts & towns…';
    debounceTimer = setTimeout(async () => {
      abortCtrl = new AbortController();
      const remote = await searchRemotePlaces(q, abortCtrl.signal);
      if (remote.length) {
        const merged = [...local];
        for (const r of remote) {
          if (!merged.some((m) => Math.hypot(m.lat - r.lat, m.lon - r.lon) < 0.15)) merged.push(r);
        }
        renderResults(merged.slice(0, 8));
        $('#bmSearchStatus').textContent = `Found ${merged.length} matching places (offline + OpenStreetMap).`;
      } else {
        $('#bmSearchStatus').textContent = local.length ? `Showing ${local.length} built-in Indian/world districts.` : 'No matches found — tap directly on the map below.';
      }
    }, 340);
  });

  // Update map pin if lat/lon typed manually
  const syncManualCoords = () => {
    const la = Number($('#bmLat').value);
    const lo = Number($('#bmLon').value);
    if (Number.isFinite(la) && Number.isFinite(lo)) map.setPin(la, lo);
  };
  $('#bmLat').addEventListener('change', syncManualCoords);
  $('#bmLon').addEventListener('change', syncManualCoords);

  $('#bmPresetRow').addEventListener('click', (e) => {
    const id = e.target.closest('[data-bm-preset]')?.dataset.bmPreset;
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    fillForm(p);
  });

  const fillForm = (data) => {
    revGeoSeq++;
    $('#bmName').value = data.name || '';
    $('#bmDate').value = data.date || '1990-05-15';
    $('#bmTime').value = data.time || '06:15';
    $('#bmPlaceLabel').value = data.placeName || 'Jaipur, Rajasthan';
    $('#bmPlaceSearch').value = '';
    $('#bmResults').hidden = true;
    $('#bmLat').value = Number(data.lat ?? 26.9124).toFixed(4);
    $('#bmLon').value = Number(data.lon ?? 75.7873).toFixed(4);
    $('#bmTz').value = data.tz ?? 5.5;
    map.setPin(Number(data.lat ?? 26.9124), Number(data.lon ?? 75.7873), 6);
  };

  $('#bmClose').addEventListener('click', () => dlg.close());
  $('#bmCancel').addEventListener('click', () => dlg.close());
  $('#bmForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      name: $('#bmName').value.trim() || 'Native',
      date: $('#bmDate').value || '1990-05-15',
      time: $('#bmTime').value || '06:15',
      placeName: $('#bmPlaceLabel').value.trim() || 'Custom Coordinates',
      lat: Number($('#bmLat').value),
      lon: Number($('#bmLon').value),
      tz: Number($('#bmTz').value),
    };
    dlg.close();
    if (onSave) onSave(targetRole, payload);
  });

  return {
    open(role, currentData) {
      targetRole = role;
      $('#bmTitle').textContent = role === 'spouse' ? 'Spouse / Partner Birth Chart' : 'Enter Birth Details & Place';
      $('#bmSubmit').textContent = role === 'spouse' ? 'Analyze Compatibility & Joint Life Timeline' : 'Compute Full Jyotisha Analysis';
      dlg.showModal();
      fillForm(currentData);
      setTimeout(() => map.draw(), 60);
    },
    dialog: dlg,
  };
}
