// Large-Screen Gamified 3D Observatory Cockpit (Laptop & iPad >= 768px)
// Features: Full 360° 3D Kala-Chakra Orrery + Reset, tap-anywhere expandable HUD cards,
// Multi-Frequency Segmented Rectangle Seeker (100Y / Era / Year / Month), unified Dark/Light
// glass drawers, and 1-click Today's Pulse + AI Deep Dive.

import {BHAVA_DOMAINS, clamp, fromJulianDay, GRAHAS} from '../engine/ephemeris.js';
import {
  dignityName,
  dimName,
  formatDisplayDate,
  getLang,
  grahaAlt,
  grahaName,
  grahaShort,
  nakshatraName,
  pakshaName,
  rashiName,
  t,
  tarabalaBadge,
  tarabalaName,
  tithiName,
  varaName,
} from '../i18n/index.js';
import {createChronoOdometer} from './chrono-odometer.js';
import {computeDailyVerdict} from './daily-modal.js';
import {renderKundali} from './kundali.js';
import {createLanguagePicker} from './lang-picker.js';
import {runViewTransition} from './motion.js';
import {createOrrery3D} from './orrery-3d.js';
import {createProfileRoller} from './profile-roller.js';
import {getDimPalette, isDarkTheme, themeLabel} from './theme.js';
import {createTimelineSeeker} from './timeline-seeker.js';
import {renderCalendarView} from './view-calendar.js';
import {renderDashasView} from './view-dashas.js';
import {renderObservatoryView} from './view-observatory.js';
import {renderSpouseView} from './view-spouse.js';
import {renderTimelineView} from './view-timeline.js';

const COMPACT_CHART_TABS = [
  {id: 'north', key: 'chart.d1'},
  {id: 'south', key: 'chart.south'},
  {id: 'navamsha', key: 'chart.d9'},
  {id: 'dashamsha', key: 'chart.d10'},
  {id: 'transit', key: 'chart.now'},
];

const DIM_KEYS = ['artha', 'dharma', 'kama', 'moksha', 'vitality'];

const CAT_COLORS = {
  MAJOR: '#f59e0b',
  DASHA: '#a78bfa',
  CAREER: '#f59e0b',
  LOVE: '#fb7185',
  HOME: '#34d399',
  KARMIC: '#818cf8',
  AWAKENING: '#22d3ee',
  PERSONAL: '#f43f5e',
};

const DRAWER_META = {
  observatory: {title: 'Full Chart, Panchanga & Parashari Yogas', sub: '9-Navagraha table, Vargottama & Shadbala diagnostics'},
  timeline: {title: 'Life Horizon & Turning Point Dossiers', sub: 'Double-Transit triggers, Sade Sati phases, guidance & personal log'},
  calendar: {title: 'Monthly Vedic Almanac', sub: 'Daily Tithi, Tarabala, Chandrashtama & planetary ingresses'},
  dashas: {title: 'Vimshottari Dashas & Dimensions', sub: 'Ayanamsha, House System & composite weights'},
  spouse: {title: 'Partner & Joint Life Analysis', sub: '36-point Ashtakoota, Kuja balance, mutual synastry & shared curve'},
};

