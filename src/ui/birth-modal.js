// Multi-Profile Manager & Birth/Partner Chart Editor Modal
// Supports unlimited local profiles: switch, edit existing, "+ Add New Profile", delete,
// or enter a real Partner's birth chart, with district/city search + interactive map picker.

import {loadGeoCore, searchGeoAtlas} from '../engine/geo-atlas.js';
import {estimateTimezone, reverseGeocode, searchRemotePlaces} from '../engine/places.js';
import {t} from '../i18n/index.js';
import {createGlobe3D} from './globe-3d.js';
import {createRegionCascade} from './region-cascade.js';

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

export function createBirthModal({onSave, onSwitchProfile, onDeleteProfile}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal';
  dlg.setAttribute('closedby', 'any');
  dlg.setAttribute('aria-labelledby', 'bmTitle');
  dlg.innerHTML = `
    <div class="modal-head">
      <div>
        <h2 id="bmTitle" style="font-size:17px;font-weight:800">Profiles &amp; Birth Details</h2>
        <div id="bmSub" style="font-size:12px;color:var(--ink-mute)">Edit birth details, add unlimited family/friend profiles, or pin coordinates on the map.</div>
      </div>
      <button type="button" class="btn btn-sm" id="bmClose">✕ Close</button>
    </div>
    <div class="modal-body">
      <div id="bmProfilesBar" class="prof-mgr-bar" hidden>
        <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px">
          <span style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:var(--ink-mute);text-transform:uppercase">Saved Profiles in This Browser</span>
          <button type="button" id="bmAddNewBtn" class="btn btn-sm btn-primary">＋ Add New Profile</button>
        </div>
        <div id="bmProfileChips" class="prof-chip-list"></div>
      </div>

      <form id="bmForm" class="stack" style="gap:14px">
        <div class="form-grid">
          <div class="field">
            <label for="bmName">Full Name</label>
            <input id="bmName" name="name" class="input" type="text" required placeholder="e.g., Sangeeth / Priya" autocomplete="name"/>
          </div>
          <div class="field">
            <label for="bmDate">Date of Birth</label>
            <input id="bmDate" name="date" class="input" type="date" required min="1850-01-01" max="2035-12-31"/>
          </div>
          <div class="field">
            <label for="bmTime">Exact Time of Birth (24h Local)</label>
            <input id="bmTime" name="time" class="input" type="time" step="60" required/>
          </div>
        </div>

        <div class="field">
          <label for="bmPlaceSearch">Search Birth City, District, State, Prefecture, or Address</label>
          <div class="row" style="flex-wrap:nowrap">
            <input id="bmPlaceSearch" name="placeSearch" class="input" type="search" placeholder="Type city, district, state, prefecture, or county (e.g., Madurai, Kyoto, Surrey, Pune)..." autocomplete="off" autocorrect="off" spellcheck="false"/>
          </div>
          <div id="bmSearchStatus" style="font-size:11px;color:var(--ink-mute)">Global open atlas (250 countries · 4,963 subdivisions) + live OpenStreetMap lookup.</div>
          <div id="bmResults" class="search-results" hidden></div>
        </div>

        <div id="bmCascadeHost"></div>

        <div id="bmMapHost"></div>

        <div class="form-grid">
          <div class="field">
            <label for="bmPlaceLabel">Selected Place Label</label>
            <input id="bmPlaceLabel" name="placeName" class="input" type="text" required/>
          </div>
          <div class="field">
            <label for="bmLat">Latitude (°N positive)</label>
            <input id="bmLat" name="lat" class="input" type="number" step="0.0001" min="-75" max="75" required/>
          </div>
          <div class="field">
            <label for="bmLon">Longitude (°E positive)</label>
            <input id="bmLon" name="lon" class="input" type="number" step="0.0001" min="-180" max="180" required/>
          </div>
          <div class="field">
            <label for="bmTz">Timezone (UTC Offset hrs, IST = 5.5)</label>
            <input id="bmTz" name="tz" class="input" type="number" step="0.25" min="-12" max="14" required/>
          </div>
        </div>

        <div class="row" style="justify-content:space-between;align-items:center;padding-top:6px;border-top:1px solid var(--border)">
          <button type="button" class="btn btn-sm" id="bmDeleteBtn" hidden style="color:var(--accent)">Delete Profile</button>
          <div class="row" style="gap:8px;margin-inline-start:auto">
            <button type="button" class="btn" id="bmCancel">Cancel</button>
            <button type="submit" class="btn btn-primary" id="bmSubmit">Save Profile</button>
          </div>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(dlg);
  wireLightDismiss(dlg);

  const $ = (s) => dlg.querySelector(s);
  let targetRole = 'primary'; // 'primary' | 'spouse'
  let editingId = null; // null => creating a new profile
  let allProfiles = [];
  let abortCtrl = null;
  let debounceTimer = null;
  let revGeoSeq = 0;

  const globe = createGlobe3D($('#bmMapHost'), {
    mode: 'single',
    compact: true,
    onPickLocation: async ({lat, lon, name, tz, cc}) => {
      const seq = ++revGeoSeq;
      $('#bmLat').value = lat.toFixed(4);
      $('#bmLon').value = lon.toFixed(4);
      if (name && Number.isFinite(tz)) {
        $('#bmPlaceLabel').value = name;
        $('#bmTz').value = tz;
        return;
      }
      $('#bmTz').value = estimateTimezone(lat, lon);
      $('#bmPlaceLabel').value = `Locating (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)...`;
      const rev = await reverseGeocode(lat, lon);
      if (seq !== revGeoSeq) return;
      $('#bmPlaceLabel').value = rev.name;
      $('#bmTz').value = rev.tz;
      if (cc) globe.setState({inspectCc: cc});
    },
  });

  loadGeoCore().catch(() => {});
  const regionCascade = createRegionCascade($('#bmCascadeHost'), {
    idPrefix: 'bmReg',
    onPick: ({name, lat, lon, tz, zoom, cc}) => {
      revGeoSeq++;
      $('#bmPlaceLabel').value = name;
      $('#bmLat').value = Number(lat).toFixed(4);
      $('#bmLon').value = Number(lon).toFixed(4);
      $('#bmTz').value = tz;
      $('#bmPlaceSearch').value = name;
      $('#bmResults').hidden = true;
      const gZoom = zoom >= 9 ? 3.8 : zoom >= 7 ? 2.8 : 2.1;
      globe.setPin(lat, lon, gZoom, cc || null);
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
    globe.setPin(p.lat, p.lon, 3.2, p.cc || null);
  });

  $('#bmPlaceSearch').addEventListener('input', () => {
    const q = $('#bmPlaceSearch').value.trim();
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
    $('#bmSearchStatus').textContent = 'Searching global atlas & OpenStreetMap...';
    debounceTimer = setTimeout(async () => {
      abortCtrl = new AbortController();
      const remote = await searchRemotePlaces(q, abortCtrl.signal);
      if (remote.length) {
        const merged = [...local];
        for (const r of remote) {
          if (!merged.some((m) => Math.hypot(m.lat - r.lat, m.lon - r.lon) < 0.15)) merged.push(r);
        }
        renderResults(merged.slice(0, 9));
        $('#bmSearchStatus').textContent = `Found ${merged.length} matching places.`;
      } else {
        $('#bmSearchStatus').textContent = local.length
          ? `Showing ${local.length} global atlas matches.`
          : 'No matches found — browse by Country/Region below or spin the 3D globe.';
      }
    }, 340);
  });

  const syncManualCoords = () => {
    const la = Number($('#bmLat').value);
    const lo = Number($('#bmLon').value);
    if (Number.isFinite(la) && Number.isFinite(lo)) globe.setPin(la, lo, 2.8);
  };
  $('#bmLat').addEventListener('change', syncManualCoords);
  $('#bmLon').addEventListener('change', syncManualCoords);

  const fillForm = (data, isBlank = false) => {
    revGeoSeq++;
    regionCascade.reset();
    $('#bmName').value = isBlank ? '' : (data?.name || '');
    $('#bmDate').value = isBlank ? '' : (data?.date || '');
    $('#bmTime').value = isBlank ? '06:30' : (data?.time || '06:30');
    $('#bmPlaceLabel').value = isBlank ? '' : (data?.placeName || '');
    $('#bmPlaceSearch').value = '';
    $('#bmResults').hidden = true;
    const lat = Number(data?.lat ?? 20.5937);
    const lon = Number(data?.lon ?? 78.9629);
    $('#bmLat').value = isBlank ? '20.5937' : lat.toFixed(4);
    $('#bmLon').value = isBlank ? '78.9629' : lon.toFixed(4);
    $('#bmTz').value = data?.tz ?? 5.5;
    globe.setPin(lat, lon, isBlank ? 1.5 : 2.6);
  };

  function renderProfileChips() {
    const bar = $('#bmProfilesBar');
    if (targetRole !== 'primary') {
      bar.hidden = true;
      $('#bmDeleteBtn').hidden = true;
      return;
    }
    bar.hidden = false;
    const list = $('#bmProfileChips');
    list.innerHTML = allProfiles
      .map(
        (p) => `
      <button type="button" class="prof-chip ${p.id === editingId ? 'active' : ''}" data-prof-pick="${p.id}">
        <b>${p.name}</b>
        <span>${p.date.slice(0, 4)}</span>
      </button>`,
      )
      .join('');
    $('#bmDeleteBtn').hidden = !editingId || allProfiles.length === 0;
  }

  $('#bmProfileChips').addEventListener('click', (e) => {
    const id = e.target.closest('[data-prof-pick]')?.dataset.profPick;
    if (!id) return;
    const found = allProfiles.find((p) => p.id === id);
    if (!found) return;
    editingId = found.id;
    $('#bmTitle').textContent = `Edit Profile · ${found.name}`;
    $('#bmSubmit').textContent = 'Save Profile Changes';
    fillForm(found, false);
    renderProfileChips();
    if (onSwitchProfile) onSwitchProfile(found.id);
  });

  $('#bmAddNewBtn').addEventListener('click', () => {
    editingId = null;
    $('#bmTitle').textContent = 'Add New Birth Profile';
    $('#bmSubmit').textContent = 'Create & Switch to Profile';
    fillForm(null, true);
    renderProfileChips();
    $('#bmName').focus();
  });

  $('#bmDeleteBtn').addEventListener('click', () => {
    if (!editingId) return;
    const idToDelete = editingId;
    dlg.close();
    if (onDeleteProfile) onDeleteProfile(idToDelete);
  });

  $('#bmClose').addEventListener('click', () => dlg.close());
  $('#bmCancel').addEventListener('click', () => dlg.close());

  $('#bmForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      id: targetRole === 'primary' ? editingId : undefined,
      name: $('#bmName').value.trim() || (targetRole === 'spouse' ? 'Partner' : 'Native'),
      date: $('#bmDate').value,
      time: $('#bmTime').value || '12:00',
      placeName: $('#bmPlaceLabel').value.trim() || 'Custom Coordinates',
      lat: Number($('#bmLat').value),
      lon: Number($('#bmLon').value),
      tz: Number($('#bmTz').value),
    };
    dlg.close();
    if (onSave) onSave(targetRole, payload, targetRole === 'primary' && !editingId);
  });

  function applyLabels() {
    $('#bmClose').textContent = `✕ ${t('btn.close')}`;
    const barLbl = $('#bmProfilesBar span');
    if (barLbl) barLbl.textContent = t('bm.savedBar');
    $('#bmAddNewBtn').textContent = t('btn.addProfile');
    dlg.querySelector('label[for="bmName"]').textContent = t('ob.fullName');
    dlg.querySelector('label[for="bmDate"]').textContent = t('ob.dob').replace(/\s*\*$/, '');
    dlg.querySelector('label[for="bmTime"]').textContent = t('ob.tobExact');
    dlg.querySelector('label[for="bmPlaceSearch"]').textContent = t('ob.locationSearch');
    $('#bmPlaceSearch').placeholder = t('ob.locationPlaceholder');
    dlg.querySelector('label[for="bmPlaceLabel"]').textContent = t('ob.selectedPlace');
    dlg.querySelector('label[for="bmLat"]').textContent = t('ob.lat');
    dlg.querySelector('label[for="bmLon"]').textContent = t('ob.lon');
    dlg.querySelector('label[for="bmTz"]').textContent = t('ob.tz');
    $('#bmDeleteBtn').textContent = t('btn.delete');
    $('#bmCancel').textContent = t('btn.cancel');
  }

  return {
    open(role, currentData, profilesList = [], startNew = false) {
      targetRole = role;
      allProfiles = profilesList || [];
      applyLabels();
      if (role === 'spouse') {
        editingId = null;
        $('#bmTitle').textContent = t('sp.enterPartner');
        $('#bmSub').textContent = t('drawer.spouse.sub');
        $('#bmSubmit').textContent = t('sp.computeSynastry');
        dlg.showModal();
        fillForm(currentData, !currentData);
        renderProfileChips();
      } else if (startNew) {
        editingId = null;
        $('#bmTitle').textContent = t('bm.newTitle');
        $('#bmSub').textContent = t('bm.sub');
        $('#bmSubmit').textContent = t('bm.saveNew');
        dlg.showModal();
        fillForm(null, true);
        renderProfileChips();
      } else {
        editingId = currentData?.id || null;
        $('#bmTitle').textContent = currentData?.name ? t('bm.editTitle', {name: currentData.name}) : t('bm.newTitle');
        $('#bmSub').textContent = t('bm.sub');
        $('#bmSubmit').textContent = t('bm.saveChanges');
        dlg.showModal();
        fillForm(currentData, !currentData);
        renderProfileChips();
      }
      setTimeout(() => globe.draw(), 60);
    },
    dialog: dlg,
  };
}
