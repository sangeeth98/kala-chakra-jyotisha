// Secondary View 5: Partner / Spouse Analysis & Synchronized Joint Life Unfolding
// Classical Vedic Ashtakoota (36-Pt Guna Milan), Kuja Balance, Mutual Planetary Synastry,
// Calendar-Aligned Joint Life-Unfolding Curve (Mutual Karmic Cushioning), and Side-by-Side Kundalis.

import {PRESETS, RASHIS} from '../engine/ephemeris.js';
import {buildSpouseAnalysis} from '../engine/synastry.js';
import {renderKundali} from './kundali.js';
import {getChartPalette, isDarkTheme} from './theme.js';

export function renderSpouseView(container, appState, actions) {
  const {profile, spouseProfile, astro, spouseChartMode} = appState;
  const dark = isDarkTheme();
  const pal = getChartPalette(dark);

  if (!spouseProfile) {
    container.innerHTML = `
      <section class="card" style="max-inline-size:780px;margin:12px auto;text-align:center;padding:28px 20px">
        <h2 style="font-size:clamp(1.25rem, 1rem + 1vw, 1.6rem);font-weight:800">Partner &amp; Joint Life Analysis</h2>
        <p style="color:var(--ink-sec);max-inline-size:600px;margin:10px auto 18px;font-size:14px">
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
          <button type="button" class="btn" id="spLoadSample">Load Sample Partner (${PRESETS[1].name})</button>
        </div>
      </section>
    `;
    container.querySelector('#spEnterCustom').addEventListener('click', () => actions.openSpouseModal());
    container.querySelector('#spLoadSample').addEventListener('click', () => actions.loadSampleSpouse());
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

  container.innerHTML = `
    <div class="stack">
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

      <!-- SYNCHRONIZED JOINT LIFE-UNFOLDING TIMELINE -->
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

      <!-- SIDE-BY-SIDE DUAL KUNDALIS -->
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
    </div>
  `;

  renderKundali(container.querySelector('#spChartA'), profile.natal, profile.natal, spouseChartMode, -1, 400, 296);
  renderKundali(container.querySelector('#spChartB'), spouseProfile.natal, spouseProfile.natal, spouseChartMode, -1, 400, 296);

  container.querySelector('#spEditBtn').addEventListener('click', () => actions.openSpouseModal());
  container.querySelector('#spClearBtn').addEventListener('click', () => actions.clearSpouse());
  container.addEventListener('click', (e) => {
    const cm = e.target.closest('[data-sp-chart]')?.dataset.spChart;
    if (cm) { actions.setSpouseChartMode(cm); return; }
    const jy = e.target.closest('[data-joint-year]')?.dataset.jointYear;
    if (jy) { actions.setDate(Number(jy), 6, 15); }
  });
}
