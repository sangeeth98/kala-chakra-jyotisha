// Multi-Scale Life Horizon & Detailed Event Dossiers
// Dark/Light theme-aligned SVG curves with 5 distinct colorblind-safe hues,
// smooth path interpolation, personal milestone journal, and per-event AI deep dive.

import {clamp, fromJulianDay, GRAHAS, sampleLifeCurves, SIDEREAL_YEAR} from '../engine/ephemeris.js';
import {dimName, formatDisplayDate, grahaName, grahaShort, t} from '../i18n/index.js';
import {getChartPalette, getDimPalette, isDarkTheme, planetInk} from './theme.js';

const SCALES = [
  {id: 'life', key: 'tl.fullLife'},
  {id: 'maha', key: 'tl.activeMaha'},
  {id: 'decade', key: 'tl.decade'},
  {id: 'year', key: 'tl.oneYear'},
];

const DIM_DEFS = [
  {key: 'artha'},
  {key: 'dharma'},
  {key: 'kama'},
  {key: 'moksha'},
  {key: 'vitality'},
];

const CAT_KEYS = {
  ALL: 'tl.filterAll',
  MAJOR: 'tl.filterMajor',
  DASHA: 'tl.filterDasha',
  CAREER: 'tl.filterCareer',
  LOVE: 'tl.filterLove',
  HOME: 'tl.filterHome',
  KARMIC: 'tl.filterKarmic',
  AWAKENING: 'tl.filterAwakening',
  PERSONAL: 'tl.filterPersonal',
};
const CATS = Object.keys(CAT_KEYS);

// Smooth quadratic midpoint spline eliminates harsh jagged sawtooth noise while preserving every peak
function buildSmoothPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

