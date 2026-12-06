// View 2: Fluid Multi-Scale Life-Unfolding Timeline & Detailed Life-Changing Events Studio
// Zooms smoothly between 100-Yr Lifetime, Active Mahadasha, Decade (±5y), and Single Year (12 Months),
// with toggleable dimensions, detailed astronomical proofs, and a Personal Life Milestone Journal.

import {clamp, fromJulianDay, GRAHAS, sampleLifeCurves, SIDEREAL_YEAR} from '../engine/ephemeris.js';

const SCALES = [
  {id: 'life', label: 'Full Life (0–100y)'},
  {id: 'maha', label: 'Active Mahadasha'},
  {id: 'decade', label: 'Decade (±5y)'},
  {id: 'year', label: '1 Year (Monthly)'},
];

const DIMS = [
  {key: 'artha', label: 'Artha · Career', color: '#c83e1d'},
  {key: 'dharma', label: 'Dharma · Purpose', color: '#b45309'},
  {key: 'kama', label: 'Kama · Love', color: '#0284c7'},
  {key: 'moksha', label: 'Moksha · Peace', color: '#15803d'},
  {key: 'vitality', label: 'Vitality · Health', color: '#7c3aed'},
];

const CATS = ['ALL', 'MAJOR', 'DASHA', 'CAREER', 'LOVE', 'HOME', 'KARMIC', 'AWAKENING', 'PERSONAL'];

