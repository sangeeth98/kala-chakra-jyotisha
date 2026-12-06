// Large-Screen Gamified Observatory Cockpit (Laptop & iPad >= 768px)
// Full-viewport 3D Kala-Chakra celestial stage + floating expandable HUD wings +
// 1-click Period & Era Warp Deck (Mahadashas / Antardashas / Turning Points) +
// frosted-glass floating analysis drawers that keep the live Period Deck interactive underneath.

import {BHAVA_DOMAINS, clamp, GRAHAS} from '../engine/ephemeris.js';
import {CHART_TABS, renderKundali} from './kundali.js';
import {createOrrery3D} from './orrery-3d.js';
import {renderCalendarView} from './view-calendar.js';
import {renderDashasView} from './view-dashas.js';
import {renderObservatoryView} from './view-observatory.js';
import {renderSpouseView} from './view-spouse.js';
import {renderTimelineView} from './view-timeline.js';

const DIMS = [
  {key: 'artha', label: 'Artha · Career', color: '#f97316'},
  {key: 'dharma', label: 'Dharma · Purpose', color: '#eab308'},
  {key: 'kama', label: 'Kama · Love', color: '#38bdf8'},
  {key: 'moksha', label: 'Moksha · Peace', color: '#22c55e'},
  {key: 'vitality', label: 'Vitality · Health', color: '#a855f7'},
];

const CAT_COLORS = {
  MAJOR: '#f97316',
  DASHA: '#eab308',
  CAREER: '#fb923c',
  LOVE: '#38bdf8',
  HOME: '#22c55e',
  KARMIC: '#818cf8',
  AWAKENING: '#c084fc',
  PERSONAL: '#f43f5e',
};

const DRAWER_META = {
  observatory: {title: 'Full Chart Matrix, Panchanga & Parashari Yogas', sub: 'Complete 9-Navagraha table, Vargottama & Shadbala diagnostics'},
  timeline: {title: 'Multi-Scale Life Horizon & Detailed Event Dossiers', sub: 'Double-Transit proofs, 3-Phase Sade Sati, guidance & personal milestone journal'},
  calendar: {title: 'Personalized Monthly Vedic Almanac', sub: 'Daily Tithi, Birth-Moon Tarabala, Chandrashtama alerts & planetary ingresses'},
  dashas: {title: '120-Year Vimshottari Dashas & Calculation Dimensions', sub: 'Switch Ayanamsha, House System & Life-Flow weights live'},
  spouse: {title: 'Partner / Spouse Analysis & Synchronized Joint Life Unfolding', sub: '36-pt Ashtakoota Guna Milan, Kuja balance, Mutual Synastry & Shared Couple Curve'},
};

