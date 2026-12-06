// View 4: 120-Year Vimshottari Dasha Explorer, Functional Strength Matrix & Live Calculation Settings
// Every calculation dimension (Ayanamsha, House System, Composite Weights) is fluidly adjustable here.

import {AYANAMSHAS, BHAVA_DOMAINS, GRAHAS, HOUSE_SYSTEMS} from '../engine/ephemeris.js';

export function renderDashasView(container, appState, actions) {
  const {profile, astro, selectedMahaIdx} = appState;
  const {natal, activeDasha} = astro;
  const dashas = profile.dashaData.dashas.slice(0, 9);
  const selMaha = dashas[selectedMahaIdx ?? activeDasha.maha.index] || activeDasha.maha;
  const mG = natal.grahas[selMaha.lord];
  const s = profile.settings;

  container.innerHTML = `
    <div class="stack">
      <!-- 120-YEAR VIMSHOTTARI PROPORTIONAL CHAPTER BAR -->
      <section class="card" aria-label="120-Year Vimshottari Mahadasha Roadmap">
        <div class="card-head">
          <div>
            <h2 class="card-title">120-Year Vimshottari Dasha Roadmap</h2>
            <div class="card-subtitle">Birth Star Seed: <b>${profile.dashaData.birthNakshatra.name}</b> · Opening Balance: <b>${profile.dashaData.balanceYearsAtBirth} yrs</b> · Tap any chapter to expand Bhuktis</div>
          </div>
          <span class="badge badge-accent">Active Now: ${activeDasha.maha.name} · ${activeDasha.antar.subName} · ${activeDasha.pratyantarName}</span>
        </div>

        <div style="display:flex;gap:4px;overflow-x:auto;padding-bottom:6px">
          ${dashas
            .map((d) => {
              const isSel = d.index === selMaha.index;
              const isCurr = d.index === activeDasha.maha.index;
              return `
              <button type="button" data-pick-maha="${d.index}" class="btn" style="flex:${Math.max(6, Math.min(20, d.endAge - d.startAge))} 0 76px;flex-direction:column;padding:8px 6px;border-color:${isSel ? 'var(--accent)' : isCurr ? 'var(--ink)' : 'var(--border-strong)'};background:${isSel ? 'var(--accent-soft)' : 'var(--bg-card)'}">
                <span style="color:${GRAHAS[d.lord].color};font-size:12px;font-weight:800">${GRAHAS[d.lord].glyph} ${d.name}</span>
                <span style="font-size:10.5px;color:var(--ink-mute)">${d.startAge.toFixed(0)}–${Math.min(100, d.endAge).toFixed(0)}y</span>
              </button>`;
            })
            .join('')}
        </div>

        <!-- Selected Mahadasha Deep Narrative + 9 Antardasha Table -->
        <div style="margin-top:12px;padding:12px 14px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border)">
          <div class="row" style="justify-content:space-between">
            <div>
              <h3 style="font-size:16px;font-weight:800">${selMaha.name} (${selMaha.english}) Mahadasha · ${selMaha.startMonthYear} – ${selMaha.endMonthYear}</h3>
              <div style="font-size:12.5px;color:var(--ink-sec);margin-top:3px">
                <b>${mG.functional.role}</b>${mG.functional.ownedHouses.length ? ` (Rules H${mG.functional.ownedHouses.join(' & H')})` : ''} · Placed in <b>House ${mG.house} (${mG.rashiName})</b> · <b>${mG.shadbalaRupas} Rupas</b> (${mG.dignity}) · Star-Lord: <b>${GRAHAS[mG.nakshatraLord].sanskrit}</b>
              </div>
              <p style="margin:6px 0 0;font-size:12.5px;color:var(--ink-sec)">Core chapter theme: ${GRAHAS[selMaha.lord].dashaTheme}.</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-dasha-jump="${Math.min(99.8, selMaha.startAge + 0.05).toFixed(2)}">Jump to Chapter Start</button>
          </div>
        </div>

        <div class="table-wrap" style="margin-top:12px" tabindex="0" role="region" aria-label="Antardasha Sub-Periods">
          <table class="data-table stackable">
            <thead>
              <tr>
                <th>Antardasha (Bhukti)</th>
                <th>Calendar Window</th>
                <th>Age Span</th>
                <th>Functional Role &amp; Houses Ruled</th>
                <th>Natal Seat &amp; Shadbala</th>
                <th>Explore</th>
              </tr>
            </thead>
            <tbody>
              ${selMaha.antardashas
                .map((ad) => {
                  const sG = natal.grahas[ad.subLord];
                  const isNow = activeDasha.maha.index === selMaha.index && activeDasha.antar.subLord === ad.subLord;
                  return `
                  <tr class="${isNow ? 'selected' : ''}" data-dasha-jump="${Math.min(99.9, ad.startAge + 0.02).toFixed(2)}">
                    <th><span class="p-dot" style="background:${sG.color};margin-inline-end:6px"></span>${selMaha.name}–${ad.subName}</th>
                    <td data-label="Dates">${ad.startDate} → ${ad.endDate}</td>
                    <td data-label="Age">${ad.startAge.toFixed(1)}–${ad.endAge.toFixed(1)}y <small style="color:var(--ink-mute)">(${ad.duration.toFixed(1)}y)</small></td>
                    <td data-label="Role">${sG.functional.role}${sG.functional.ownedHouses.length ? ` · H${sG.functional.ownedHouses.join(',')}` : ''}</td>
                    <td data-label="Seat">H${sG.house} ${sG.rashiName} (${BHAVA_DOMAINS[sG.house - 1].short}) · <b>${sG.shadbalaRupas}R</b></td>
                    <td data-label="Action"><button type="button" class="btn btn-sm" data-dasha-jump="${Math.min(99.9, ad.startAge + 0.02).toFixed(2)}">${isNow ? 'Active' : 'Inspect'}</button></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- LIVE ADJUSTABLE CALCULATION DIMENSIONS & WEIGHTS -->
      <section class="card" aria-label="Adjustable Calculation Dimensions and Weights">
        <div class="card-head">
          <div>
            <h2 class="card-title">Fluid Calculation Dimensions &amp; Scoring Weights</h2>
            <div class="card-subtitle">Modify Ayanamsha, House System, or Purushartha weights to explore how every metric responds in real time</div>
          </div>
          <button type="button" class="btn btn-sm" id="resetSettingsBtn">↺ Reset Defaults</button>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="setAyan">Ayanamsha Reference System</label>
            <select id="setAyan" class="input">
              ${AYANAMSHAS.map((a) => `<option value="${a.id}" ${s.ayanamsha === a.id ? 'selected' : ''}>${a.name}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="setHouse">House Division System</label>
            <select id="setHouse" class="input">
              ${HOUSE_SYSTEMS.map((h) => `<option value="${h.id}" ${s.houseSystem === h.id ? 'selected' : ''}>${h.name}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="grid-metrics" style="margin-top:14px">
          ${[
            ['artha', 'Artha (Career) Weight'],
            ['dharma', 'Dharma (Purpose) Weight'],
            ['kama', 'Kama (Love) Weight'],
            ['moksha', 'Moksha (Peace) Weight'],
            ['vitality', 'Vitality (Health) Weight'],
          ]
            .map(([k, lbl]) => {
              const val = s.weights[k] ?? 1.0;
              return `
              <div class="field" style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div class="row" style="justify-content:space-between">
                  <label for="wt-${k}" style="font-size:10px">${lbl}</label>
                  <b style="font-size:11.5px;color:var(--accent)">${val.toFixed(1)}×</b>
                </div>
                <input id="wt-${k}" type="range" class="astro-range" data-wt="${k}" min="0" max="2" step="0.2" value="${val}" style="--attr-min:0;--attr-max:2;--control-value:${val}"/>
              </div>`;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;

  container.addEventListener('click', (e) => {
    const pm = e.target.closest('[data-pick-maha]')?.dataset.pickMaha;
    if (pm !== undefined) { actions.setSelectedMaha(Number(pm)); return; }
    const dj = e.target.closest('[data-dasha-jump]')?.dataset.dashaJump;
    if (dj !== undefined) { actions.setAge(Number(dj)); }
  });

  container.querySelector('#setAyan').addEventListener('change', (e) => actions.updateSettings({ayanamsha: e.target.value}));
  container.querySelector('#setHouse').addEventListener('change', (e) => actions.updateSettings({houseSystem: e.target.value}));
  container.querySelector('#resetSettingsBtn').addEventListener('click', () => actions.resetSettings());
  container.querySelectorAll('[data-wt]').forEach((sl) => {
    sl.addEventListener('change', () => {
      const nextW = {...s.weights, [sl.dataset.wt]: Number(sl.value)};
      actions.updateSettings({weights: nextW});
    });
  });
}