export function renderTimelineView(container, appState, actions) {
  const {profile, astro, timelineScale, activeDims, evCategory, evSearch} = appState;
  const {age, lifeScores, activeDasha, activeEvent} = astro;

  // Determine exact age span for the chosen zoom scale
  let startAge = 0;
  let endAge = 100;
  let steps = 200;
  if (timelineScale === 'maha') {
    startAge = Math.max(0, activeDasha.maha.startAge);
    endAge = Math.min(100, activeDasha.maha.endAge);
    steps = 120;
  } else if (timelineScale === 'decade') {
    startAge = Math.max(0, age - 5);
    endAge = Math.min(100, startAge + 10);
    if (endAge - startAge < 10) startAge = Math.max(0, endAge - 10);
    steps = 120;
  } else if (timelineScale === 'year') {
    startAge = Math.max(0, Math.floor(age));
    endAge = Math.min(100, startAge + 1);
    steps = 72;
  }

  const curves = timelineScale === 'life'
    ? profile.curves
    : sampleLifeCurves(profile.natal, profile.dashaData.dashas, startAge, endAge, steps, profile.settings);

  // Build responsive SVG horizon chart
  const W = 980;
  const H = 250;
  const PADL = 38;
  const PADR = 18;
  const PADT = 26;
  const PADB = 30;
  const PW = W - PADL - PADR;
  const PH = H - PADT - PADB;
  const X = (a) => PADL + ((a - startAge) / Math.max(0.01, endAge - startAge)) * PW;
  const Y = (s) => PADT + PH - ((s - 10) / 90) * PH;

  let svg = '';
  // Gridlines
  for (const v of [25, 50, 75, 90]) {
    const yy = Y(v);
    svg += `<line x1="${PADL}" y1="${yy.toFixed(1)}" x2="${W - PADR}" y2="${yy.toFixed(1)}" stroke="#e3dfd4" stroke-dasharray="3 3" stroke-width="1"/>`;
    svg += `<text x="${PADL - 6}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="600" fill="#5a606c">${v}</text>`;
  }

  // Shani Sade Sati subtle shading across zoomed window
  let inSade = false;
  let sadeX0 = PADL;
  for (let i = 0; i < curves.length; i++) {
    const pt = curves[i];
    if (pt.sadeSati && !inSade) { inSade = true; sadeX0 = X(pt.age); }
    if ((!pt.sadeSati || i === curves.length - 1) && inSade) {
      inSade = false;
      const sadeX1 = X(pt.age);
      svg += `<rect x="${sadeX0.toFixed(1)}" y="${PADT}" width="${Math.max(2, sadeX1 - sadeX0).toFixed(1)}" height="${PH}" fill="rgba(29,78,216,0.06)"/>`;
    }
  }

  // Mahadasha or Bhukti Epoch bands
  const bands = timelineScale === 'maha' || timelineScale === 'decade'
    ? activeDasha.maha.antardashas.map((ad, idx) => ({
        start: ad.startAge, end: ad.endAge, label: `${activeDasha.maha.code}–${ad.subName}`, idx,
      }))
    : profile.dashaData.dashas.map((d) => ({start: d.startAge, end: d.endAge, label: d.name, idx: d.index}));

  for (const b of bands) {
    if (b.end < startAge || b.start > endAge) continue;
    const x0 = Math.max(PADL, X(b.start));
    const x1 = Math.min(W - PADR, X(b.end));
    const wBand = x1 - x0;
    if (wBand < 2) continue;
    svg += `<line x1="${x0.toFixed(1)}" y1="${PADT}" x2="${x0.toFixed(1)}" y2="${PADT + PH}" stroke="#cfc8b8" stroke-width="0.9"/>`;
    if (wBand > 44) {
      svg += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${PADT - 8}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5a606c">${b.label.toUpperCase()}</text>`;
    }
  }

  // Curves for active dimensions
  const buildPath = (key) => curves.map((pt, i) => `${i === 0 ? 'M' : 'L'}${X(pt.age).toFixed(1)} ${Y(pt[key]).toFixed(1)}`).join(' ');
  for (const d of DIMS) {
    if (!activeDims[d.key]) continue;
    svg += `<path d="${buildPath(d.key)}" fill="none" stroke="${d.color}" stroke-width="${d.key === 'artha' ? 2.4 : 1.9}" stroke-linejoin="round" opacity="${d.key === 'vitality' ? 0.78 : 0.92}"/>`;
  }

  // X Axis Ticks (Age + Calendar Year / Month)
  svg += `<line x1="${PADL}" y1="${PADT + PH}" x2="${W - PADR}" y2="${PADT + PH}" stroke="#16181d" stroke-width="1.2"/>`;
  const tickCount = timelineScale === 'year' ? 12 : 10;
  for (let i = 0; i <= tickCount; i++) {
    const a = startAge + (i / tickCount) * (endAge - startAge);
    const x = X(a);
    const cal = fromJulianDay(profile.birth.jd + a * SIDEREAL_YEAR, profile.birth.tz);
    const lbl = timelineScale === 'year' ? cal.monthYear : `${a.toFixed(timelineScale === 'life' ? 0 : 1)}y (${cal.year})`;
    svg += `<line x1="${x.toFixed(1)}" y1="${PADT + PH}" x2="${x.toFixed(1)}" y2="${PADT + PH + 5}" stroke="#16181d" stroke-width="1"/>`;
    if (i % (timelineScale === 'year' ? 2 : 2) === 0 || i === tickCount) {
      svg += `<text x="${Math.min(W - 36, Math.max(PADL + 22, x)).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="#3e434d">${lbl}</text>`;
    }
  }

  // Event Diamonds within zoomed span
  for (const ev of profile.events) {
    if (ev.age < startAge || ev.age > endAge) continue;
    const x = X(ev.age);
    const cy = PADT + PH - 9;
    const isAct = activeEvent && ev.id === activeEvent.id;
    const r = isAct ? 7 : ev.intensity === 'MAJOR' ? 5.2 : 4;
    const col = ev.polarity === 'AUSPICIOUS' ? '#15803d' : ev.polarity === 'TRANSFORMATIVE' ? '#c83e1d' : '#a16207';
    svg += `<polygon data-tl-jump="${ev.age}" points="${x.toFixed(1)},${cy - r} ${(x + r).toFixed(1)},${cy} ${x.toFixed(1)},${cy + r} ${(x - r).toFixed(1)},${cy}" fill="${isAct ? '#c83e1d' : '#fff'}" stroke="${col}" stroke-width="1.8" style="cursor:pointer"><title>${ev.age.toFixed(1)}y (${ev.windowLabel || ev.dateStr}): ${ev.title}</title></polygon>`;
  }

  // Current Age Playhead Cursor
  if (age >= startAge && age <= endAge) {
    const px = X(age);
    svg += `<line x1="${px.toFixed(1)}" y1="${PADT}" x2="${px.toFixed(1)}" y2="${PADT + PH}" stroke="#c83e1d" stroke-width="2.2"/>`;
    svg += `<circle cx="${px.toFixed(1)}" cy="${Y(lifeScores.composite).toFixed(1)}" r="5" fill="#c83e1d" stroke="#fff" stroke-width="1.8"/>`;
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
      return {count: 0, html: `<div class="card" style="text-align:center;color:var(--ink-mute)">No events matched your filter. Try choosing ALL or clearing the search box.</div>`};
    }
    const html = filtered
      .map((ev) => {
        const isAct = activeEvent && ev.id === activeEvent.id;
        const isCustom = String(ev.id).startsWith('ev-custom-');
        const g = GRAHAS[ev.planet ?? 4];
        return `
      <article class="event-card ${isAct ? 'active' : ''}">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
          <div>
            <div class="row" style="gap:6px;margin-bottom:4px">
              <span class="badge ${ev.intensity === 'MAJOR' ? 'badge-accent' : ev.polarity === 'AUSPICIOUS' ? 'badge-good' : 'badge-gold'}">${ev.intensity || 'MILESTONE'} · ${ev.category}</span>
              <span class="badge badge-mute">Age ${ev.age.toFixed(1)}y · ${ev.windowLabel || ev.dateStr}</span>
              <span class="badge" style="background:${g.bg};color:${g.color}">${g.glyph} ${g.sanskrit}</span>
            </div>
            <h3 style="font-size:15.5px;font-weight:800;color:var(--ink)">${ev.title}</h3>
          </div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${isAct ? 'btn-primary' : ''}" data-tl-jump="${ev.age}">Inspect Sky Here</button>
            ${isCustom ? `<button type="button" class="btn btn-sm" data-del-custom="${ev.id}" title="Delete milestone" style="color:var(--accent)">✕</button>` : ''}
          </div>
        </div>
        <p style="margin:8px 0 6px;font-size:13.5px;color:var(--ink);line-height:1.58">${ev.detailedNarrative || ev.summary}</p>
        ${
          ev.triggerProof && ev.triggerProof.length
            ? `<div style="margin-top:8px;padding:10px 12px;border-radius:8px;background:var(--bg-subtle)">
                <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--ink-mute)">Astronomical Trigger Proof (Why the Sky Activates This)</div>
                <ul class="proof-list">${ev.triggerProof.map((p) => `<li>${p}</li>`).join('')}</ul>
              </div>`
            : `<div class="mono" style="font-size:11.5px;color:var(--ink-mute);margin-top:6px">${ev.formula || ''}</div>`
        }
        ${
          ev.guidance
            ? `<div style="margin-top:8px;padding:8px 11px;border-radius:8px;background:var(--good-soft);font-size:12.5px;color:var(--ink-sec)">
                <b style="color:var(--good)">Practical Alignment:</b> ${ev.guidance}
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
      <!-- ZOOMABLE MULTI-DIMENSION LIFE HORIZON CARD -->
      <section class="card" aria-label="Multi-Scale Life Unfolding Horizon">
        <div class="card-head">
          <div>
            <h2 class="card-title">Fluid Life-Unfolding Horizon · ${profile.birth.name}</h2>
            <div class="card-subtitle">Drag or tap directly on the graph to scrub time smoothly · Blue shading = Shani Sade Sati cycles</div>
          </div>
          <div class="row" style="gap:4px">
            ${SCALES.map((s) => `<button type="button" class="btn btn-sm ${timelineScale === s.id ? 'active' : ''}" data-tl-scale="${s.id}">${s.label}</button>`).join('')}
          </div>
        </div>

        <!-- Dimension Toggles + Live Readouts -->
        <div class="row" style="justify-content:space-between;margin-bottom:10px">
          <div class="row" style="gap:6px">
            ${DIMS.map(
              (d) => `
              <button type="button" class="btn btn-sm" data-tl-dim="${d.key}" aria-pressed="${Boolean(activeDims[d.key])}" style="${activeDims[d.key] ? `background:${d.color};border-color:${d.color};color:#fff` : ''}">
                ${d.label}: <b>${lifeScores[d.key]}</b>
              </button>`,
            ).join('')}
          </div>
          <span class="badge ${lifeScores.sadeSati ? 'badge-accent' : 'badge-good'}">
            ${lifeScores.sadeSati ? `⚠ Shani Sade Sati · ${lifeScores.sadeSatiPhase}` : `Composite Flow: ${lifeScores.composite}/100 · Guru H${lifeScores.jupFromLagna} (${lifeScores.jupBindus} Bindus)`}
          </span>
        </div>

        <div class="table-wrap" style="border:0;background:transparent" tabindex="0" role="region" aria-label="Interactive Life Curve">
          <svg id="tlHorizonSvg" viewBox="0 0 ${W} ${H}" style="width:100%;min-inline-size:620px;height:auto;display:block;cursor:ew-resize;touch-action:none">${svg}</svg>
        </div>
      </section>

      <!-- PERSONAL MILESTONE JOURNAL (ADD / CALIBRATE REAL LIFE EVENTS) -->
      <details class="astro-details">
        <summary>+ Record a Personal Life Milestone (Verify Past Events or Track Future Goals on Your Dasha Timeline)</summary>
        <form id="customEvForm" class="stack" style="gap:10px;margin-top:12px">
          <div class="form-grid">
            <div class="field">
              <label for="ceTitle">Milestone Title</label>
              <input id="ceTitle" class="input" type="text" required placeholder="e.g., First Job / Marriage / Moved Abroad / Bought Home"/>
            </div>
            <div class="field">
              <label for="ceDate">Exact Date (or Auto-Computed from Age)</label>
              <input id="ceDate" class="input" type="date" required value="${astro.cal.dateStr}"/>
            </div>
            <div class="field">
              <label for="ceCat">Domain Category</label>
              <select id="ceCat" class="input">
                <option value="PERSONAL">Personal Milestone</option>
                <option value="CAREER">Career &amp; Artha</option>
                <option value="LOVE">Marriage &amp; Family</option>
                <option value="HOME">Home &amp; Relocation</option>
                <option value="AWAKENING">Study &amp; Spiritual</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="ceNote">What Happened / Personal Reflections</label>
            <input id="ceNote" class="input" type="text" placeholder="Optional note to compare against active Mahadasha &amp; transits…"/>
          </div>
          <div class="row" style="justify-content:flex-end">
            <button type="submit" class="btn btn-primary">Save Milestone to Timeline</button>
          </div>
        </form>
      </details>

      <!-- DETAILED LIFE-CHANGING EVENTS DOSSIERS -->
      <section class="card" aria-label="Detailed Life-Changing Events Dossiers">
        <div class="card-head">
          <div>
            <h2 class="card-title" id="evSectionTitle">Life-Changing Chapters &amp; Double-Transit Dossiers (${initialCards.count} Milestones)</h2>
            <div class="card-subtitle">Every milestone lists its exact astronomical trigger chain, houses ruled, D-9/D-10 strength, and practical guidance</div>
          </div>
          <input id="evSearchInput" class="input" type="search" value="${evSearch || ''}" placeholder="Filter events (e.g. Career, Sade Sati, Marriage)..." style="max-inline-size:280px;font-size:13px;padding:6px 10px"/>
        </div>

        <div class="row" style="gap:5px;margin-bottom:14px">
          ${CATS.map((c) => `<button type="button" class="btn btn-sm ${evCategory === c ? 'active' : ''}" data-ev-cat="${c}">${c}</button>`).join('')}
        </div>

        <div id="evCardsList" class="stack" style="gap:12px">${initialCards.html}</div>
      </section>
    </div>
  `;

  // Direct scrub on SVG Horizon Chart
  const svgEl = container.querySelector('#tlHorizonSvg');
  let scrubbing = false;
  const scrubToClientX = (clientX) => {
    const r = svgEl.getBoundingClientRect();
    const frac = clamp((clientX - r.left) / r.width, 0, 1);
    const svgX = frac * W;
    const newAge = clamp(startAge + ((svgX - PADL) / PW) * (endAge - startAge), 0, 100);
    actions.setAge(newAge);
  };
  svgEl.addEventListener('pointerdown', (e) => {
    const dm = e.target.closest('[data-tl-jump]');
    if (dm) { actions.setAge(Number(dm.dataset.tlJump)); return; }
    scrubbing = true;
    svgEl.setPointerCapture(e.pointerId);
    scrubToClientX(e.clientX);
  });
  svgEl.addEventListener('pointermove', (e) => { if (scrubbing) scrubToClientX(e.clientX); });
  svgEl.addEventListener('pointerup', () => { scrubbing = false; });
  svgEl.addEventListener('pointercancel', () => { scrubbing = false; });

  container.addEventListener('click', (e) => {
    const sc = e.target.closest('[data-tl-scale]')?.dataset.tlScale;
    if (sc) { actions.setTimelineScale(sc); return; }
    const dim = e.target.closest('[data-tl-dim]')?.dataset.tlDim;
    if (dim) { actions.toggleDim(dim); return; }
    const cat = e.target.closest('[data-ev-cat]')?.dataset.evCat;
    if (cat) { actions.setEvCategory(cat); return; }
    const jmp = e.target.closest('[data-tl-jump]')?.dataset.tlJump;
    if (jmp !== undefined) { actions.setAge(Number(jmp)); return; }
    const del = e.target.closest('[data-del-custom]')?.dataset.delCustom;
    if (del) { actions.deleteCustomEvent(del); }
  });

  // Update only #evCardsList in place while typing so search input never loses keyboard focus!
  const sIn = container.querySelector('#evSearchInput');
  const cardsList = container.querySelector('#evCardsList');
  const secTitle = container.querySelector('#evSectionTitle');
  sIn.addEventListener('input', () => {
    const res = buildEventCardsHtml(sIn.value);
    cardsList.innerHTML = res.html;
    secTitle.textContent = `Life-Changing Chapters & Double-Transit Dossiers (${res.count} Milestones)`;
    actions.setEvSearchSilent(sIn.value);
  });

  container.querySelector('#customEvForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector('#ceTitle').value.trim();
    const dateStr = container.querySelector('#ceDate').value;
    const category = container.querySelector('#ceCat').value;
    const note = container.querySelector('#ceNote').value.trim();
    if (!title || !dateStr) return;
    actions.addCustomEvent({title, dateStr, category, note});
  });
}
