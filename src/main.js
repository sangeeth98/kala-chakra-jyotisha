// Kala-Chakra Jyotisha Observatory — Main Application Shell & Reactive State Controller
// Mobile, Tablet (iPad / Android Tab), and Desktop responsive web application ready for GitHub Pages.

import {
  buildNatalProfile,
  clamp,
  DEFAULT_SETTINGS,
  fromJulianDay,
  parseBirthToJD,
  PRESETS,
  RASHIS,
  SIDEREAL_YEAR,
  stateAtAge,
  toJulianDay,
} from './engine/ephemeris.js';
import {createBirthModal} from './ui/birth-modal.js';
import {createHelpModal} from './ui/help-modal.js';
import {renderCalendarView} from './ui/view-calendar.js';
import {renderDashasView} from './ui/view-dashas.js';
import {renderObservatoryView} from './ui/view-observatory.js';
import {renderSpouseView} from './ui/view-spouse.js';
import {renderTimelineView} from './ui/view-timeline.js';

const STORAGE_KEY = 'kalachakra_v2_state';

const PLAY_SPEEDS = [
  {rate: 7 / 365.256, label: '1 wk/s'},
  {rate: 1 / 12, label: '1 mo/s'},
  {rate: 0.25, label: '3 mo/s'},
  {rate: 1.0, label: '1 yr/s'},
  {rate: 2.5, label: '2.5 yr/s'},
];

const BRAND_WHEEL_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3L5.3 18.7"/></svg>`;