export function createCockpit({root, brandSvg, icons, playSpeeds, actions}) {
  const wrap = document.createElement('div');
  wrap.className = 'cockpit-shell';
  wrap.innerHTML = `
    <canvas id="ckCanvas" class="cockpit-canvas" aria-label="Interactive 360-degree 3D Kala-Chakra Celestial Orrery"></canvas>
    <div id="ck3dTip" class="ck-3d-tip" hidden role="tooltip"></div>

    <header class="ck-topbar">
      <div class="ck-top-left">
        <span class="brand-mark" aria-hidden="true">${brandSvg}</span>
        <div class="ck-id-block" id="ckIdBlock">
          <div class="ck-title-row">
            <span class="ck-title">Kala-Chakra</span>
            <span id="ckBirthLine" class="ck-sub-birth"></span>
          </div>
          <div id="ckSub" class="ck-sub"></div>
        </div>
        <div id="ckProfileHost" class="ck-profile-host"></div>
        <button type="button" id="ckDailyBtn" class="ck-pill ck-daily-pill" data-kbd="Y" data-kbd-pos="bottom" aria-keyshortcuts="y" title="Today's Tarabala, Chandrashtama &amp; Ask AI (Key Y)">Today</button>
      </div>

      <nav class="ck-nav" role="tablist" aria-label="Cockpit Views">
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="stage" data-kbd="1" data-kbd-pos="bottom" aria-keyshortcuts="1" aria-selected="true">${icons.observatory} <span>3D Stage</span></button>
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="timeline" data-kbd="2" data-kbd-pos="bottom" aria-keyshortcuts="2" aria-selected="false">${icons.timeline} <span>Timeline</span></button>
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="calendar" data-kbd="3" data-kbd-pos="bottom" aria-keyshortcuts="3" aria-selected="false">${icons.calendar} <span>Calendar</span></button>
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="dashas" data-kbd="4" data-kbd-pos="bottom" aria-keyshortcuts="4" aria-selected="false">${icons.dashas} <span>Dashas</span></button>
        <button type="button" role="tab" class="ck-tab ck-tab-spouse" data-ck-drawer="spouse" data-kbd="5" data-kbd-pos="bottom" aria-keyshortcuts="5" aria-selected="false">${icons.spouse} <span>Partner</span></button>
        <button type="button" role="tab" class="ck-tab" data-ck-drawer="combos" data-kbd="6" data-kbd-pos="bottom" aria-keyshortcuts="6" aria-selected="false">${icons.combos} <span>Combos</span></button>
      </nav>

      <div class="ck-top-right">
        <div id="ckLangHost"></div>
        <button type="button" id="ckThemeBtn" class="ck-pill" data-kbd="M" data-kbd-pos="bottom" aria-keyshortcuts="m" title="Switch Theme: Auto / Dark / Light (Key M)">Auto</button>
        <button type="button" id="ckZenBtn" class="ck-pill" data-kbd="H" data-kbd-pos="bottom" aria-keyshortcuts="h" aria-pressed="false" title="Hide side panels (Key H)">Zen</button>
        <button type="button" id="ckReaderBtn" class="ck-pill" title="Switch to scrollable page layout">Reader</button>
        <button type="button" id="ckHelpBtn" class="ck-pill" data-kbd="?" data-kbd-pos="bottom" aria-keyshortcuts="?" title="Glossary &amp; Keyboard Shortcuts (Key ?)">? Guide</button>
      </div>
    </header>

    <aside id="ckWingLeft" class="ck-wing ck-wing-left" aria-label="Life-Force Telemetry">
      <section class="ck-hud-card ck-card-expandable" data-card-expand="timeline" tabindex="0" aria-label="Life-Force Telemetry — tap to expand Timeline">
        <div class="ck-hud-head">
          <div>
            <div class="ck-hud-title">LIFE-FORCE TELEMETRY</div>
            <div id="ckTaraSub" class="ck-hud-sub"></div>
          </div>
          <div class="row" style="gap:5px;flex-wrap:nowrap;flex-shrink:0">
            <span id="ckCompScore" class="ck-score-pill">80</span>
            <span class="ck-expand-cue" aria-hidden="true">⤢</span>
          </div>
        </div>
        <div id="ckGauges" class="ck-gauges"></div>
        <div id="ckAlerts" class="ck-alerts"></div>
      </section>

      <section class="ck-hud-card ck-card-expandable" data-card-expand="dashas" tabindex="0" aria-label="Active Chapter &amp; Turning Point — tap to expand Dashas">
        <div class="ck-hud-head">
          <div>
            <div class="ck-hud-title">ACTIVE CHAPTER &amp; TURNING POINT</div>
            <div id="ckDashaLine" class="ck-hud-sub"></div>
          </div>
          <span class="ck-expand-cue" aria-hidden="true">⤢</span>
        </div>
        <div class="ck-prog-track"><div id="ckMahaProg" class="ck-prog-fill"></div></div>
        <div class="ck-quest-actions">
          <button type="button" id="ckPrevEv" class="ck-pill ck-pill-xs">◀ Prev</button>
          <button type="button" id="ckNextEv" class="ck-pill ck-pill-xs">Next ▶</button>
          <button type="button" class="ck-pill ck-pill-xs" data-ck-drawer="timeline">Dossiers</button>
        </div>
        <div id="ckActiveEvent" class="ck-quest-box"></div>
      </section>
    </aside>

    <aside id="ckWingRight" class="ck-wing ck-wing-right" aria-label="Kundali and Planet Telemetry">
      <section class="ck-hud-card ck-card-expandable" data-card-expand="observatory" tabindex="0" aria-label="Kundali Matrix — tap to expand Full Chart">
        <div class="ck-hud-head">
          <div class="ck-hud-title" data-kbd="K" title="Press K to cycle Kundali Matrix">KUNDALI MATRIX</div>
          <span class="ck-expand-cue" aria-hidden="true">⤢</span>
        </div>
        <div id="ckChartTabs" class="ck-mini-tabs"></div>
        <div class="ck-kundali-box">
          <svg id="ckKundaliSvg" viewBox="0 0 360 250" role="img" aria-label="Interactive Kundali Matrix" style="width:100%;height:auto;display:block"></svg>
        </div>
      </section>

      <section class="ck-hud-card ck-card-expandable" data-card-expand="observatory" tabindex="0" aria-label="Selected Graha Inspector — tap to expand Full Table">
        <div class="ck-hud-head">
          <div class="ck-hud-title" data-kbd="[ / ]" title="Press [ or ] (or G) to cycle Grahas">SELECTED GRAHA</div>
          <div class="row" style="gap:4px;flex-wrap:nowrap">
            <button type="button" id="ckFocusCamBtn" class="ck-pill ck-pill-xs" data-kbd="F" aria-keyshortcuts="f" title="Focus 3D camera on planet (Key F)">Focus 3D</button>
            <span class="ck-expand-cue" aria-hidden="true">⤢</span>
          </div>
        </div>
        <div id="ckGrahaPills" class="ck-graha-dock"></div>
        <div id="ckGrahaReadout" class="ck-graha-readout"></div>
      </section>
    </aside>

    <div id="ckStageTools" class="ck-stage-tools" aria-label="3D Stage Camera and Layer Controls">
      <div class="ck-tool-group">
        <button type="button" class="ck-pill ck-pill-xs active" data-cam="orrery" data-kbd="V" aria-keyshortcuts="v" title="3D Orrery view · Key V cycles camera">3D</button>
        <button type="button" class="ck-pill ck-pill-xs" data-cam="top" data-kbd="V" title="Top-down view · Key V cycles camera">Top</button>
        <button type="button" class="ck-pill ck-pill-xs" data-cam="horizon" data-kbd="V" title="Horizon edge view · Key V cycles camera">Edge</button>
        <button type="button" id="ckResetCam" class="ck-pill ck-pill-xs" data-kbd="R" aria-keyshortcuts="r" title="Reset 360° camera orientation &amp; zoom (Key R)">↺ Reset</button>
        <button type="button" class="ck-pill ck-pill-xs" data-zoom="-110" data-kbd="+" aria-keyshortcuts="+" aria-label="Zoom in (Key +)">＋</button>
        <button type="button" class="ck-pill ck-pill-xs" data-zoom="110" data-kbd="-" aria-keyshortcuts="-" aria-label="Zoom out (Key -)">－</button>
      </div>
      <div class="ck-tool-group">
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showNatal" data-kbd="N" aria-keyshortcuts="n" aria-pressed="true" title="Toggle Natal anchors (Key N)">Natal</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showDrishti" data-kbd="D" aria-keyshortcuts="d" aria-pressed="true" title="Toggle Drishti aspect arcs (Key D)">Drishti</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showBindus" data-kbd="B" aria-keyshortcuts="b" aria-pressed="true" title="Toggle Bindu towers (Key B)">Bindus</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="showTrails" data-kbd="T" aria-keyshortcuts="t" aria-pressed="true" title="Toggle planetary trails (Key T)">Trails</button>
        <button type="button" class="ck-pill ck-pill-xs" data-lopt="alignLagnaEast" data-kbd="L" aria-keyshortcuts="l" aria-pressed="true" title="Toggle Lagna East / Aries Top (Key L)">Lagna East</button>
      </div>
    </div>

    <section id="ckDrawer" class="ck-drawer" hidden aria-label="Detailed Analysis Overlay">
      <div class="ck-drawer-head">
        <div>
          <h2 id="ckDrawerTitle" class="ck-drawer-title" tabindex="-1"></h2>
          <div id="ckDrawerSub" class="ck-drawer-sub"></div>
        </div>
        <div class="row" style="gap:6px;align-items:center;flex-shrink:0">
          <button type="button" id="ckDrawerProfBtn" class="ck-pill" title="Switch or manage birth profiles (Key P)"></button>
          <button type="button" id="ckDrawerClose" class="ck-pill ck-pill-accent" data-kbd="Esc" data-kbd-pos="bottom" aria-keyshortcuts="Escape">Back to 3D Stage</button>
        </div>
      </div>
      <div id="ckDrawerBody" class="ck-drawer-body"></div>
    </section>

    <footer class="ck-deck" aria-label="Chronometer Odometer and Segmented Timeline Deck">
      <!-- Row 1: Segmented Multi-Frequency Horizon Ribbon (hover-scroll or slide) -->
      <div id="ckSeekerHost" class="ck-seeker-host"></div>

      <!-- Row 2: Mechanical Bike-Odometer Chronometer (DD | MM | YYYY | ERA | BHUKTI) + Transport -->
      <div class="ck-transport-row">
        <div class="ck-tr-readout">
          <span id="ckAge" class="ck-age" data-kbd="← / →" title="Hover &amp; scroll to nudge age · Keys ← / → step ±1 month">36.6y</span>
          <div id="ckOdoHost" class="ck-odo-host"></div>
        </div>

        <div class="ck-tr-controls">
          <button type="button" id="ckPlay" class="ck-pill ck-pill-accent" data-kbd="Space" aria-keyshortcuts="Space" title="Play / Pause Time Flow (Space)">▶ Play</button>
          <button type="button" id="ckSpeedBtn" class="ck-pill ck-speed-pill" data-kbd="S" aria-keyshortcuts="s" title="Click, scroll, or press S to change playback speed">3 mo/s</button>
          <button type="button" id="ckBirthJump" class="ck-pill ck-pill-xs" data-kbd="O" aria-keyshortcuts="o" title="Jump to Birth Origin (Key O)">Birth</button>
          <button type="button" id="ckTodayJump" class="ck-pill ck-pill-xs" data-kbd="J" aria-keyshortcuts="j" title="Jump to Today (Key J)">Today</button>
        </div>
      </div>
    </footer>
  `;

  root.appendChild(wrap);
  const $ = (s) => wrap.querySelector(s);

  let openDrawer = null;
  let zenMode = false;
  let lastState = null;
  let lastDrawerRenderKey = '';

  const tipEl = $('#ck3dTip');
  let lastTipKey = '';

  function updateHoverTip(info) {
    if (!info || openDrawer) {
      if (!tipEl.hidden) {
        tipEl.hidden = true;
        lastTipKey = '';
      }
      return;
    }
    const key = `${info.code}|${info.title}|${info.rows.map((r) => r[1]).join('|')}`;
    if (key !== lastTipKey) {
      lastTipKey = key;
      tipEl.style.setProperty('--tip-accent', info.color || 'var(--accent)');
      tipEl.innerHTML = `
        <div class="ck-3d-tip-head">
          <span class="ck-3d-tip-code"><span class="p-dot" style="background:${info.color}"></span>${info.code}</span>
          <span class="ck-3d-tip-tag">${info.tag}</span>
        </div>
        <div class="ck-3d-tip-title">${info.title}</div>
        <div class="ck-3d-tip-rows">
          ${info.rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}
        </div>
        ${info.hint ? `<div class="ck-3d-tip-hint">${info.hint}</div>` : ''}
      `;
    }
    tipEl.hidden = false;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = tipEl.getBoundingClientRect();
    const tw = rect.width || 276;
    const th = rect.height || 160;
    const rightGuard = !zenMode && vw >= 1180 ? 306 : 14;
    const leftGuard = !zenMode && vw >= 1180 ? 306 : 12;
    let x = info.clientX + 18;
    let y = info.clientY + 16;
    if (x + tw > vw - rightGuard) x = info.clientX - tw - 18;
    if (y + th > vh - 134) y = info.clientY - th - 16;
    x = clamp(x, Math.min(leftGuard, Math.max(12, vw - tw - 12)), Math.max(12, vw - tw - 12));
    y = clamp(y, 68, Math.max(68, vh - th - 12));
    tipEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  const orrery = createOrrery3D($('#ckCanvas'), {
    onSelectGraha: (gid) => actions.setTracked(gid),
    onHoverInfo: updateHoverTip,
  });

  const seeker = createTimelineSeeker($('#ckSeekerHost'), {
    onSeek: (targetAge, isDrag) => {
      if (isDrag) actions.setAgeDirect(targetAge);
      else actions.warpToAge(targetAge);
    },
    onFreqChange: (f) => actions.setSeekerFreq(f),
  });

  const odometer = createChronoOdometer($('#ckOdoHost'), {
    onJumpAge: (a) => actions.setAgeDirect(a),
    onJumpDate: (y, m, d) => actions.setDateDirect(y, m, d),
  });

  const profileRoller = createProfileRoller($('#ckProfileHost'), {
    onSwitchProfile: (id) => actions.switchProfile(id),
    onOpenManager: (startNew) => actions.openBirthModal(Boolean(startNew)),
  });

  const langPicker = createLanguagePicker($('#ckLangHost'), {
    buttonClass: 'ck-pill',
    showKbd: true,
  });

  function syncStaticChromeLabels() {
    langPicker.update();
    wrap.querySelector('.ck-title').textContent = t('app.title');
    const navMap = {
      stage: 'nav.stage',
      timeline: 'nav.timeline',
      calendar: 'nav.calendar',
      dashas: 'nav.dashas',
      spouse: 'nav.partner',
      combos: 'nav.combos',
    };
    wrap.querySelectorAll('.ck-tab').forEach((tab) => {
      const sp = tab.querySelector('span');
      const k = navMap[tab.dataset.ckDrawer];
      if (sp && k) sp.textContent = t(k);
    });
    $('#ckReaderBtn').textContent = t('btn.reader');
    $('#ckHelpBtn').textContent = t('btn.guide');
    $('#ckDrawerClose').textContent = t('btn.backToStage');
    const leftTitles = wrap.querySelectorAll('#ckWingLeft .ck-hud-title');
    if (leftTitles[0]) leftTitles[0].textContent = t('hud.lifeForce').toUpperCase();
    if (leftTitles[1]) leftTitles[1].textContent = t('hud.activeChapter').toUpperCase();
    const rightTitles = wrap.querySelectorAll('#ckWingRight .ck-hud-title');
    if (rightTitles[0]) rightTitles[0].textContent = t('hud.kundaliMatrix').toUpperCase();
    if (rightTitles[1]) rightTitles[1].textContent = t('hud.selectedGraha').toUpperCase();
    $('#ckPrevEv').textContent = `◀ ${t('btn.prev')}`;
    $('#ckNextEv').textContent = `${t('btn.next')} ▶`;
    const dosBtn = wrap.querySelector('#ckWingLeft [data-ck-drawer="timeline"]');
    if (dosBtn) dosBtn.textContent = t('btn.dossiers');
    $('#ckFocusCamBtn').textContent = t('btn.focus3d');
    const camLbls = {orrery: 'hud.cam3d', top: 'hud.camTop', horizon: 'hud.camEdge'};
    wrap.querySelectorAll('[data-cam]').forEach((b) => {
      const k = camLbls[b.dataset.cam];
      if (k) b.textContent = t(k);
    });
    $('#ckResetCam').textContent = `↺ ${t('btn.reset')}`;
    const loptLbls = {
      showNatal: 'term.natal',
      showDrishti: 'term.drishti',
      showBindus: 'term.bindus',
      showTrails: 'term.trails',
      alignLagnaEast: 'term.lagnaEast',
    };
    wrap.querySelectorAll('[data-lopt]').forEach((b) => {
      const k = loptLbls[b.dataset.lopt];
      if (k) b.textContent = t(k);
    });
    $('#ckBirthJump').textContent = t('btn.birth');
    $('#ckTodayJump').textContent = t('btn.today');
  }

  function findClosestEventIdx(events, age) {
    let best = 0;
    let bestD = Infinity;
    events.forEach((ev, i) => {
      const d = Math.abs(ev.age - age);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  function renderDrawerContent(appState, force = false) {
    const drawer = $('#ckDrawer');
    if (!openDrawer) {
      drawer.hidden = true;
      return;
    }
    drawer.hidden = false;
    $('#ckDrawerTitle').textContent = t(`drawer.${openDrawer}.title`);
    $('#ckDrawerSub').textContent = t(`drawer.${openDrawer}.sub`);
    const drProf = $('#ckDrawerProfBtn');
    if (drProf) {
      const cnt = appState.profiles?.length || 1;
      drProf.innerHTML = `<span class="p-dot" style="background:var(--accent)"></span> ${appState.profile.birth.name}${cnt > 1 ? ` (${cnt})` : ''} ▾`;
    }

    const darkKey = isDarkTheme() ? 'dark' : 'light';
    const langKey = getLang();
    const renderKey = `${openDrawer}|${darkKey}|${langKey}|${appState.profile.birth.jd}|${appState.age.toFixed(3)}|${appState.tracked}|${appState.chartMode}|${appState.spouseChartMode}|${appState.spouseTab}|${appState.timelineScale}|${appState.evCategory}|${appState.selectedMahaIdx}|${appState.spouseProfile?.birth.jd || ''}|${appState.spouseProfile?.birth.name || ''}|${JSON.stringify(appState.activeDims)}|${JSON.stringify(appState.profile.settings)}|${appState.customEvents.length}`;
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

  const DRAWER_ORDER = ['stage', 'observatory', 'timeline', 'calendar', 'dashas', 'spouse'];

  function setDrawer(name) {
    if (name === 'combos') {
      actions.openCombosFullscreen();
      return;
    }
    const nextDrawer = name === 'stage' || !name ? null : name;
    if (nextDrawer === openDrawer) return;
    const prevIdx = DRAWER_ORDER.indexOf(openDrawer || 'stage');
    const nextIdx = DRAWER_ORDER.indexOf(nextDrawer || 'stage');
    const dir = nextDrawer && !openDrawer ? 'zoom' : !nextDrawer ? 'back' : nextIdx > prevIdx ? 'forward' : 'back';

    const apply = () => {
      openDrawer = nextDrawer;
      profileRoller.close();
      odometer.close();
      if (openDrawer) {
        tipEl.hidden = true;
        lastTipKey = '';
      }
      wrap.querySelectorAll('[data-ck-drawer]').forEach((b) => {
        if (b.getAttribute('role') === 'tab') {
          const target = b.dataset.ckDrawer;
          b.setAttribute('aria-selected', String((openDrawer || 'stage') === target));
        }
      });
      if (lastState) renderDrawerContent(lastState, true);
    };

    const wasOpen = Boolean(openDrawer);
    runViewTransition(apply, {
      dir,
      animateEl: () => (openDrawer ? (wasOpen ? $('#ckDrawerBody') : $('#ckDrawer')) : null),
      focusTarget: () => (openDrawer ? $('#ckDrawerTitle') : null),
    });
  }

  function update(appState, {playing, playSpeedIdx, wheelOpts, todayAstro, seekerFreq}) {
    lastState = appState;
    const dark = isDarkTheme();
    const dimCols = getDimPalette(dark);
    const {profile, profiles, activeProfileId, astro, age, tracked, chartMode, allEvents} = appState;
    const {natal, transit, activeDasha, lifeScores, tarabala, chandrashtama} = astro;

    profileRoller.update(profiles, activeProfileId);
    syncStaticChromeLabels();

    wrap.classList.toggle('zen', zenMode);
    $('#ckThemeBtn').textContent = themeLabel();
    $('#ckZenBtn').setAttribute('aria-pressed', String(zenMode));
    $('#ckZenBtn').textContent = zenMode ? t('btn.showHud') : t('btn.zen');

    // Update Today's Daily Pulse status button
    const verdict = computeDailyVerdict(todayAstro);
    const dailyBtn = $('#ckDailyBtn');
    dailyBtn.textContent = verdict.shortBadge;
    dailyBtn.dataset.tone = verdict.tone;

    // Update 3D Orrery with consistent Dark/Light flag
    orrery.setState(astro, tracked, wheelOpts, dark);

    // Rich 2-line Top-Left Profile Identity: Name · DOB · Time · Place + Lagna · Rashi · Janma Nakshatra · UTC
    const moonN = natal.grahas[1];
    const b = profile.birth;
    const tzStr = `UTC${b.tz >= 0 ? '+' : ''}${b.tz}`;
    const shortPlace = (b.placeName || '').split(',').slice(0, 2).join(',').trim();
    const dobCal = fromJulianDay(b.jd, b.tz);
    const dobPretty = formatDisplayDate(dobCal.year, dobCal.month, dobCal.day);
    const lagNm = rashiName(natal.lagna.rashi);
    const moonRashiNm = rashiName(moonN.rashi);
    const moonNakNm = nakshatraName(moonN.nakshatra);
    $('#ckBirthLine').textContent = `· ${b.name} · ${dobPretty} ${b.time} · ${shortPlace}`;
    $('#ckSub').textContent = `${lagNm} ${t('term.lagna')} · ${moonRashiNm} ${t('term.rashi')} · ${moonNakNm} P${moonN.pada} · ${tzStr}`;
    $('#ckIdBlock').title = `${b.name} — ${t('term.born')} ${dobPretty} ${b.time} (${tzStr}) · ${b.placeName}\n${lagNm} ${t('term.lagna')} · ${moonRashiNm} ${t('term.rashi')} · ${moonNakNm} ${t('term.pada')} ${moonN.pada}\n${t('term.tithi')}: ${pakshaName(natal.panchanga.paksha)} ${tithiName(natal.panchanga.tithiNum)} · ${varaName(natal.panchanga.varaIdx)}`;

    // Left HUD Card 1: Life-Force Gauges (using high-contrast theme-aligned palette!)
    $('#ckCompScore').textContent = `${lifeScores.composite}`;
    $('#ckTaraSub').textContent = `${t('term.tarabala')}: ${tarabalaName(tarabala.num)} (${tarabalaBadge(tarabala.num)}) · ${formatDisplayDate(astro.cal.year, astro.cal.month, astro.cal.day)}`;
    $('#ckGauges').innerHTML = DIM_KEYS.map((key) => {
      const val = lifeScores[key];
      const col = dimCols[key];
      return `<div class="ck-gauge-row">
        <div class="ck-gauge-lbl"><span>${dimName(key)}</span><b>${val}</b></div>
        <div class="ck-gauge-bar"><div class="ck-gauge-fill" style="width:${val}%;background:${col}"></div></div>
      </div>`;
    }).join('');

    const starLord = grahaName(moonN.nakshatraLord);
    const alerts = [
      `<span class="badge badge-gold" title="${t('term.janmaNakshatra')} · ${starLord}">★ ${moonNakNm} P${moonN.pada}</span>`,
    ];
    if (lifeScores.sadeSati) {
      alerts.push(`<span class="badge badge-violet">${t('term.sadeSati')} · ${lifeScores.sadePhase || ''}</span>`);
    } else {
      alerts.push(`<span class="badge badge-good">${t('term.sadeSatiClear')}</span>`);
    }
    if (chandrashtama) alerts.push(`<span class="badge badge-accent">${t('term.chandrashtama')}</span>`);
    alerts.push(`<span class="badge badge-blue">${grahaName(4)} H${transit.grahas[4].house} (${natal.bindusByRashi[transit.grahas[4].rashi]}b)</span>`);
    $('#ckAlerts').innerHTML = alerts.join('');

    // Left HUD Card 2: Active Chapter & Nearest Turning Point
    const maha = activeDasha.maha;
    const mahaPct = clamp(((age - maha.startAge) / Math.max(0.1, maha.endAge - maha.startAge)) * 100, 2, 100);
    $('#ckDashaLine').textContent = `${grahaName(maha.lord)} → ${grahaName(activeDasha.antar.subLord)} → ${grahaName(activeDasha.pratyantarLord)} (${maha.startDate.slice(0, 4)}–${maha.endDate.slice(0, 4)})`;
    $('#ckMahaProg').style.width = `${mahaPct.toFixed(1)}%`;

    const cIdx = findClosestEventIdx(allEvents, age);
    const ev = allEvents[cIdx];
    if (ev) {
      const col = CAT_COLORS[ev.category] || '#f59e0b';
      const blurb = ev.summary || ev.formula || ev.detailedNarrative || '';
      $('#ckActiveEvent').innerHTML = `
        <div class="row" style="justify-content:space-between;gap:6px;margin-bottom:3px">
          <span class="ck-quest-tag" style="color:${col}">${ev.category} · ${t('term.age')} ${ev.age.toFixed(1)}y</span>
          <span class="ck-hud-sub">${ev.windowLabel || ev.dateStr}</span>
        </div>
        <div class="ck-quest-title">${ev.title}</div>
        <div class="ck-quest-desc">${blurb}</div>
      `;
    }

    // Right HUD Card 3: Crisp Single-Row Mini Kundali & Selected Graha Inspector
    $('#ckChartTabs').innerHTML = COMPACT_CHART_TABS.map(
      (ct) => `<button type="button" class="ck-mini-tab ${chartMode === ct.id ? 'active' : ''}" data-ck-cm="${ct.id}" data-kbd="K" title="${t(ct.key)} · Key K">${t(ct.key)}</button>`,
    ).join('');
    renderKundali($('#ckKundaliSvg'), natal, transit, chartMode, tracked, 360, 250);

    $('#ckGrahaPills').innerHTML = GRAHAS.map(
      (g) => `<button type="button" class="ck-g-btn ${g.i === tracked ? 'active' : ''}" data-ck-graha="${g.i}" title="${grahaName(g.i)} (${grahaAlt(g.i)}) · [ / ]">
        <span class="p-dot" style="background:${g.color}"></span>${grahaShort(g.i)}
      </button>`,
    ).join('');

    const tG = transit.grahas[tracked];
    const nG = natal.grahas[tracked];
    $('#ckGrahaReadout').innerHTML = `
      <div class="row" style="justify-content:space-between;gap:6px;margin-bottom:5px">
        <b style="font-size:13px">${tG.glyph} ${grahaName(tracked)} <span style="opacity:.7">(${grahaAlt(tracked)})</span></b>
        <span class="badge ${tG.retro ? 'badge-accent' : 'badge-good'}">${tG.retro ? t('term.retrograde') : t('term.direct')} · ${nG.shadbalaRupas}R</span>
      </div>
      <div class="ck-g-meta">
        <div><span>${t('term.transit').toUpperCase()}</span><b>${rashiName(tG.rashi)} ${tG.degFormatted} (H${tG.house})</b></div>
        <div><span>${t('hud.transitStar').toUpperCase()}</span><b>${nakshatraName(tG.nakshatra)} P${tG.pada}</b></div>
        <div><span>${t('term.natal').toUpperCase()}</span><b>${rashiName(nG.rashi)} (H${nG.house}) · ${dignityName(nG.dignity)}</b></div>
        <div><span>${t('hud.natalStar').toUpperCase()}</span><b>${nakshatraName(nG.nakshatra)} P${nG.pada}</b></div>
        <div><span>${t('hud.role').toUpperCase()}</span><b>${nG.functional.role}</b></div>
        <div><span>${t('hud.drishti').toUpperCase()}</span><b>H${tG.aspectedHouses.join(', H')}</b></div>
      </div>
    `;

    wrap.querySelectorAll('[data-lopt]').forEach((b) => {
      b.setAttribute('aria-pressed', String(Boolean(wheelOpts[b.dataset.lopt])));
    });

    // Update Segmented Rectangle Seeker & Mechanical Odometer
    seeker.update(appState, seekerFreq);
    odometer.update(appState);

    $('#ckAge').textContent = `${age.toFixed(1)}y`;

    const playBtn = $('#ckPlay');
    playBtn.textContent = playing ? `⏸ ${t('btn.pause')}` : `▶ ${t('btn.play')}`;
    $('#ckSpeedBtn').textContent = playSpeeds[playSpeedIdx]?.label || '3 mo/s';

    renderDrawerContent(appState, false);
  }

  wrap.addEventListener('click', (e) => {
    // 1. Explicit buttons / tabs / planet picks always take priority
    const dr = e.target.closest('[data-ck-drawer]')?.dataset.ckDrawer;
    if (dr) { setDrawer(dr); return; }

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
      return;
    }

    // 2. Tap anywhere on an expandable HUD card (outside inner buttons/inputs/links) opens its expanded view!
    if (e.target.closest('button, input, select, a, [data-kundali-graha]')) return;
    const expandCard = e.target.closest('[data-card-expand]');
    if (expandCard) {
      setDrawer(expandCard.dataset.cardExpand);
    }
  });

  wrap.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-card-expand]')) {
      e.preventDefault();
      setDrawer(e.target.dataset.cardExpand);
    }
  });

  $('#ckDailyBtn').addEventListener('click', () => actions.openDailyModal());
  $('#ckHelpBtn').addEventListener('click', () => actions.openHelpModal());
  $('#ckThemeBtn').addEventListener('click', () => actions.cycleTheme());
  $('#ckReaderBtn').addEventListener('click', () => actions.setLayoutMode('reader'));
  $('#ckZenBtn').addEventListener('click', () => {
    zenMode = !zenMode;
    wrap.classList.toggle('zen', zenMode);
    $('#ckZenBtn').setAttribute('aria-pressed', String(zenMode));
    $('#ckZenBtn').textContent = zenMode ? 'Show HUD' : 'Zen';
  });
  $('#ckFocusCamBtn').addEventListener('click', () => orrery.setPreset('focus'));
  $('#ckResetCam').addEventListener('click', () => {
    orrery.resetCamera();
    wrap.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === 'orrery'));
  });
  $('#ckDrawerClose').addEventListener('click', () => setDrawer('stage'));
  $('#ckDrawerProfBtn').addEventListener('click', () => profileRoller.toggle());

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

  // Hover-wheel nudge on Age badge
  $('#ckAge').addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      actions.stepAge(e.deltaY > 0 ? 0.5 : -0.5);
    },
    {passive: false},
  );
  $('#ckPlay').addEventListener('click', () => actions.togglePlay());
  $('#ckSpeedBtn').addEventListener('click', () => actions.cyclePlaySpeed(1));
  $('#ckSpeedBtn').addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      actions.cyclePlaySpeed(e.deltaY > 0 ? 1 : -1);
    },
    {passive: false},
  );
  $('#ckBirthJump').addEventListener('click', () => actions.warpToAge(0));
  $('#ckTodayJump').addEventListener('click', () => actions.jumpToday(true));

  const CAM_CYCLE = ['orrery', 'top', 'horizon'];
  let camIdx = 0;

  return {
    el: wrap,
    langPicker,
    profileRoller,
    update,
    setDrawer,
    getOpenDrawer: () => openDrawer,
    toggleZen() { $('#ckZenBtn').click(); },
    cycleCamera() {
      camIdx = (camIdx + 1) % CAM_CYCLE.length;
      const cam = CAM_CYCLE[camIdx];
      orrery.setPreset(cam);
      wrap.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === cam));
    },
    focusTracked() { orrery.setPreset('focus'); },
    resetCamera() {
      camIdx = 0;
      orrery.resetCamera();
      wrap.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === 'orrery'));
    },
    zoomBy: (d) => orrery.zoomBy(d),
    resetTrails: () => orrery.resetTrails(),
    orrery,
  };
}
