// Reusable Global Country -> Native State/Prefecture/County -> City/District Cascade Picker
// Uses the lazy-loaded open-source global geo atlas (250 countries, 4,963 subdivisions, 148k+ cities).

import {loadCountryCities, loadGeoCore} from '../engine/geo-atlas.js';

const PRIORITY_CC = ['IN', 'US', 'GB', 'JP', 'CA', 'AU', 'DE', 'FR', 'SG', 'AE', 'MY', 'NP', 'LK'];

export function createRegionCascade(container, {idPrefix, onPick}) {
  const wrap = document.createElement('div');
  wrap.className = 'geo-cascade';
  wrap.innerHTML = `
    <div class="field">
      <label for="${idPrefix}Country">Country</label>
      <select id="${idPrefix}Country" class="input">
        <option value="">Browse by country...</option>
      </select>
    </div>
    <div class="field">
      <label for="${idPrefix}Admin" id="${idPrefix}AdminLbl">State / Prefecture / County</label>
      <select id="${idPrefix}Admin" class="input" disabled>
        <option value="">Select country first</option>
      </select>
    </div>
    <div class="field">
      <label for="${idPrefix}City" id="${idPrefix}CityLbl">District / City</label>
      <select id="${idPrefix}City" class="input" disabled>
        <option value="">Select region first</option>
      </select>
    </div>
  `;
  container.appendChild(wrap);

  const cSel = wrap.querySelector(`#${idPrefix}Country`);
  const aSel = wrap.querySelector(`#${idPrefix}Admin`);
  const ctSel = wrap.querySelector(`#${idPrefix}City`);
  const aLbl = wrap.querySelector(`#${idPrefix}AdminLbl`);
  const ctLbl = wrap.querySelector(`#${idPrefix}CityLbl`);

  let core = null;
  let activeShard = null;

  loadGeoCore()
    .then((g) => {
      core = g;
      const sorted = [...g.countries].sort((a, b) => {
        const pa = PRIORITY_CC.indexOf(a.cc);
        const pb = PRIORITY_CC.indexOf(b.cc);
        if (pa >= 0 && pb >= 0) return pa - pb;
        if (pa >= 0) return -1;
        if (pb >= 0) return 1;
        return a.name.localeCompare(b.name);
      });
      cSel.innerHTML =
        `<option value="">Browse by country (${sorted.length})...</option>` +
        sorted.map((c) => `<option value="${c.cc}">${c.name}</option>`).join('');
    })
    .catch(() => {});

  cSel.addEventListener('change', async () => {
    const cc = cSel.value;
    activeShard = null;
    if (!cc || !core) {
      aSel.disabled = true;
      aSel.innerHTML = `<option value="">Select country first</option>`;
      ctSel.disabled = true;
      ctSel.innerHTML = `<option value="">Select region first</option>`;
      return;
    }
    const country = core.countryByCc.get(cc);
    const adms = core.adminsByCc.get(cc) || [];
    aLbl.textContent = country.adminLabel;
    ctLbl.textContent = country.childLabel;

    if (adms.length) {
      aSel.disabled = false;
      aSel.innerHTML =
        `<option value="">Choose ${country.adminLabel} (${adms.length})...</option>` +
        adms.map((a) => `<option value="${a.code}">${a.name}</option>`).join('');
    } else {
      aSel.disabled = true;
      aSel.innerHTML = `<option value="">No subdivisions</option>`;
    }

    ctSel.disabled = true;
    ctSel.innerHTML = `<option value="">Loading ${country.childLabel.toLowerCase()}s...</option>`;

    onPick({
      name: country.name,
      lat: country.lat,
      lon: country.lon,
      tz: country.tz,
      zoom: 5,
    });

    activeShard = await loadCountryCities(cc);
    if (cSel.value !== cc) return;
    if (!adms.length && activeShard.all.length) {
      ctSel.disabled = false;
      ctSel.innerHTML =
        `<option value="">Choose ${country.childLabel} (${activeShard.all.length})...</option>` +
        activeShard.all.map((ct, idx) => `<option value="${idx}">${ct.name}</option>`).join('');
    } else {
      ctSel.innerHTML = `<option value="">Choose ${country.adminLabel.toLowerCase()} first</option>`;
    }
  });

  aSel.addEventListener('change', async () => {
    const cc = cSel.value;
    const code = aSel.value;
    if (!cc || !code || !core) return;
    const country = core.countryByCc.get(cc);
    const adm = core.adminByKey.get(`${cc}:${code}`);
    if (!adm) return;

    onPick({
      name: `${adm.name}, ${country.name}`,
      lat: adm.lat,
      lon: adm.lon,
      tz: adm.tz,
      zoom: 7,
    });

    if (!activeShard) activeShard = await loadCountryCities(cc);
    const cities = activeShard?.byState.get(code) || [];
    if (cities.length) {
      ctSel.disabled = false;
      ctSel.innerHTML =
        `<option value="">Choose ${country.childLabel} (${cities.length})...</option>` +
        cities.map((ct, idx) => `<option value="${idx}">${ct.name}</option>`).join('');
      ctSel._cities = cities;
    } else {
      ctSel.disabled = true;
      ctSel.innerHTML = `<option value="">Using ${adm.name} center</option>`;
      ctSel._cities = [];
    }
  });

  ctSel.addEventListener('change', () => {
    const cc = cSel.value;
    const idx = Number(ctSel.value);
    const list = ctSel._cities || activeShard?.all || [];
    const ct = list[idx];
    if (!ct || !core) return;
    const country = core.countryByCc.get(cc);
    const label = ct.stateName ? `${ct.name}, ${ct.stateName}, ${country?.name || cc}` : `${ct.name}, ${country?.name || cc}`;
    onPick({
      name: label,
      lat: ct.lat,
      lon: ct.lon,
      tz: ct.tz,
      zoom: 9,
    });
  });

  return {
    reset() {
      cSel.value = '';
      aSel.disabled = true;
      aSel.innerHTML = `<option value="">Select country first</option>`;
      ctSel.disabled = true;
      ctSel.innerHTML = `<option value="">Select region first</option>`;
    },
  };
}