export function createCockpit({root, brandSvg, icons, playSpeeds, actions}) {
  const wrap = document.createElement('div');
  wrap.className = 'cockpit-shell';
  wrap.innerHTML = `
    <!-- FULL-BLEED 3D CELESTIAL STAGE -->
    <canvas id="ckCanvas" class="cockpit-canvas" aria-label="Interactive 3D Kala-Chakra Celestial Orrery"></canvas>

    <!-- FLOATING TOP COMMAND DOCK -->
    <header class="ck-topbar">
      <div class="ck-top-left">
        <span class="brand-mark" aria-hidden="true">${brandSvg}</span>
        <div class="ck-id-block">
          <div class="ck-title">Kala-Chakra Observatory</div>
          <div id="ckSub" class="ck-sub"></div>
        </div>
        <button type="button" id="ckBirthBtn" class="ck-pill ck-pill-accent">✎ Birth &amp; Map</button>
      </div>

      <nav class="ck-nav" role="tablist" aria-label="Cockpit Views">
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="stage" aria-selected="true">${icons.observatory} <span>3D Stage</span></button>
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="timeline" aria-selected="false">${icons.timeline} <span>Timeline &amp; Events</span></button>
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="calendar" aria-selected="false">${icons.calendar} <span>Calendar</span></button>
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="dashas" aria-selected="false">${icons.dashas} <span>Dashas &amp; Tune</span></button>
        <button type="button" role="tab" class="ck-tab ck-tab-spouse" data-ck-drawer="spouse" aria-selected="false">${icons.spouse} <span>Partner</span></button>
      </nav>

      <div class="ck-top-right">
        <button type="button" id="ckThemeBtn" class="ck-pill" title="Toggle Deep Cosmos vs Light Studio Atmosphere">✦ Cosmos</button>
        <button type="button" id="ckZenBtn" class="ck-pill" aria-pressed="false" title="Toggle HUD Side Panels (Key H)">◫ Zen</button>
        <button type="button" id="ckReaderBtn" class="ck-pill" title="Switch to Full-Page Scrollable Reader Layout">⊞ Reader</button>
        <button type="button" id="ckHelpBtn" class="ck-pill" title="Vedic Astrology Glossary & Guide (Key ?)">? Guide</button>
      </div>
    </header>

    <!-- FLOATING LEFT HUD WING: LIFE-FORCE TELEMETRY & TURNING POINT QUEST -->
    <aside id="ckWingLeft" class="ck-wing ck-wing-left" aria-label="Live Life-Force Telemetry">
      <section class="ck-hud-card">
        <div class="ck-hud-head">
          <div>
            <div class="ck-hud-title">LIFE-FORCE TELEMETRY</div>
            <div id="ckTaraSub" class="ck-hud-sub"></div>
          </div>
          <div class="row" style="gap:5px;flex-wrap:nowrap;flex-shrink:0">
            <span id="ckCompScore" class="ck-score-pill">80</span>
            <button type="button" class="ck-icon-btn" data-ck-drawer="timeline" title="Expand Full Timeline &amp; Dossiers" aria-label="Expand Full Timeline &amp; Dossiers">⤢</button>
          </div>
        </div>
        <div id="ckGauges" class="ck-gauges"></div>
        <div id="ckAlerts" class="ck-alerts"></div>
      </section>

      <section class="ck-hud-card">
        <div class="ck-hud-head">
          <div>
            <div class="ck-hud-title">ACTIVE CHAPTER &amp; TURNING POINT</div>
            <div id="ckDashaLine" class="ck-hud-sub"></div>
          </div>
          <button type="button" class="ck-icon-btn" data-ck-drawer="dashas" title="Expand Full Dasha Roadmap" aria-label="Expand Full Dasha Roadmap">⤢</button>
        </div>
        <div class="ck-prog-track"><div id="ckMahaProg" class="ck-prog-fill"></div></div>
        <div id="ckActiveEvent" class="ck-quest-box"></div>
        <div class="ck-quest-actions">
          <button type="button" id="ckPrevEv" class="ck-pill ck-pill-xs">◀ Prev Turning Pt</button>
          <button type="button" id="ckNextEv" class="ck-pill ck-pill-xs">Next Turning Pt ▶</button>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-drawer="timeline">Dossiers ⤢</button>
        </div>
      </section>
    </aside>

    <!-- FLOATING RIGHT HUD WING: MINI-KUNDALI & GRAHA INSPECTOR -->
    <aside id="ckWingRight" class="ck-wing ck-wing-right" aria-label="Kundali &amp; Planet Telemetry">
      <section class="ck-hud-card">
        <div class="ck-hud-head">
          <div class="ck-hud-title">KUNDALI MATRIX</div>
          <button type="button" class="ck-icon-btn" data-ck-drawer="observatory" title="Expand Full Chart, Panchanga &amp; Yogas" aria-label="Expand Full Chart, Panchanga &amp; Yogas">⤢</button>
        </div>
        <div id="ckChartTabs" class="ck-mini-tabs"></div>
        <div class="ck-kundali-box">
          <svg id="ckKundaliSvg" viewBox="0 0 360 250" role="img" aria-label="Interactive Kundali Matrix" style="width:100%;height:auto;display:block"></svg>
        </div>
      </section>

      <section class="ck-hud-card">
        <div class="ck-hud-head">
          <div class="ck-hud-title">SELECTED GRAHA INSPECTOR</div>
          <button type="button" id="ckFocusCamBtn" class="ck-pill ck-pill-xs" title="Zoom 3D camera onto selected planet">◎ Focus 3D</button>
        </div>
        <div id="ckGrahaPills" class="ck-graha-dock"></div>
        <div id="ckGrahaReadout" class="ck-graha-readout"></div>
      </section>
    </aside>

    <!-- FLOATING STAGE CAMERA & LAYER CONTROLS (BOTTOM-CENTER ABOVE DECK) -->
    <div id="ckStageTools" class="ck-stage-tools" aria-label="3D Stage Camera and Layer Controls">
      <div class="ck-tool-group">
        <button type="button" class="ck-pill ck-pill-xs active" data-cam="orrery">3D Orrery</button>
        <button type="button" class="ck-pill ck-pill-xs" data-cam="top">Top Dial</button>
        <button type="button" class="ck-pill ck-pill-xs" data-cam="horizon">Horizon</button>
        <button type="button" class="ck-pill ck-pill-xs" data-zoom="-110" aria-label="Zoom in">＋</button>
        <button type="button" class="ck-pill ck-pill-xs" data-zoom="110" aria-label="Zoom out">－</button>
      </div>
      <div class="ck-tool-group">
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showNatal" aria-pressed="true">Natal</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showDrishti" aria-pressed="true">Drishti</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showBindus" aria-pressed="true">Bindus</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showTrails" aria-pressed="true">Trails</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="alignLagnaEast" aria-pressed="true">Lagna East</button>
      </div>
    </div>

    <!-- FLOATING FROSTED-GLASS ANALYSIS DRAWER (OPENS OVER 3D STAGE WHILE KEEPING PERIOD DECK LIVE) -->
    <section id="ckDrawer" class="ck-drawer" hidden aria-label="Detailed Analysis Overlay">
      <div class="ck-drawer-head">
        <div>
          <h2 id="ckDrawerTitle" class="ck-drawer-title"></h2>
          <div id="ckDrawerSub" class="ck-drawer-sub"></div>
        </div>
        <button type="button" id="ckDrawerClose" class="ck-pill ck-pill-accent">✕ Back to 3D Stage</button>
      </div>
      <div id="ckDrawerBody" class="ck-drawer-body"></div>
    </section>

    <!-- GAMIFIED BOTTOM PERIOD & TIME WARP DECK (ALWAYS ACCESSIBLE) -->
    <footer class="ck-deck" aria-label="Period Switcher and Time Warp Deck">
      <!-- Row 1: Easy 1-Click Period Toggle (Mahadasha Eras | Sub-Periods | Turning Points) -->
      <div class="ck-period-row">
        <div class="ck-period-mode" role="group" aria-label="Period Toggle Mode">
          <button type="button" class="ck-pm-btn active" data-pm="eras">Eras (Mahadasha)</button>
          <button type="button" class="ck-pm-btn" data-pm="bhukti">Sub-Periods</button>
          <button type="button" class="ck-pm-btn" data-pm="milestones">Turning Points</button>
        </div>
        <div id="ckPeriodStrip" class="ck-period-strip"></div>
      </div>

      <!-- Row 2: Fluid Scrubbing Track with Glowing Milestone Diamonds + Transport -->
      <div class="ck-transport-row">
        <div class="ck-tr-readout">
          <span id="ckAge" class="ck-age">36.6y</span>
          <input id="ckDateInput" type="date" class="ck-input-date" aria-label="Jump to exact date"/>
          <span id="ckDashaBadge" class="ck-dasha-chip">RA · SK · BU</span>
        </div>

        <div class="ck-scrubber-wrap">
          <div id="ckEventPins" class="ck-event-pins" aria-hidden="true"></div>
          <input id="ckSlider" type="range" class="astro-range ck-range" min="0" max="100" step="0.02" value="36.6" aria-label="Scrub life timeline from age 0 to 100"/>
        </div>

        <div class="ck-tr-controls">
          <button type="button" id="ckPlay" class="ck-pill ck-pill-accent" aria-pressed="false" title="Play / Pause Time Flow (Space)">▶ Play</button>
          <select id="ckSpeed" class="ck-select" aria-label="Playback speed">
            ${playSpeeds.map((s, idx) => `<option value="${idx}">${s.label}</option>`).join('')}
          </select>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-step="-1" title="Back 1 Year">−1Y</button>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-step="${-1 / 12}" title="Back 1 Month">−1M</button>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-step="${-1 / 365.256}" title="Back 1 Day">−1D</button>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-step="${1 / 365.256}" title="Forward 1 Day">+1D</button>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-step="${1 / 12}" title="Forward 1 Month">+1M</button>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-step="1" title="Forward 1 Year">+1Y</button>
          <button type="button" id="ckBirthJump" class="ck-pill ck-pill-xs">Birth</button>
          <button type="button" id="ckTodayJump" class="ck-pill ck-pill-xs">Today</button>
        </div>
      </div>
    </footer>
  `;

  root.appendChild(wrap);
  const $ = (s) => wrap.querySelector(s);

  let periodMode = 'eras'; // 'eras' | 'bhukti' | 'milestones'
  let openDrawer = null; // null | 'observatory' | 'timeline' | 'calendar' | 'dashas' | 'spouse'
  let zenMode = false;
  let lastState = null;
  let lastDrawerRenderKey = '';

  const orrery = createOrrery3D($('#ckCanvas'), {
    onSelectGraha: (gid) => actions.setTracked(gid),
  });

  function findClosestEventIdx(events, age) {
    let best = 0;
    let bestD = Infinity;
    events.forEach((ev, i) => {
      const d = Math.abs(ev.age - age);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  function renderPeriodStrip(appState) {
    const {profile, astro, age} = appState;
    const strip = $('#ckPeriodStrip');
    if (periodMode === 'eras') {
      const dashas = profile.dashaData.dashas.filter((d) => d.startAge < 100);
      strip.innerHTML = dashas
        .map((d) => {
          const isAct = age >= d.startAge && age < d.endAge;
          const g = GRAHAS[d.lord];
          const pct = isAct ? clamp(((age - d.startAge) / Math.max(0.1, d.endAge - d.startAge)) * 100, 2, 100) : 0;
          const jumpAge = clamp(d.startAge + 0.15, 0, 99.8);
          return `<button type="button" class="ck-era-chip ${isAct ? 'active' : ''}" data-warp="${jumpAge.toFixed(2)}" style="--era-col:${g.color};--era-pct:${pct.toFixed(1)}%">
            <span class="p-dot" style="background:${g.color}"></span>
            <b>${g.sanskrit}</b>
            <span class="ck-era-span">${Math.round(d.startAge)}–${Math.min(100, Math.round(d.endAge))}y</span>
          </button>`;
        })
        .join('');
    } else if (periodMode === 'bhukti') {
      const currMaha = profile.dashaData.dashas.find((d) => age >= d.startAge && age < d.endAge) || profile.dashaData.dashas[0];
      strip.innerHTML = currMaha.antardashas
        .map((ad) => {
          const isAct = age >= ad.startAge && age < ad.endAge;
          const g = GRAHAS[ad.subLord];
          const jumpAge = clamp(ad.startAge + 0.05, 0, 99.9);
          return `<button type="button" class="ck-era-chip ${isAct ? 'active' : ''}" data-warp="${jumpAge.toFixed(2)}" style="--era-col:${g.color}">
            <span class="p-dot" style="background:${g.color}"></span>
            <b>${currMaha.name.slice(0, 2)}–${ad.subName}</b>
            <span class="ck-era-span">${ad.startDate.slice(0, 4)}–${ad.endDate.slice(2, 4)}</span>
          </button>`;
        })
        .join('');
    } else {
      const majors = appState.allEvents.filter((e) => e.intensity === 'MAJOR' || e.category === 'PERSONAL').slice(0, 28);
      const closestIdx = findClosestEventIdx(majors, age);
      strip.innerHTML = majors
        .map((ev, i) => {
          const isAct = i === closestIdx && Math.abs(ev.age - age) < 1.2;
          const col = CAT_COLORS[ev.category] || '#f97316';
          return `<button type="button" class="ck-era-chip ${isAct ? 'active' : ''}" data-warp="${ev.age.toFixed(2)}" style="--era-col:${col}" title="${ev.title} (${ev.windowLabel || ev.dateStr})">
            <span class="p-dot" style="background:${col}"></span>
            <b>${ev.title.split('·')[0].trim().slice(0, 22)}</b>
            <span class="ck-era-span">${ev.age.toFixed(0)}y</span>
          </button>`;
        })
        .join('');
    }
  }

  function renderDrawerContent(appState, force = false) {
    const drawer = $('#ckDrawer');
    if (!openDrawer) {
      drawer.hidden = true;
      return;
    }
    drawer.hidden = false;
    const meta = DRAWER_META[openDrawer];
    $('#ckDrawerTitle').textContent = meta.title;
    $('#ckDrawerSub').textContent = meta.sub;

    // Avoid tearing down focused search input inside Timeline while scrubbing/typing
    const renderKey = `${openDrawer}|${appState.profile.birth.jd}|${appState.age.toFixed(3)}|${appState.tracked}|${appState.chartMode}|${appState.spouseChartMode}|${appState.timelineScale}|${appState.evCategory}|${appState.selectedMahaIdx}|${appState.spouseProfile?.birth.jd || ''}|${JSON.stringify(appState.activeDims)}|${JSON.stringify(appState.profile.settings)}|${appState.customEvents.length}`;
    if (!force && renderKey === lastDrawerRenderKey) return;
    lastDrawerRenderKey = renderKey;

    const body = $('#ckDrawerBody');
    const host = document.createElement('div');
    body.replaceChildren(host);
    if (openDrawer === 'observatory') renderObservatoryView(host, appState, actions);
    else if (openDrawer === 'timeline') renderTimelineView(host, appState, actions);
    else if (openDrawer === 'calendar') renderCalendarView(host, appState, actions);
    else if (openDrawer === 'dashas') renderDashasView(host, appState, actions);
    else if (openDrawer === 'spouse') renderSpouseView(host, appState, actions);
  }

  function setDrawer(name) {
    openDrawer = name === 'stage' || !name ? null : name;
    wrap.querySelectorAll('[data-ck-drawer]').forEach((b) => {
      if (b.getAttribute('role') === 'tab') {
        const target = b.dataset.ckDrawer;
        b.setAttribute('aria-selected', String((openDrawer || 'stage') === target));
      }
    });
    if (lastState) renderDrawerContent(lastState, true);
  }

  function update(appState, {playing, playSpeedIdx, theme, wheelOpts}) {
    lastState = appState;
    const {profile, astro, age, tracked, chartMode, allEvents} = appState;
    const {natal, transit, activeDasha, lifeScores, tarabala, chandrashtama} = astro;

    wrap.dataset.theme = theme;
    wrap.classList.toggle('zen', zenMode);
    $('#ckThemeBtn').textContent = theme === 'cosmos' ? '✦ Cosmos' : '☀ Studio';
    $('#ckZenBtn').setAttribute('aria-pressed', String(zenMode));
    $('#ckZenBtn').textContent = zenMode ? '◫ Show HUD' : '◫ Zen';

    // Update 3D Orrery
    orrery.setState(astro, tracked, wheelOpts, theme);

    // Top identity subtitle
    $('#ckSub').textContent = `${profile.birth.name} · ${natal.lagna.rashiName} Lagna · ${natal.grahas[1].rashiName} Moon · ${profile.birth.placeName}`;

    // Left HUD Card 1: Life-Force Gauges
    $('#ckCompScore').textContent = `${lifeScores.composite}`;
    $('#ckTaraSub').textContent = `Tarabala: ${tarabala.name} (${tarabala.badge}) · ${astro.cal.displayDate}`;
    $('#ckGauges').innerHTML = DIMS.map((d) => {
      const val = lifeScores[d.key];
      return `<div class="ck-gauge-row">
        <div class="ck-gauge-lbl"><span>${d.label}</span><b>${val}</b></div>
        <div class="ck-gauge-bar"><div class="ck-gauge-fill" style="width:${val}%;background:${d.color}"></div></div>
      </div>`;
    }).join('');

    const alerts = [];
    if (lifeScores.sadeSati) {
      alerts.push(`<span class="badge badge-violet">Shani Sade Sati · ${lifeScores.sadePhase}</span>`);
    } else {
      alerts.push(`<span class="badge badge-good">Sade Sati Clear</span>`);
    }
    if (chandrashtama) alerts.push(`<span class="badge badge-accent">⚠ Chandrashtama Day</span>`);
    alerts.push(`<span class="badge badge-blue">Guru H${transit.grahas[4].house} (${natal.bindusByRashi[transit.grahas[4].rashi]}b)</span>`);
    $('#ckAlerts').innerHTML = alerts.join('');

    // Left HUD Card 2: Active Chapter & Nearest Turning Point
    const maha = activeDasha.maha;
    const mahaPct = clamp(((age - maha.startAge) / Math.max(0.1, maha.endAge - maha.startAge)) * 100, 2, 100);
    $('#ckDashaLine').textContent = `${maha.name} → ${activeDasha.antar.subName} → ${activeDasha.pratyantarName} (${maha.startDate.slice(0, 4)}–${maha.endDate.slice(0, 4)})`;
    $('#ckMahaProg').style.width = `${mahaPct.toFixed(1)}%`;

    const cIdx = findClosestEventIdx(allEvents, age);
    const ev = allEvents[cIdx];
    if (ev) {
      const col = CAT_COLORS[ev.category] || '#f97316';
      const blurb = ev.summary || ev.formula || ev.detailedNarrative || '';
      $('#ckActiveEvent').innerHTML = `
        <div class="row" style="justify-content:space-between;gap:6px;margin-bottom:3px">
          <span class="ck-quest-tag" style="color:${col}">${ev.category} · Age ${ev.age.toFixed(1)}y</span>
          <span class="ck-hud-sub">${ev.windowLabel || ev.dateStr}</span>
        </div>
        <div class="ck-quest-title">${ev.title}</div>
        <div class="ck-quest-desc">${blurb}</div>
      `;
    }

    // Right HUD Card 3: Mini Kundali & Selected Graha Inspector
    $('#ckChartTabs').innerHTML = CHART_TABS.map(
      (ct) => `<button type="button" class="ck-mini-tab ${chartMode === ct.id ? 'active' : ''}" data-ck-cm="${ct.id}">${ct.label}</button>`,
    ).join('');
    renderKundali($('#ckKundaliSvg'), natal, transit, chartMode, tracked, 360, 250);

    $('#ckGrahaPills').innerHTML = GRAHAS.map(
      (g) => `<button type="button" class="ck-g-btn ${g.i === tracked ? 'active' : ''}" data-ck-graha="${g.i}" title="${g.sanskrit} (${g.english})">
        <span class="p-dot" style="background:${g.color}"></span>${g.code}
      </button>`,
    ).join('');

    const tG = transit.grahas[tracked];
    const nG = natal.grahas[tracked];
    $('#ckGrahaReadout').innerHTML = `
      <div class="row" style="justify-content:space-between;gap:6px;margin-bottom:5px">
        <b style="font-size:13px">${tG.glyph} ${tG.sanskrit} <span style="opacity:.7">(${tG.english})</span></b>
        <span class="badge ${tG.retro ? 'badge-accent' : 'badge-good'}">${tG.retro ? 'Vakri' : 'Margi'} · ${nG.shadbalaRupas}R</span>
      </div>
      <div class="ck-g-meta">
        <div><span>TRANSIT</span><b>${tG.rashiName} ${tG.degFormatted} (H${tG.house})</b></div>
        <div><span>NATAL</span><b>${nG.rashiName} (H${nG.house}) · ${nG.dignity.split(' ')[0]}</b></div>
        <div><span>ROLE</span><b>${nG.functional.role}</b></div>
        <div><span>DRISHTI</span><b>Houses ${tG.aspectedHouses.join(', ')}</b></div>
      </div>
    `;

    // Stage layer pressed states
    wrap.querySelectorAll('[data-lopt]').forEach((b) => {
      b.setAttribute('aria-pressed', String(Boolean(wheelOpts[b.dataset.lopt])));
    });

    // Bottom Period Strip & Time Warp Controls
    renderPeriodStrip(appState);

    $('#ckAge').textContent = `${age.toFixed(1)}y`;
    $('#ckDateInput').value = astro.cal.dateStr;
    $('#ckDashaBadge').textContent = activeDasha.shortCode;

    const slider = $('#ckSlider');
    slider.value = age.toFixed(2);
    slider.style.setProperty('--control-value', age.toFixed(2));

    // Render glowing milestone diamonds along the scrubber track
    const majorPins = allEvents.filter((e) => e.intensity === 'MAJOR' || e.category === 'PERSONAL');
    $('#ckEventPins').innerHTML = majorPins
      .map((e) => {
        const col = CAT_COLORS[e.category] || '#f97316';
        return `<span class="ck-pin" style="left:${clamp(e.age, 0.5, 99.5).toFixed(2)}%;background:${col}" title="${e.age.toFixed(1)}y: ${e.title}"></span>`;
      })
      .join('');

    const playBtn = $('#ckPlay');
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
    playBtn.setAttribute('aria-pressed', String(playing));
    $('#ckSpeed').value = String(playSpeedIdx);

    // Keep open glass drawer live-synced
    renderDrawerContent(appState, false);
  }

  // Unified Cockpit Event Wiring
  wrap.addEventListener('click', (e) => {
    const dr = e.target.closest('[data-ck-drawer]')?.dataset.ckDrawer;
    if (dr) { setDrawer(dr); return; }

    const pm = e.target.closest('[data-pm]')?.dataset.pm;
    if (pm) {
      periodMode = pm;
      wrap.querySelectorAll('[data-pm]').forEach((b) => b.classList.toggle('active', b.dataset.pm === pm));
      if (lastState) renderPeriodStrip(lastState);
      return;
    }

    const warp = e.target.closest('[data-warp]')?.dataset.warp;
    if (warp !== undefined) { actions.warpToAge(Number(warp)); return; }

    const step = e.target.closest('[data-ck-step]')?.dataset.ckStep;
    if (step !== undefined) { actions.stepAge(Number(step)); return; }

    const cam = e.target.closest('[data-cam]')?.dataset.cam;
    if (cam) {
      orrery.setPreset(cam);
      wrap.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === cam));
      return;
    }

    const zm = e.target.closest('[data-zoom]')?.dataset.zoom;
    if (zm !== undefined) { orrery.zoomBy(Number(zm)); return; }

    const lopt = e.target.closest('[data-lopt]')?.dataset.lopt;
    if (lopt) { actions.toggleWheelOpt(lopt); return; }

    const cm = e.target.closest('[data-ck-cm]')?.dataset.ckCm;
    if (cm) { actions.setChartMode(cm); return; }

    const gr = e.target.closest('[data-ck-graha], [data-kundali-graha]');
    if (gr) {
      const id = Number(gr.dataset.ckGraha ?? gr.dataset.kundaliGraha);
      if (Number.isFinite(id)) actions.setTracked(id);
    }
  });

  $('#ckBirthBtn').addEventListener('click', () => actions.openBirthModal());
  $('#ckHelpBtn').addEventListener('click', () => actions.openHelpModal());
  $('#ckThemeBtn').addEventListener('click', () => actions.toggleTheme());
  $('#ckReaderBtn').addEventListener('click', () => actions.setLayoutMode('reader'));
  $('#ckZenBtn').addEventListener('click', () => {
    zenMode = !zenMode;
    wrap.classList.toggle('zen', zenMode);
    $('#ckZenBtn').setAttribute('aria-pressed', String(zenMode));
    $('#ckZenBtn').textContent = zenMode ? '◫ Show HUD' : '◫ Zen';
  });
  $('#ckFocusCamBtn').addEventListener('click', () => orrery.setPreset('focus'));
  $('#ckDrawerClose').addEventListener('click', () => setDrawer('stage'));

  $('#ckPrevEv').addEventListener('click', () => {
    if (!lastState) return;
    const prev = [...lastState.allEvents].reverse().find((ev) => ev.age < lastState.age - 0.25);
    if (prev) actions.warpToAge(prev.age);
  });
  $('#ckNextEv').addEventListener('click', () => {
    if (!lastState) return;
    const next = lastState.allEvents.find((ev) => ev.age > lastState.age + 0.25);
    if (next) actions.warpToAge(next.age);
  });

  $('#ckSlider').addEventListener('input', (e) => {
    actions.setAgeDirect(Number(e.target.value));
  });
  $('#ckDateInput').addEventListener('change', (e) => {
    if (!e.target.value) return;
    const [y, m, d] = e.target.value.split('-').map(Number);
    actions.setDate(y, m, d);
  });
  $('#ckPlay').addEventListener('click', () => actions.togglePlay());
  $('#ckSpeed').addEventListener('change', (e) => actions.setPlaySpeed(Number(e.target.value)));
  $('#ckBirthJump').addEventListener('click', () => actions.warpToAge(0));
  $('#ckTodayJump').addEventListener('click', () => actions.jumpToday(true));

  return {
    el: wrap,
    update,
    setDrawer,
    getOpenDrawer: () => openDrawer,
    toggleZen() { $('#ckZenBtn').click(); },
    resetTrails: () => orrery.resetTrails(),
  };
}
