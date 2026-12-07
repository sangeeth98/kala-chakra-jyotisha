// View 1: Observatory & Charts Studio
// Clean reworked Kala-Chakra Celestial Wheel + Interactive Kundali (North/South/D-9/D-10/Gochara) +
// Panchanga, Classical Yogas, Sarvashtakavarga Strength & Responsive 9-Navagraha Table.

import {BHAVA_DOMAINS, GRAHAS, RASHIS} from '../engine/ephemeris.js';
import {CHART_TABS, renderKundali} from './kundali.js';
import {renderKalaChakraWheel} from './wheel.js';

export function renderObservatoryView(container, appState, actions) {
  const {profile, astro, tracked, chartMode, wheelOpts} = appState;
  const {natal, transit, tarabala, chandrashtama} = astro;
  const tG = transit.grahas[tracked];
  const nG = natal.grahas[tracked];

  container.innerHTML = `
    <div class="stack">
      <div class="grid-obs">
        <!-- LEFT: REWORKED KALA-CHAKRA CELESTIAL WHEEL -->
        <section class="card" aria-label="Kala-Chakra Celestial Wheel">
          <div class="card-head">
            <div>
              <h2 class="card-title">Kala-Chakra Sky Wheel</h2>
              <div class="card-subtitle">Outer orbs: Gochara (${astro.cal.displayDate}) · Inner rings: Natal</div>
            </div>
            <div class="row" style="gap:4px">
              <button type="button" class="btn btn-sm" data-wopt="showNatal" aria-pressed="${wheelOpts.showNatal}">Natal</button>
              <button type="button" class="btn btn-sm" data-wopt="showTransit" aria-pressed="${wheelOpts.showTransit}">Transit</button>
              <button type="button" class="btn btn-sm" data-wopt="showDrishti" aria-pressed="${wheelOpts.showDrishti}">Drishti</button>
              <button type="button" class="btn btn-sm" data-wopt="showBindus" aria-pressed="${wheelOpts.showBindus}">Bindus</button>
              <button type="button" class="btn btn-sm" data-wopt="alignLagnaEast" aria-pressed="${wheelOpts.alignLagnaEast}" title="Toggle Ascendant East vs Aries Top">${wheelOpts.alignLagnaEast ? 'Lagna East' : 'Aries Top'}</button>
            </div>
          </div>

          <div style="max-inline-size:520px;margin-inline:auto">
            <svg id="obsWheelSvg" viewBox="-16 -16 592 592" role="img" aria-label="Interactive Kala-Chakra Observatory Wheel" style="width:100%;height:auto;display:block"></svg>
          </div>

          <!-- 9-Navagraha Quick Selector -->
          <div class="row" style="justify-content:center;gap:5px;margin-top:10px">
            ${GRAHAS.map(
              (g) => `
              <button type="button" class="btn btn-sm ${g.i === tracked ? 'active' : ''}" data-pick-graha="${g.i}">
                <span class="p-dot" style="background:${g.color}"></span>
                <span>${g.glyph} ${g.sanskrit}</span>
              </button>`,
            ).join('')}
          </div>

          <!-- Selected Planet Deep Readout -->
          <div style="margin-top:12px;padding:12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border)">
            <div class="row" style="justify-content:space-between;margin-bottom:6px">
              <div class="row" style="gap:8px">
                <span style="display:inline-flex;width:28px;height:28px;border-radius:50%;background:${tG.color};color:#fff;align-items:center;justify-content:center;font-size:15px;font-weight:800">${tG.glyph}</span>
                <div>
                  <div style="font-size:14px;font-weight:800">${tG.sanskrit} (${tG.english}) · <span style="color:var(--accent)">${tG.rashiName} ${tG.degFormatted}</span></div>
                  <div style="font-size:12px;color:var(--ink-mute)">${nG.functional.role}${nG.functional.ownedHouses.length ? ` · Rules H${nG.functional.ownedHouses.join(' & H')}` : ''}</div>
                </div>
              </div>
              <div class="row" style="gap:5px">
                <span class="badge ${tG.retro ? 'badge-accent' : 'badge-good'}">${tG.retro ? 'Vakri (Retrograde)' : 'Margi (Direct)'}</span>
                ${nG.vargottama ? '<span class="badge badge-gold">Vargottama ★</span>' : ''}
                <span class="badge badge-mute">${nG.shadbalaRupas} Rupas</span>
              </div>
            </div>
            <div class="grid-metrics" style="font-size:12px;margin-top:8px">
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">NATAL SEAT (D-1)</span><br><b>${nG.rashiName} ${nG.degFormatted} (H${nG.house})</b></div>
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">TRANSIT HOUSE NOW</span><br><b>H${tG.house} · ${BHAVA_DOMAINS[tG.house - 1].short}</b></div>
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">NAKSHATRA &amp; DIGNITY</span><br><b>${nG.nakshatraName} P${nG.pada} · ${nG.dignity.split(' ')[0]}</b></div>
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">DRISHTI (ASPECTS)</span><br><b>Houses ${tG.aspectedHouses.join(', ')}</b></div>
            </div>
            <div style="margin-top:6px;font-size:12px;color:var(--ink-sec)"><b>Core Domain (Karaka):</b> ${tG.signification}</div>
          </div>
        </section>

        <!-- RIGHT: KUNDALI CHARTS + PANCHANGA + YOGAS + ASHTAKAVARGA -->
        <div class="stack">
          <section class="card" aria-label="Vedic Kundali Horoscope Chart">
            <div class="card-head">
              <h2 class="card-title">Kundali Matrix</h2>
              <div class="row" style="gap:4px">
                ${CHART_TABS.map(
                  (ct) => `<button type="button" class="btn btn-sm ${chartMode === ct.id ? 'active' : ''}" data-chart-mode="${ct.id}">${ct.label}</button>`,
                ).join('')}
              </div>
            </div>
            <div style="max-inline-size:430px;margin-inline:auto">
              <svg id="obsKundaliSvg" viewBox="0 0 400 296" role="img" aria-label="Vedic Kundali Chart" style="width:100%;height:auto;display:block"></svg>
            </div>
          </section>

          <section class="card" aria-label="Janma Panchanga and Today Transit Check">
            <div class="card-head">
              <h2 class="card-title">Janma Panchanga &amp; Selected Date Pulse</h2>
              <span class="badge ${chandrashtama ? 'badge-accent' : tarabala.quality === 'good' ? 'badge-good' : 'badge-gold'}">
                ${chandrashtama ? '⚠ Chandrashtama Day' : `Tarabala: ${tarabala.name} (${tarabala.badge})`}
              </span>
            </div>
            <div class="grid-metrics" style="font-size:12.5px">
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">UDAYA LAGNA</div>
                <b>${RASHIS[natal.lagna.rashi].sanskrit} ${natal.lagna.degFormatted}</b>
                <div style="font-size:11px;color:var(--ink-mute)">${RASHIS[natal.lagna.rashi].english} Rising</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">JANMA RASHI (MOON)</div>
                <b>${natal.grahas[1].rashiName} ${natal.grahas[1].degFormatted}</b>
                <div style="font-size:11px;color:var(--ink-mute)">${RASHIS[natal.grahas[1].rashi].english} Moon Sign</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--accent-soft);border:1px solid var(--accent)">
                <div style="font-size:10px;font-weight:800;color:var(--accent)">JANMA NAKSHATRA (BIRTH STAR)</div>
                <b>${natal.grahas[1].nakshatraName} · Pada ${natal.grahas[1].pada}</b>
                <div style="font-size:11px;color:var(--ink-sec)">Star Lord: ${GRAHAS[natal.grahas[1].nakshatraLord].sanskrit} (${GRAHAS[natal.grahas[1].nakshatraLord].english})</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">LIVE MOON STAR (GOCHARA)</div>
                <b>${transit.grahas[1].nakshatraName} · Pada ${transit.grahas[1].pada}</b>
                <div style="font-size:11px;color:var(--ink-mute)">${transit.grahas[1].rashiName} · ${tarabala.name} Star</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">BIRTH TITHI &amp; VARA</div>
                <b>${natal.panchanga.paksha} ${natal.panchanga.tithiName}</b>
                <div style="font-size:11px;color:var(--ink-mute)">${natal.panchanga.vara}</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">AYANAMSHA &amp; YOGA</div>
                <b>${natal.lagna.ayanamsha.toFixed(2)}° (${profile.settings.ayanamsha.toUpperCase()})</b>
                <div style="font-size:11px;color:var(--ink-mute)">Yoga: ${natal.panchanga.yoga}</div>
              </div>
            </div>

            <div style="margin-top:12px">
              <div style="font-size:11px;font-weight:700;color:var(--ink-mute);text-transform:uppercase;margin-bottom:6px">Classical Parashari Yogas in This Chart</div>
              <div class="stack" style="gap:8px">
                ${natal.yogas
                  .map(
                    (y) => `
                  <div style="padding:9px 11px;border-radius:8px;background:var(--bg-subtle);border-inline-start:3px solid var(--accent)">
                    <div class="row" style="justify-content:space-between">
                      <b style="font-size:13px;color:var(--ink)">${y.name}</b>
                      <span class="badge badge-accent">${y.tag}</span>
                    </div>
                    <p style="margin:3px 0 0;font-size:12px;color:var(--ink-sec)">${y.desc}</p>
                  </div>`,
                  )
                  .join('')}
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- FULL-WIDTH RESPONSIVE PLANETARY POSITIONS TABLE -->
      <section class="card" aria-label="Complete 9-Navagraha Planetary Placement Table">
        <div class="card-head">
          <div>
            <h2 class="card-title">Complete Planetary Matrix · Natal Anchor vs. Live Gochara (${astro.cal.displayDate})</h2>
            <div class="card-subtitle">Tap any row to inspect that planet’s Drishti rays and divisional dignity</div>
          </div>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Planetary Placements">
          <table class="data-table stackable">
            <thead>
              <tr>
                <th>Graha</th>
                <th>Functional Role</th>
                <th>Natal D-1</th>
                <th>D-9 / D-10</th>
                <th>Live Transit (${astro.cal.displayDate})</th>
                <th>Nakshatra</th>
                <th>Shadbala &amp; Dignity</th>
              </tr>
            </thead>
            <tbody>
              ${natal.grahas
                .map((n, i) => {
                  const t = transit.grahas[i];
                  return `
                <tr class="${i === tracked ? 'selected' : ''}" data-pick-graha="${i}">
                  <th><span class="p-dot" style="background:${n.color};margin-inline-end:6px"></span>${n.sanskrit} <span style="color:var(--ink-mute);font-weight:500">(${n.english})</span></th>
                  <td data-label="Role"><span>${n.functional.role}${n.functional.ownedHouses.length ? ` <small style="color:var(--ink-mute)">(H${n.functional.ownedHouses.join(',')})</small>` : ''}</span></td>
                  <td data-label="Natal D-1"><b>${n.rashiName} ${n.degFormatted}</b> · H${n.house}</td>
                  <td data-label="D-9 / D-10">${n.navamshaName} / ${n.dashamshaName}${n.vargottama ? ' <span class="badge badge-gold">Varg.</span>' : ''}</td>
                  <td data-label="Transit"><b>${t.rashiName} ${t.degFormatted}</b> · H${t.house} <span style="color:${t.retro ? 'var(--accent)' : 'var(--good)'};font-weight:700">${t.retro ? 'Vakri*' : 'Margi'}</span></td>
                  <td data-label="Nakshatra">${n.nakshatraName} P${n.pada}</td>
                  <td data-label="Strength"><b>${n.shadbalaRupas} Rupas</b> · ${n.dignity.split(' ')[0]}</td>
                </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  renderKalaChakraWheel(container.querySelector('#obsWheelSvg'), astro, {...wheelOpts, tracked});
  renderKundali(container.querySelector('#obsKundaliSvg'), natal, transit, chartMode, tracked, 400, 296);

  container.addEventListener('click', (e) => {
    const wOpt = e.target.closest('[data-wopt]')?.dataset.wopt;
    if (wOpt) { actions.toggleWheelOpt(wOpt); return; }
    const gPick = e.target.closest('[data-pick-graha], [data-wheel-graha], [data-kundali-graha]');
    if (gPick) {
      const idx = Number(gPick.dataset.pickGraha ?? gPick.dataset.wheelGraha ?? gPick.dataset.kundaliGraha);
      actions.setTracked(idx);
      return;
    }
    const cMode = e.target.closest('[data-chart-mode]')?.dataset.chartMode;
    if (cMode) { actions.setChartMode(cMode); }
  });
}
