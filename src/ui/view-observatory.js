// View 1: Observatory & Charts Studio
// Clean reworked Kala-Chakra Celestial Wheel + Interactive Kundali (North/South/D-9/D-10/Gochara) +
// Panchanga, Classical Yogas, Sarvashtakavarga Strength & Responsive 9-Navagraha Table.

import {GRAHAS} from '../engine/ephemeris.js';
import {
  bhavaShort,
  dignityName,
  formatDisplayDate,
  grahaAlt,
  grahaName,
  nakshatraName,
  pakshaName,
  rashiName,
  t,
  tarabalaBadge,
  tarabalaName,
  tithiName,
  varaName,
} from '../i18n/index.js';
import {CHART_TABS, renderKundali} from './kundali.js';
import {renderKalaChakraWheel} from './wheel.js';

export function renderObservatoryView(container, appState, actions) {
  const {profile, astro, tracked, chartMode, wheelOpts} = appState;
  const {natal, transit, tarabala, chandrashtama} = astro;
  const tG = transit.grahas[tracked];
  const nG = natal.grahas[tracked];
  const datePretty = formatDisplayDate(astro.cal.year, astro.cal.month, astro.cal.day);

  container.innerHTML = `
    <div class="stack">
      <div class="grid-obs">
        <!-- LEFT: REWORKED KALA-CHAKRA CELESTIAL WHEEL -->
        <section class="card" aria-label="Kala-Chakra Celestial Wheel">
          <div class="card-head">
            <div>
              <h2 class="card-title">${t('app.title')}</h2>
              <div class="card-subtitle">${t('term.transit')} (${datePretty}) · ${t('term.natal')}</div>
            </div>
            <div class="row" style="gap:4px">
              <button type="button" class="btn btn-sm" data-wopt="showNatal" aria-pressed="${wheelOpts.showNatal}">${t('term.natal')}</button>
              <button type="button" class="btn btn-sm" data-wopt="showTransit" aria-pressed="${wheelOpts.showTransit}">${t('term.transit')}</button>
              <button type="button" class="btn btn-sm" data-wopt="showDrishti" aria-pressed="${wheelOpts.showDrishti}">${t('term.drishti')}</button>
              <button type="button" class="btn btn-sm" data-wopt="showBindus" aria-pressed="${wheelOpts.showBindus}">${t('term.bindus')}</button>
              <button type="button" class="btn btn-sm" data-wopt="alignLagnaEast" aria-pressed="${wheelOpts.alignLagnaEast}">${t('term.lagnaEast')}</button>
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
                <span>${g.glyph} ${grahaName(g.i)}</span>
              </button>`,
            ).join('')}
          </div>

          <!-- Selected Planet Deep Readout -->
          <div style="margin-top:12px;padding:12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border)">
            <div class="row" style="justify-content:space-between;margin-bottom:6px">
              <div class="row" style="gap:8px">
                <span style="display:inline-flex;width:28px;height:28px;border-radius:50%;background:${tG.color};color:#fff;align-items:center;justify-content:center;font-size:15px;font-weight:800">${tG.glyph}</span>
                <div>
                  <div style="font-size:14px;font-weight:800">${grahaName(tG.i)} (${grahaAlt(tG.i)}) · <span style="color:var(--accent)">${rashiName(tG.rashi)} ${tG.degFormatted}</span></div>
                  <div style="font-size:12px;color:var(--ink-mute)">${nG.functional.role}${nG.functional.ownedHouses.length ? ` · H${nG.functional.ownedHouses.join(' & H')}` : ''}</div>
                </div>
              </div>
              <div class="row" style="gap:5px">
                <span class="badge ${tG.retro ? 'badge-accent' : 'badge-good'}">${tG.retro ? t('term.retrograde') : t('term.direct')}</span>
                ${nG.vargottama ? '<span class="badge badge-gold">Vargottama ★</span>' : ''}
                <span class="badge badge-mute">${nG.shadbalaRupas}R</span>
              </div>
            </div>
            <div class="grid-metrics" style="font-size:12px;margin-top:8px">
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">${t('term.natal').toUpperCase()} (D-1)</span><br><b>${rashiName(nG.rashi)} ${nG.degFormatted} (H${nG.house})</b></div>
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">${t('term.transit').toUpperCase()}</span><br><b>H${tG.house} · ${bhavaShort(tG.house)}</b></div>
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">${t('term.nakshatra').toUpperCase()}</span><br><b>${nakshatraName(nG.nakshatra)} P${nG.pada} · ${dignityName(nG.dignity)}</b></div>
              <div><span style="color:var(--ink-mute);font-size:10.5px;font-weight:700">${t('term.drishti').toUpperCase()}</span><br><b>H${tG.aspectedHouses.join(', H')}</b></div>
            </div>
            <div style="margin-top:6px;font-size:12px;color:var(--ink-sec)"><b>Karaka:</b> ${tG.signification}</div>
          </div>
        </section>

        <!-- RIGHT: KUNDALI CHARTS + PANCHANGA + YOGAS + ASHTAKAVARGA -->
        <div class="stack">
          <section class="card" aria-label="Vedic Kundali Horoscope Chart">
            <div class="card-head">
              <h2 class="card-title">${t('hud.kundaliMatrix')}</h2>
              <div class="row" style="gap:4px">
                ${CHART_TABS.map(
                  (ct) => `<button type="button" class="btn btn-sm ${chartMode === ct.id ? 'active' : ''}" data-chart-mode="${ct.id}">${ct.key ? t(ct.key) : ct.label}</button>`,
                ).join('')}
              </div>
            </div>
            <div style="max-inline-size:430px;margin-inline:auto">
              <svg id="obsKundaliSvg" viewBox="0 0 400 296" role="img" aria-label="Vedic Kundali Chart" style="width:100%;height:auto;display:block"></svg>
            </div>
          </section>

          <section class="card" aria-label="Janma Panchanga and Today Transit Check">
            <div class="card-head">
              <h2 class="card-title">${t('term.panchanga')} &amp; ${t('obs.natalSummary')}</h2>
              <span class="badge ${chandrashtama ? 'badge-accent' : tarabala.quality === 'good' ? 'badge-good' : 'badge-gold'}">
                ${chandrashtama ? `⚠ ${t('term.chandrashtama')}` : `${t('term.tarabala')}: ${tarabalaName(tarabala.num)} (${tarabalaBadge(tarabala.num)})`}
              </span>
            </div>
            <div class="grid-metrics" style="font-size:12.5px">
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('term.lagna').toUpperCase()}</div>
                <b>${rashiName(natal.lagna.rashi)} ${natal.lagna.degFormatted}</b>
                <div style="font-size:11px;color:var(--ink-mute)">D-9: ${rashiName(natal.lagna.navamsha)}</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('term.rashi').toUpperCase()} (${grahaName(1)})</div>
                <b>${rashiName(natal.grahas[1].rashi)} ${natal.grahas[1].degFormatted}</b>
                <div style="font-size:11px;color:var(--ink-mute)">H${natal.grahas[1].house} · ${bhavaShort(natal.grahas[1].house)}</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--accent-soft);border:1px solid var(--accent)">
                <div style="font-size:10px;font-weight:800;color:var(--accent)">${t('term.janmaNakshatra').toUpperCase()}</div>
                <b>${nakshatraName(natal.grahas[1].nakshatra)} · ${t('term.pada')} ${natal.grahas[1].pada}</b>
                <div style="font-size:11px;color:var(--ink-sec)">${t('term.dasha')}: ${grahaName(natal.grahas[1].nakshatraLord)}</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('term.transit').toUpperCase()} ${grahaName(1)}</div>
                <b>${nakshatraName(transit.grahas[1].nakshatra)} · P${transit.grahas[1].pada}</b>
                <div style="font-size:11px;color:var(--ink-mute)">${rashiName(transit.grahas[1].rashi)} · ${tarabalaName(tarabala.num)}</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('term.tithi').toUpperCase()} &amp; ${t('term.vara').toUpperCase()}</div>
                <b>${pakshaName(natal.panchanga.paksha)} ${tithiName(natal.panchanga.tithiNum)}</b>
                <div style="font-size:11px;color:var(--ink-mute)">${varaName(natal.panchanga.varaIdx)}</div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('term.ayanamsha').toUpperCase()} &amp; ${t('term.yoga').toUpperCase()}</div>
                <b>${natal.lagna.ayanamsha.toFixed(2)}° (${profile.settings.ayanamsha.toUpperCase()})</b>
                <div style="font-size:11px;color:var(--ink-mute)">${t('term.yoga')}: ${natal.panchanga.yoga}</div>
              </div>
            </div>

            <div style="margin-top:12px">
              <div style="font-size:11px;font-weight:700;color:var(--ink-mute);text-transform:uppercase;margin-bottom:6px">${t('obs.yogas')}</div>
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
            <h2 class="card-title">${t('obs.grahaTable')} (${datePretty})</h2>
            <div class="card-subtitle">${t('drawer.observatory.sub')}</div>
          </div>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Planetary Placements">
          <table class="data-table stackable">
            <thead>
              <tr>
                <th>${t('hud.selectedGraha')}</th>
                <th>${t('hud.role')}</th>
                <th>${t('term.natal')} D-1</th>
                <th>D-9 / D-10</th>
                <th>${t('term.transit')} (${datePretty})</th>
                <th>${t('term.nakshatra')}</th>
                <th>${t('term.shadbala')}</th>
              </tr>
            </thead>
            <tbody>
              ${natal.grahas
                .map((n, i) => {
                  const tr = transit.grahas[i];
                  return `
                <tr class="${i === tracked ? 'selected' : ''}" data-pick-graha="${i}">
                  <th><span class="p-dot" style="background:${n.color};margin-inline-end:6px"></span>${grahaName(i)} <span style="color:var(--ink-mute);font-weight:500">(${grahaAlt(i)})</span></th>
                  <td data-label="${t('hud.role')}"><span>${n.functional.role}${n.functional.ownedHouses.length ? ` <small style="color:var(--ink-mute)">(H${n.functional.ownedHouses.join(',')})</small>` : ''}</span></td>
                  <td data-label="${t('term.natal')}"><b>${rashiName(n.rashi)} ${n.degFormatted}</b> · H${n.house}</td>
                  <td data-label="D-9 / D-10">${rashiName(n.navamsha)} / ${rashiName(n.dashamsha)}${n.vargottama ? ' <span class="badge badge-gold">Varg.</span>' : ''}</td>
                  <td data-label="${t('term.transit')}"><b>${rashiName(tr.rashi)} ${tr.degFormatted}</b> · H${tr.house} <span style="color:${tr.retro ? 'var(--accent)' : 'var(--good)'};font-weight:700">${tr.retro ? `${t('term.retrograde')}*` : t('term.direct')}</span></td>
                  <td data-label="${t('term.nakshatra')}">${nakshatraName(n.nakshatra)} P${n.pada}</td>
                  <td data-label="${t('term.shadbala')}"><b>${n.shadbalaRupas}R</b> · ${dignityName(n.dignity)}</td>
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