const ICONS = {
  observatory: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="2.2"/><path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2"/></svg>`,
  timeline: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 14.5l4-5 3.5 3 4.5-7 4 3.5"/><path d="M2 17h16"/></svg>`,
  calendar: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="4.2" width="14" height="13" rx="2"/><path d="M6.5 2.5v3M13.5 2.5v3M3 8.2h14"/></svg>`,
  dashas: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h10M5 17h10M6.5 3c0 4 3.5 5 3.5 7s-3.5 3-3.5 7M13.5 3c0 4-3.5 5-3.5 7s3.5 3 3.5 7"/></svg>`,
  spouse: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="7.4" cy="10.2" r="4.6"/><circle cx="12.6" cy="10.2" r="4.6"/></svg>`,
};

const NAV_TABS = [
  {id: 'observatory', icon: ICONS.observatory, label: 'Observatory'},
  {id: 'timeline', icon: ICONS.timeline, label: 'Timeline'},
  {id: 'calendar', icon: ICONS.calendar, label: 'Calendar'},
  {id: 'dashas', icon: ICONS.dashas, label: 'Dashas'},
  {id: 'spouse', icon: ICONS.spouse, label: 'Partner', secondary: true},
];

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveState(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

export function bootApp() {
  const saved = loadSaved();
  let birth = saved.birth || {...PRESETS[0]};
  let spouseBirth = saved.spouseBirth || null;
  let customEvents = Array.isArray(saved.customEvents) ? saved.customEvents : [];
  let settings = {
    ...DEFAULT_SETTINGS,
    ...(saved.settings || {}),
    weights: {...DEFAULT_SETTINGS.weights, ...(saved.settings?.weights || {})},
  };

  let profile = buildNatalProfile(birth, customEvents, settings);
  let spouseProfile = spouseBirth ? buildNatalProfile(spouseBirth, [], settings) : null;

  // Compute today's exact age on startup (clamped cleanly to 0..100)
  const today = new Date();
  const todayJD = toJulianDay(today.getFullYear(), today.getMonth() + 1, today.getDate(), 12 - (birth.tz || 5.5));
  let age = clamp((todayJD - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);

  let activeTab = saved.activeTab || 'observatory';
  let tracked = 4; // Guru
  let chartMode = 'north';
  let spouseChartMode = 'north';
  let timelineScale = 'life';
  let activeDims = {artha: true, dharma: true, kama: true, moksha: true, vitality: false};
  let evCategory = 'ALL';
  let evSearch = '';
  let selectedMahaIdx = null;
  let wheelOpts = {showNatal: true, showTransit: true, showDrishti: true, showBindus: true, showNakshatras: true, alignLagnaEast: true};

  let playing = false;
  let playSpeedIdx = 2; // 3 mo/s default
  let rafId = null;
  let lastTs = 0;

  const root = document.getElementById('app');
  root.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand">
            <span class="brand-mark" aria-hidden="true">${BRAND_WHEEL_SVG}</span>
            <div style="min-inline-size:0">
              <div class="brand-title">Kala-Chakra · Jyotisha Observatory</div>
              <div id="topProfileSub" class="brand-sub"></div>
            </div>
          </div>
          <div class="topbar-actions">
            <button type="button" id="btnBirthEdit" class="btn btn-primary btn-sm">✎ Birth Profile &amp; Map</button>
            <button type="button" id="btnHelpOpen" class="btn btn-sm" title="Vedic Astrology Guide &amp; Terms (Key ?)">? Guide &amp; Terms</button>
          </div>
        </div>
        <nav class="nav-tabs" role="tablist" aria-label="Observatory Views">
          ${NAV_TABS.map(
            (t) => `<button type="button" role="tab" class="nav-tab ${t.secondary ? 'secondary-tab' : ''}" data-nav="${t.id}" aria-selected="${t.id === activeTab}">
              <span aria-hidden="true">${t.icon}</span> ${t.label}${t.secondary ? ' / Spouse' : ''}
            </button>`,
          ).join('')}
        </nav>
      </header>

      <!-- GLOBAL FLUID FINE-GRAINED TIME RIBBON -->
      <section class="time-ribbon" aria-label="Global Time Navigation Ribbon">
        <div class="time-ribbon-inner">
          <div class="time-readout">
            <span id="trAge" class="time-age">36.5y</span>
            <input id="trDateInput" type="date" class="input" aria-label="Jump to exact date" style="width:auto;font-size:12.5px;padding:3px 7px"/>
            <span id="trDashaPill" class="time-dasha-pill">RA · SK · SA</span>
          </div>

          <div class="time-slider-wrap">
            <input id="trSlider" type="range" class="astro-range" min="0" max="100" step="0.02" value="36.5" aria-label="Scrub life age from 0 to 100 years"/>
          </div>

          <div class="time-controls">
            <button type="button" id="trPlay" class="btn btn-sm btn-primary" aria-pressed="false" title="Play / Pause Time Flow (Space)">▶ Play</button>
            <select id="trSpeed" class="input" aria-label="Playback flow speed" style="width:auto;font-size:11.5px;padding:3px 6px">
              ${PLAY_SPEEDS.map((s, idx) => `<option value="${idx}" ${idx === playSpeedIdx ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm" data-step="-1" title="Back 1 Year">−1Y</button>
            <button type="button" class="btn btn-sm" data-step="${-1 / 12}" title="Back 1 Month">−1M</button>
            <button type="button" class="btn btn-sm" data-step="${-1 / 365.256}" title="Back 1 Day">−1D</button>
            <button type="button" class="btn btn-sm" data-step="${1 / 365.256}" title="Forward 1 Day">+1D</button>
            <button type="button" class="btn btn-sm" data-step="${1 / 12}" title="Forward 1 Month">+1M</button>
            <button type="button" class="btn btn-sm" data-step="1" title="Forward 1 Year">+1Y</button>
            <button type="button" id="trNatal" class="btn btn-sm btn-subtle" title="Jump to Birth (Age 0)">Birth</button>
            <button type="button" id="trToday" class="btn btn-sm btn-subtle" title="Jump to Today">Today</button>
          </div>
        </div>
      </section>

      <main id="viewHost" class="main-content"></main>

      <!-- MOBILE BOTTOM NAVIGATION BAR -->
      <nav class="mobile-nav" role="tablist" aria-label="Mobile Navigation">
        ${NAV_TABS.map(
          (t) => `<button type="button" role="tab" data-nav="${t.id}" aria-selected="${t.id === activeTab}">
            <span class="m-ic" aria-hidden="true">${t.icon}</span>
            <span>${t.label}</span>
          </button>`,
        ).join('')}
      </nav>
    </div>
  `;

  const $ = (s) => root.querySelector(s);
  const viewHost = $('#viewHost');
  const trSlider = $('#trSlider');
  const trDateInput = $('#trDateInput');

  const persist = () => saveState({birth, spouseBirth, customEvents, settings, activeTab});

  const syncSliderVisual = () => {
    trSlider.style.setProperty('--attr-min', '0');
    trSlider.style.setProperty('--attr-max', '100');
    trSlider.style.setProperty('--control-value', age.toFixed(2));
  };

  const rebuildProfiles = () => {
    profile = buildNatalProfile(birth, customEvents, settings);
    spouseProfile = spouseBirth ? buildNatalProfile(spouseBirth, [], settings) : null;
  };

  const birthModal = createBirthModal({
    onSave: (role, data) => {
      if (role === 'spouse') {
        spouseBirth = data;
        spouseProfile = buildNatalProfile(spouseBirth, [], settings);
        activeTab = 'spouse';
      } else {
        birth = data;
        rebuildProfiles();
        const nowJd = toJulianDay(today.getFullYear(), today.getMonth() + 1, today.getDate(), 12 - birth.tz);
        age = clamp((nowJd - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);
        selectedMahaIdx = null;
      }
      persist();
      renderAll();
    },
  });

  const helpModal = createHelpModal();

  const stopPlayback = () => {
    playing = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  };

  const actions = {
    setAge(a) {
      age = clamp(a, 0, 100);
      renderAll();
    },
    setDate(year, month, day) {
      const jd = toJulianDay(year, month, day, 12 - profile.birth.tz);
      age = clamp((jd - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);
      renderAll();
    },
    selectGraha(idx) {
      tracked = clamp(idx, 0, 8);
      renderAll();
    },
    setChartMode(m) {
      chartMode = m;
      renderAll();
    },
    setSpouseChartMode(m) {
      spouseChartMode = m;
      renderAll();
    },
    toggleWheelOpt(key) {
      wheelOpts[key] = !wheelOpts[key];
      renderAll();
    },
    setTimelineScale(sc) {
      timelineScale = sc;
      renderAll();
    },
    toggleDim(k) {
      activeDims[k] = !activeDims[k];
      if (!Object.values(activeDims).some(Boolean)) activeDims[k] = true;
      renderAll();
    },
    setEvCategory(c) {
      evCategory = c;
      renderAll();
    },
    setEvSearchSilent(q) {
      evSearch = q;
    },
    setSelectedMaha(idx) {
      selectedMahaIdx = idx;
      renderCurrentTab();
    },
    updateSettings(patch) {
      settings = {...settings, ...patch, weights: {...settings.weights, ...(patch.weights || {})}};
      rebuildProfiles();
      persist();
      renderAll();
    },
    resetSettings() {
      settings = {...DEFAULT_SETTINGS, weights: {...DEFAULT_SETTINGS.weights}};
      rebuildProfiles();
      persist();
      renderAll();
    },
    addCustomEvent({title, dateStr, category, note}) {
      const evJd = parseBirthToJD(dateStr, '12:00', profile.birth.tz);
      const evAge = clamp((evJd - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);
      const snap = stateAtAge(profile, evAge);
      const mName = snap.activeDasha.maha.name;
      const aName = snap.activeDasha.antar.subName;
      customEvents.push({
        id: `ev-custom-${Date.now()}`,
        age: Number(evAge.toFixed(2)),
        startAge: Number(evAge.toFixed(2)),
        endAge: Number(evAge.toFixed(2)),
        dateStr,
        windowLabel: fromJulianDay(evJd, profile.birth.tz).displayDate,
        category,
        intensity: 'HIGH',
        polarity: 'MILESTONE',
        title,
        planet: snap.activeDasha.maha.lord,
        house: snap.natal.grahas[snap.activeDasha.maha.lord].house,
        score: snap.lifeScores.composite,
        formula: `Personal Milestone · ${mName}–${aName} Dasha`,
        triggerProof: [
          `Recorded Date: ${fromJulianDay(evJd, profile.birth.tz).displayDate} (Age ${evAge.toFixed(2)}y).`,
          `Active Vimshottari Clock: ${mName} Mahadasha · ${aName} Antardasha · ${snap.activeDasha.pratyantarName} Pratyantar.`,
          `Sky on That Day: Gochara Guru in H${snap.lifeScores.jupFromLagna} (${RASHIS[snap.lifeScores.jupRashi].sanskrit}) · Shani in H${snap.lifeScores.satFromLagna} (${RASHIS[snap.lifeScores.satRashi].sanskrit}).`,
        ],
        detailedNarrative: note || `Personal life milestone recorded during ${mName} Mahadasha and ${aName} Antardasha (Composite Life Flow ${snap.lifeScores.composite}/100).`,
        guidance: 'Compare how this real-world milestone aligns with your Mahadasha and Jupiter/Saturn transit houses to sharpen future timing readings.',
      });
      rebuildProfiles();
      age = evAge;
      persist();
      renderAll();
    },
    deleteCustomEvent(id) {
      customEvents = customEvents.filter((e) => e.id !== id);
      rebuildProfiles();
      persist();
      renderAll();
    },
    openSpouseModal() {
      birthModal.open('spouse', spouseBirth || {...PRESETS[1]});
    },
    loadSampleSpouse() {
      spouseBirth = {...PRESETS[1]};
      spouseProfile = buildNatalProfile(spouseBirth, [], settings);
      persist();
      renderAll();
    },
    clearSpouse() {
      spouseBirth = null;
      spouseProfile = null;
      persist();
      renderAll();
    },
  };

  const renderChrome = (astro) => {
    const lagnaR = RASHIS[profile.natal.lagna.rashi];
    const moonR = RASHIS[profile.natal.grahas[1].rashi];
    $('#topProfileSub').innerHTML = `
      <span><b>${profile.birth.name}</b></span>
      <span>· ${lagnaR.sanskrit} Lagna · ${moonR.sanskrit} Rashi</span>
      <span>· ${profile.birth.placeName}</span>
    `;

    $('#trAge').textContent = `${age.toFixed(1)}y`;
    if (document.activeElement !== trDateInput) trDateInput.value = astro.cal.dateStr;
    $('#trDashaPill').textContent = `${astro.activeDasha.maha.code} · ${astro.activeDasha.antar.subCode} · ${astro.activeDasha.pratyantarCode}`;
    if (document.activeElement !== trSlider) trSlider.value = age.toFixed(2);
    syncSliderVisual();

    const playBtn = $('#trPlay');
    playBtn.textContent = playing ? '❚❚ Pause' : '▶ Play';
    playBtn.setAttribute('aria-pressed', String(playing));

    root.querySelectorAll('[data-nav]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.nav === activeTab));
    });
  };

  const renderCurrentTab = () => {
    const astro = stateAtAge(profile, age);
    const appState = {
      profile, spouseProfile, astro, tracked, chartMode, spouseChartMode,
      timelineScale, activeDims, evCategory, evSearch, selectedMahaIdx, wheelOpts,
    };
    const host = document.createElement('div');
    viewHost.replaceChildren(host);
    if (activeTab === 'observatory') renderObservatoryView(host, appState, actions);
    else if (activeTab === 'timeline') renderTimelineView(host, appState, actions);
    else if (activeTab === 'calendar') renderCalendarView(host, appState, actions);
    else if (activeTab === 'dashas') renderDashasView(host, appState, actions);
    else if (activeTab === 'spouse') renderSpouseView(host, appState, actions);
  };

  const renderAll = () => {
    const astro = stateAtAge(profile, age);
    renderChrome(astro);
    renderCurrentTab();
  };

  // Playback animation loop
  const tick = (now) => {
    if (!playing) return;
    const dt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;
    age = (age + PLAY_SPEEDS[playSpeedIdx].rate * dt) % 100;
    renderAll();
    rafId = requestAnimationFrame(tick);
  };

  // Top & Mobile Nav switching
  root.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]')?.dataset.nav;
    if (nav && nav !== activeTab) {
      activeTab = nav;
      persist();
      renderAll();
      window.scrollTo({top: 0, behavior: 'instant'});
      return;
    }
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step !== undefined) {
      stopPlayback();
      actions.setAge(age + Number(step));
    }
  });

  $('#btnBirthEdit').addEventListener('click', () => {
    stopPlayback();
    birthModal.open('primary', birth);
  });
  $('#btnHelpOpen').addEventListener('click', () => helpModal.open());

  trSlider.addEventListener('input', () => {
    stopPlayback();
    age = clamp(Number(trSlider.value), 0, 100);
    renderAll();
  });

  trDateInput.addEventListener('change', () => {
    if (!trDateInput.value) return;
    stopPlayback();
    const [y, m, d] = trDateInput.value.split('-').map(Number);
    actions.setDate(y, m, d);
  });

  $('#trPlay').addEventListener('click', () => {
    playing = !playing;
    if (playing) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    } else {
      stopPlayback();
    }
    renderChrome(stateAtAge(profile, age));
  });
  $('#trSpeed').addEventListener('change', (e) => { playSpeedIdx = Number(e.target.value); });
  $('#trNatal').addEventListener('click', () => { stopPlayback(); actions.setAge(0); });
  $('#trToday').addEventListener('click', () => {
    stopPlayback();
    actions.setDate(today.getFullYear(), today.getMonth() + 1, today.getDate());
  });

  addEventListener('keydown', (e) => {
    if (birthModal.dialog.open || helpModal.dialog.open) return;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === '?' || (e.shiftKey && e.key === '/')) {
      helpModal.open();
      e.preventDefault();
    } else if (e.key === ' ') {
      $('#trPlay').click();
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      stopPlayback();
      actions.setAge(age - (e.shiftKey ? 1 : 1 / 12));
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      stopPlayback();
      actions.setAge(age + (e.shiftKey ? 1 : 1 / 12));
      e.preventDefault();
    }
  });

  renderAll();
  window.JYOTISH_APP = {
    actions,
    get state() { return {birth, spouseBirth, age, activeTab, profile, spouseProfile, settings}; },
  };
}

bootApp();