export function renderTimelineView(container, appState, actions) {
  const dark = isDarkTheme();
  const pal = getChartPalette(dark);
  const dimCols = getDimPalette(dark);
  const {profile, astro, timelineScale, activeDims, evCategory, evSearch} = appState;
  const {age, lifeScores, activeDasha, activeEvent} = astro;

  let startAge = 0;
  let endAge = 100;
  let steps = 160;
  if (timelineScale === 'maha') {
    startAge = Math.max(0, activeDasha.maha.startAge);
    endAge = Math.min(100, activeDasha.maha.endAge);
    steps = 96;
  } else if (timelineScale === 'decade') {
    startAge = Math.max(0, age - 5);
    endAge = Math.min(100, startAge + 10);
    if (endAge - startAge < 10) startAge = Math.max(0, endAge - 10);
    steps = 96;
  } else if (timelineScale === 'year') {
    startAge = Math.max(0, Math.floor(age));
    endAge = Math.min(100, startAge + 1);
    steps = 60;
  }

  const curves = timelineScale === 'life'
    ? profile.curves
    : sampleLifeCurves(profile.natal, profile.dashaData.dashas, startAge, endAge, steps, profile.settings);

  const W = 980;
  const H = 256;
  const PADL = 38;
  const PADR = 18;
  const PADT = 26;
  const PADB = 30;
  const PW = W - PADL - PADR;
  const PH = H - PADT - PADB;
  const X = (a) => PADL + ((a - startAge) / Math.max(0.01, endAge - startAge)) * PW;
  const Y = (s) => PADT + PH - ((s - 10) / 90) * PH;

  let svg = `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="${pal.bg}"/>`;

  // Horizontal reference gridlines
  for (const v of [25, 50, 75, 90]) {
    const yy = Y(v);
    svg += `<line x1="${PADL}" y1="${yy.toFixed(1)}" x2="${W - PADR}" y2="${yy.toFixed(1)}" stroke="${pal.grid}" stroke-dasharray="3 3" stroke-width="1"/>`;
    svg += `<text x="${PADL - 7}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="600" fill="${pal.inkMute}">${v}</text>`;
  }

  // Shani Sade Sati bands
  let inSade = false;
  let sadeX0 = PADL;
  for (let i = 0; i < curves.length; i++) {
    const pt = curves[i];
    if (pt.sadeSati && !inSade) { inSade = true; sadeX0 = X(pt.age); }
    if ((!pt.sadeSati || i === curves.length - 1) && inSade) {
      inSade = false;
      const sadeX1 = X(pt.age);
      svg += `<rect x="${sadeX0.toFixed(1)}" y="${PADT}" width="${Math.max(2, sadeX1 - sadeX0).toFixed(1)}" height="${PH}" fill="${pal.sadeFill}"/>`;
    }
  }

  // Mahadasha / Antardasha dividers
  const bands = timelineScale === 'maha' || timelineScale === 'decade'
    ? activeDasha.maha.antardashas.map((ad, idx) => ({
        start: ad.startAge, end: ad.endAge, label: `${grahaShort(activeDasha.maha.lord)}–${grahaName(ad.subLord)}`, idx,
      }))
    : profile.dashaData.dashas.map((d) => ({start: d.startAge, end: d.endAge, label: grahaName(d.lord), idx: d.index}));

  for (const b of bands) {
    if (b.end < startAge || b.start > endAge) continue;
    const x0 = Math.max(PADL, X(b.start));
    const x1 = Math.min(W - PADR, X(b.end));
    const wBand = x1 - x0;
    if (wBand < 2) continue;
    svg += `<line x1="${x0.toFixed(1)}" y1="${PADT}" x2="${x0.toFixed(1)}" y2="${PADT + PH}" stroke="${pal.line}" stroke-width="0.9"/>`;
    if (wBand > 44) {
      svg += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${PADT - 8}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${pal.inkMute}">${b.label.toUpperCase()}</text>`;
    }
  }

  // Subtle composite baseline silhouette for instant orientation
  const compPts = curves.map((pt) => [X(pt.age), Y(pt.composite)]);
  const compPath = buildSmoothPath(compPts);
  svg += `<path d="${compPath} L ${X(curves[curves.length - 1].age).toFixed(1)} ${(PADT + PH).toFixed(1)} L ${X(curves[0].age).toFixed(1)} ${(PADT + PH).toFixed(1)} Z" fill="${dark ? 'rgba(248,250,252,0.04)' : 'rgba(15,23,42,0.04)'}"/>`;

  // Smooth, color-wheel-separated curves for active dimensions
  for (const d of DIM_DEFS) {
    if (!activeDims[d.key]) continue;
    const pts = curves.map((pt) => [X(pt.age), Y(pt[d.key])]);
    const col = dimCols[d.key];
    svg += `<path d="${buildSmoothPath(pts)}" fill="none" stroke="${col}" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>`;
  }

  // X-axis baseline & labels
  svg += `<line x1="${PADL}" y1="${PADT + PH}" x2="${W - PADR}" y2="${PADT + PH}" stroke="${pal.lineStrong}" stroke-width="1.2"/>`;
  const tickCount = timelineScale === 'year' ? 12 : 10;
  for (let i = 0; i <= tickCount; i++) {
    const a = startAge + (i / tickCount) * (endAge - startAge);
    const x = X(a);
    const cal = fromJulianDay(profile.birth.jd + a * SIDEREAL_YEAR, profile.birth.tz);
    const lbl = timelineScale === 'year' ? cal.monthYear : `${a.toFixed(timelineScale === 'life' ? 0 : 1)}y (${cal.year})`;
    svg += `<line x1="${x.toFixed(1)}" y1="${PADT + PH}" x2="${x.toFixed(1)}" y2="${PADT + PH + 5}" stroke="${pal.lineStrong}" stroke-width="1"/>`;
    if (i % 2 === 0 || i === tickCount) {
      svg += `<text x="${Math.min(W - 36, Math.max(PADL + 22, x)).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="${pal.inkSec}">${lbl}</text>`;
    }
  }

  // Turning point diamonds
  for (const ev of profile.events) {
    if (ev.age < startAge || ev.age > endAge) continue;
    const x = X(ev.age);
    const cy = PADT + PH - 9;
    const isAct = activeEvent && ev.id === activeEvent.id;
    const r = isAct ? 7 : ev.intensity === 'MAJOR' ? 5.2 : 4;
    const col = ev.polarity === 'AUSPICIOUS' ? dimCols.vitality : ev.polarity === 'TRANSFORMATIVE' ? dimCols.kama : dimCols.artha;
    svg += `<polygon data-tl-jump="${ev.age}" points="${x.toFixed(1)},${cy - r} ${(x + r).toFixed(1)},${cy} ${x.toFixed(1)},${cy + r} ${(x - r).toFixed(1)},${cy}" fill="${isAct ? pal.accent : pal.bg}" stroke="${col}" stroke-width="1.8" style="cursor:pointer"><title>${ev.age.toFixed(1)}y (${ev.windowLabel || ev.dateStr}): ${ev.title}</title></polygon>`;
  }

  // Active playhead
  if (age >= startAge && age <= endAge) {
    const px = X(age);
    svg += `<line x1="${px.toFixed(1)}" y1="${PADT}" x2="${px.toFixed(1)}" y2="${PADT + PH}" stroke="${pal.accent}" stroke-width="2.2"/>`;
    svg += `<circle cx="${px.toFixed(1)}" cy="${Y(lifeScores.composite).toFixed(1)}" r="5" fill="${pal.accent}" stroke="${pal.bg}" stroke-width="2"/>`;
  }

  const buildEventCardsHtml = (searchTerm) => {
    const q = (searchTerm || '').trim().toLowerCase();
    const filtered = profile.events.filter((ev) => {
      if (evCategory === 'MAJOR' && ev.intensity !== 'MAJOR') return false;
      else if (evCategory !== 'ALL' && evCategory !== 'MAJOR' && ev.category !== evCategory) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        (ev.detailedNarrative || ev.summary || '').toLowerCase().includes(q) ||
        (ev.formula || '').toLowerCase().includes(q)
      );
    });
    if (!filtered.length) {
      return {count: 0, html: `<div class="card" style="text-align:center;color:var(--ink-mute)">No events matched your filter. Try ALL or clear the search box.</div>`};
    }
    const html = filtered
      .map((ev) => {
        const isAct = activeEvent && ev.id === activeEvent.id;
        const isCustom = String(ev.id).startsWith('ev-custom-');
        const g = GRAHAS[ev.planet ?? 4];
        const pCol = planetInk(g.color, dark);
        return `
      <article class="event-card ${isAct ? 'active' : ''}">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
          <div>
            <div class="row" style="gap:6px;margin-bottom:4px">
              <span class="badge ${ev.intensity === 'MAJOR' ? 'badge-accent' : ev.polarity === 'AUSPICIOUS' ? 'badge-good' : 'badge-gold'}">${ev.intensity || 'MILESTONE'} · ${ev.category}</span>
              <span class="badge badge-mute">Age ${ev.age.toFixed(1)}y · ${ev.windowLabel || ev.dateStr}</span>
              <span class="badge badge-mute" style="color:${pCol}">${g.glyph} ${g.sanskrit}</span>
            </div>
            <h3 style="font-size:15.5px;font-weight:800;color:var(--ink)">${ev.title}</h3>
          </div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${isAct ? 'btn-primary' : ''}" data-tl-jump="${ev.age}">Inspect Sky</button>
            <button type="button" class="btn btn-sm btn-subtle" data-tl-ai="${ev.id}" title="Open this period in Gemini, ChatGPT, or Claude">Ask AI</button>
            ${isCustom ? `<button type="button" class="btn btn-sm" data-del-custom="${ev.id}" title="Delete milestone" style="color:var(--accent)">✕</button>` : ''}
          </div>
        </div>
        <p style="margin:8px 0 6px;font-size:13.5px;color:var(--ink-sec);line-height:1.58">${ev.detailedNarrative || ev.summary}</p>
        ${
          ev.triggerProof && ev.triggerProof.length
            ? `<div style="margin-top:8px;padding:10px 12px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--ink-mute)">Astronomical Triggers</div>
                <ul class="proof-list">${ev.triggerProof.map((p) => `<li>${p}</li>`).join('')}</ul>
              </div>`
            : `<div class="mono" style="font-size:11.5px;color:var(--ink-mute);margin-top:6px">${ev.formula || ''}</div>`
        }
        ${
          ev.guidance
            ? `<div style="margin-top:8px;padding:8px 11px;border-radius:8px;background:var(--good-soft);font-size:12.5px;color:var(--ink-sec)">
                <b style="color:var(--good)">Guidance:</b> ${ev.guidance}
              </div>`
            : ''
        }
      </article>`;
      })
      .join('');
    return {count: filtered.length, html};
  };

  const initialCards = buildEventCardsHtml(evSearch);

  container.innerHTML = `
    <div class="stack">
      <section class="card" aria-label="Multi-Scale Life Horizon">
        <div class="card-head">
          <div>
            <h2 class="card-title">${t('tl.horizonTitle')} · ${profile.birth.name}</h2>
            <div class="card-subtitle">${t('daily.lifeScore')} ${lifeScores.composite}/100 · ${grahaName(4)} H${lifeScores.jupFromLagna} (${lifeScores.jupBindus} ${t('term.bindus')})</div>
          </div>
          <div class="row" style="gap:4px">
            ${SCALES.map((s) => `<button type="button" class="btn btn-sm ${timelineScale === s.id ? 'active' : ''}" data-tl-scale="${s.id}">${t(s.key)}</button>`).join('')}
          </div>
        </div>

        <div class="row" style="justify-content:space-between;margin-bottom:10px">
          <div class="row" style="gap:6px">
            ${DIM_DEFS.map((d) => {
              const col = dimCols[d.key];
              const isOn = Boolean(activeDims[d.key]);
              const textCol = dark ? '#0b101d' : '#ffffff';
              return `
              <button type="button" class="btn btn-sm" data-tl-dim="${d.key}" aria-pressed="${isOn}" style="${isOn ? `background:${col};border-color:${col};color:${textCol}` : ''}">
                <span class="p-dot" style="background:${isOn ? textCol : col}"></span>
                ${dimName(d.key)}: <b>${lifeScores[d.key]}</b>
              </button>`;
            }).join('')}
          </div>
          ${lifeScores.sadeSati ? `<span class="badge badge-violet">${t('term.sadeSati')} · ${lifeScores.sadePhase || lifeScores.sadeSatiPhase || ''}</span>` : ''}
        </div>

        <div class="tl-chart-stage table-wrap" style="border:0;background:transparent;position:relative" tabindex="0" role="region" aria-label="Interactive Life Curve">
          <svg id="tlHorizonSvg" viewBox="0 0 ${W} ${H}" style="width:100%;min-inline-size:620px;height:auto;display:block;cursor:ew-resize;touch-action:none">${svg}<line id="tlHoverLine" x1="0" y1="${PADT}" x2="0" y2="${PADT + PH}" stroke="var(--ink)" stroke-opacity="0.48" stroke-width="1.3" stroke-dasharray="3 3" visibility="hidden"/></svg>
          <div id="tlHoverTip" class="tl-hover-tip" hidden role="tooltip"></div>
        </div>
      </section>

      <details class="astro-details">
        <summary>${t('tl.addMilestone')}</summary>
        <form id="customEvForm" class="stack" style="gap:10px;margin-top:12px">
          <div class="form-grid">
            <div class="field">
              <label for="ceTitle">Milestone Title</label>
              <input id="ceTitle" class="input" type="text" required placeholder="e.g., First Job, Marriage, Moved Cities"/>
            </div>
            <div class="field">
              <label for="ceDate">Date</label>
              <input id="ceDate" class="input" type="date" required value="${astro.cal.dateStr}"/>
            </div>
            <div class="field">
              <label for="ceCat">Category</label>
              <select id="ceCat" class="input">
                <option value="PERSONAL">Personal</option>
                <option value="CAREER">Career &amp; Artha</option>
                <option value="LOVE">Marriage &amp; Family</option>
                <option value="HOME">Home &amp; Relocation</option>
                <option value="AWAKENING">Study &amp; Spiritual</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="ceNote">Notes</label>
            <input id="ceNote" class="input" type="text" placeholder="Optional note to compare against your active Dasha"/>
          </div>
          <div class="row" style="justify-content:flex-end">
            <button type="submit" class="btn btn-primary">Save Milestone</button>
          </div>
        </form>
      </details>

      <section class="card" aria-label="Life-Changing Event Dossiers">
        <div class="card-head">
          <h2 class="card-title" id="evSectionTitle">${t('tl.milestones')} (${initialCards.count})</h2>
          <input id="evSearchInput" class="input" type="search" value="${evSearch || ''}" placeholder="Filter events..." style="max-inline-size:280px;font-size:13px;padding:6px 10px"/>
        </div>

        <div class="row" style="gap:5px;margin-bottom:14px">
          ${CATS.map((c) => `<button type="button" class="btn btn-sm ${evCategory === c ? 'active' : ''}" data-ev-cat="${c}">${t(CAT_KEYS[c])}</button>`).join('')}
        </div>

        <div id="evCardsList" class="stack" style="gap:12px">${initialCards.html}</div>
      </section>
    </div>
  `;

  const svgEl = container.querySelector('#tlHorizonSvg');
  const hoverLine = container.querySelector('#tlHoverLine');
  const hoverTip = container.querySelector('#tlHoverTip');
  let scrubbing = false;
  const ageAtClientX = (clientX) => {
    const r = svgEl.getBoundingClientRect();
    const frac = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
    const svgX = frac * W;
    const hAge = clamp(startAge + ((svgX - PADL) / PW) * (endAge - startAge), startAge, endAge);
    return {hAge, svgX: clamp(svgX, PADL, W - PADR), frac};
  };
  const showHorizonTip = (clientX) => {
    const {hAge, svgX, frac} = ageAtClientX(clientX);
    hoverLine.setAttribute('x1', svgX.toFixed(1));
    hoverLine.setAttribute('x2', svgX.toFixed(1));
    hoverLine.setAttribute('visibility', 'visible');

    const cal = fromJulianDay(profile.birth.jd + hAge * SIDEREAL_YEAR, profile.birth.tz || 5.5);
    const datePretty = formatDisplayDate(cal.year, cal.month, cal.day);
    // Find nearest sampled curve point
    let bestPt = curves[0];
    let bestDist = Infinity;
    for (const pt of curves) {
      const dist = Math.abs(pt.age - hAge);
      if (dist < bestDist) { bestDist = dist; bestPt = pt; }
    }
    const dashas = profile.dashaData.dashas;
    const maha = dashas.find((d) => hAge >= d.startAge && hAge < d.endAge) || dashas[dashas.length - 1];
    const antar = maha?.antardashas?.find((a) => hAge >= a.startAge && hAge < a.endAge) || maha?.antardashas?.[0];
    const span = Math.max(0.05, endAge - startAge);
    const nearEv = profile.events.find((ev) => Math.abs(ev.age - hAge) / span < 0.018);

    hoverTip.hidden = false;
    hoverTip.innerHTML = `
      <div class="tl-tip-head">
        <b>${datePretty}</b>
        <span class="mono">${hAge.toFixed(1)}y</span>
      </div>
      <div class="tl-tip-dasha">${maha ? grahaName(maha.lord) : ''}${antar ? ` → ${grahaName(antar.subLord)}` : ''}${bestPt?.sadeSati ? ` · ${t('term.sadeSati')}` : ''}</div>
      <div class="tl-tip-scores">
        <span>${t('daily.lifeScore')}: <b>${Math.round(bestPt?.composite ?? 0)}</b></span>
        ${DIM_DEFS.filter((d) => activeDims[d.key]).slice(0, 3).map((d) => `<span style="color:${dimCols[d.key]}">${dimName(d.key).split('·')[0].trim()} <b>${Math.round(bestPt?.[d.key] ?? 0)}</b></span>`).join('')}
      </div>
      ${nearEv ? `<div class="tl-tip-ev">◆ ${nearEv.title}</div>` : ''}
    `;
    const clampedPct = clamp(frac * 100, 12, 88);
    hoverTip.style.left = `${clampedPct.toFixed(2)}%`;
  };
  const hideHorizonTip = () => {
    hoverLine.setAttribute('visibility', 'hidden');
    hoverTip.hidden = true;
  };
  const scrubToClientX = (clientX) => {
    const {hAge} = ageAtClientX(clientX);
    actions.setAge(clamp(hAge, 0, 100));
  };
  svgEl.addEventListener('pointerdown', (e) => {
    const dm = e.target.closest('[data-tl-jump]');
    if (dm) { actions.setAge(Number(dm.dataset.tlJump)); return; }
    scrubbing = true;
    svgEl.setPointerCapture(e.pointerId);
    showHorizonTip(e.clientX);
    scrubToClientX(e.clientX);
  });
  svgEl.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || scrubbing) showHorizonTip(e.clientX);
    if (scrubbing) scrubToClientX(e.clientX);
  });
  svgEl.addEventListener('pointerleave', () => { if (!scrubbing) hideHorizonTip(); });
  svgEl.addEventListener('pointerup', () => { scrubbing = false; });
  svgEl.addEventListener('pointercancel', () => { scrubbing = false; hideHorizonTip(); });

  container.addEventListener('click', (e) => {
    const sc = e.target.closest('[data-tl-scale]')?.dataset.tlScale;
    if (sc) { actions.setTimelineScale(sc); return; }
    const dim = e.target.closest('[data-tl-dim]')?.dataset.tlDim;
    if (dim) { actions.toggleDim(dim); return; }
    const cat = e.target.closest('[data-ev-cat]')?.dataset.evCat;
    if (cat) { actions.setEvCategory(cat); return; }
    const jmp = e.target.closest('[data-tl-jump]')?.dataset.tlJump;
    if (jmp !== undefined) { actions.setAge(Number(jmp)); return; }
    const aiEvId = e.target.closest('[data-tl-ai]')?.dataset.tlAi;
    if (aiEvId && actions.openAIDeepDive) {
      const found = profile.events.find((x) => String(x.id) === String(aiEvId));
      if (found) actions.openAIDeepDive(found);
      return;
    }
    const del = e.target.closest('[data-del-custom]')?.dataset.delCustom;
    if (del) { actions.deleteCustomEvent(del); }
  });

  const sIn = container.querySelector('#evSearchInput');
  const cardsList = container.querySelector('#evCardsList');
  const secTitle = container.querySelector('#evSectionTitle');
  sIn.addEventListener('input', () => {
    const res = buildEventCardsHtml(sIn.value);
    cardsList.innerHTML = res.html;
    secTitle.textContent = `Life-Changing Chapters (${res.count})`;
    actions.setEvSearchSilent(sIn.value);
  });

  container.querySelector('#customEvForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector('#ceTitle').value.trim();
    const date = container.querySelector('#ceDate').value;
    const category = container.querySelector('#ceCat').value;
    const note = container.querySelector('#ceNote').value.trim();
    if (!title || !date) return;
    actions.addCustomEvent({id: `ev-custom-${Date.now()}`, title, date, category, note});
  });
}
