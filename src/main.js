// Kala-Chakra Jyotisha Observatory — Responsive Dual-Mode Application Controller
// - Browser-cached birth profile, milestones, settings & daily pulse dismissal (localStorage)
// - Device-default Light/Dark theme synced across every surface, drawer, modal & SVG chart
// - Laptop & iPad (>= 768px): Gamified 3D Observatory Cockpit with 360° Orrery & Segmented Seeker
// - Mobile phones (< 768px): Streamlined touch-first layout with Segmented Seeker & bottom tabs

import {
  buildNatalProfile,
  clamp,
  DEFAULT_SETTINGS,
  parseBirthToJD,
  PRESETS,
  SIDEREAL_YEAR,
  stateAtAge,
  toJulianDay,
} from './engine/ephemeris.js';
import {createBirthModal} from './ui/birth-modal.js';
import {createCockpit} from './ui/cockpit.js';
import {computeDailyVerdict, createDailyModal} from './ui/daily-modal.js';
import {createHelpModal} from './ui/help-modal.js';
import {applyThemePreference, cycleThemePreference, getThemePreference, onThemeChange, themeLabel} from './ui/theme.js';
import {createTimelineSeeker} from './ui/timeline-seeker.js';
import {renderCalendarView} from './ui/view-calendar.js';
import {renderDashasView} from './ui/view-dashas.js';
import {renderObservatoryView} from './ui/view-observatory.js';
import {renderSpouseView} from './ui/view-spouse.js';
import {renderTimelineView} from './ui/view-timeline.js';

const STORAGE_KEY = 'kalachakra_v2_state';
const DAILY_SEEN_KEY = 'kalachakra_daily_seen_date';

const PLAY_SPEEDS = [
  {rate: 7 / 365.256, label: '1 wk/s'},
  {rate: 1 / 12, label: '1 mo/s'},
  {rate: 0.25, label: '3 mo/s'},
  {rate: 1.0, label: '1 yr/s'},
  {rate: 3.0, label: '3 yr/s'},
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

function saveState(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private browsing quota errors
  }
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function bootApp() {
  // Respect Device/System theme by default (or stored user override)
  applyThemePreference(getThemePreference());

  const saved = loadSaved();
  let birth = saved.birth || {...PRESETS[0]};
  let isCustomProfile = Boolean(saved.isCustomProfile || saved.birth);
  let spouseBirth = saved.spouseBirth || null;
  let settings = {
    ...DEFAULT_SETTINGS,
    ...(saved.settings || {}),
    weights: {...DEFAULT_SETTINGS.weights, ...(saved.settings?.weights || {})},
  };
  let customEvents = Array.isArray(saved.customEvents) ? saved.customEvents : [];

  function rebuildProfile() {
    const base = buildNatalProfile(birth, [], settings);
    const mappedCustom = customEvents.map((ce) => {
      const dateStr = ce.date || ce.dateStr || '2024-01-01';
      const jd = parseBirthToJD(dateStr, '12:00', birth.tz || 5.5);
      const evAge = clamp((jd - base.birth.jd) / SIDEREAL_YEAR, 0, 100);
      const st = stateAtAge(base, evAge);
      return {
        id: ce.id || `ev-custom-${dateStr}`,
        age: evAge,
        year: Number(dateStr.slice(0, 4)),
        dateStr,
        windowLabel: st.cal.displayDate,
        category: ce.category || 'PERSONAL',
        intensity: 'MAJOR',
        isCustom: true,
        title: ce.title,
        summary: ce.note || `Personal milestone logged on ${st.cal.displayDate} during ${st.activeDasha.maha.name}–${st.activeDasha.antar.subName} Dasha.`,
        triggerProof: [
          `Active Dasha: ${st.activeDasha.maha.name} -> ${st.activeDasha.antar.subName} -> ${st.activeDasha.pratyantarName}.`,
          `Transits: Guru in H${st.transit.grahas[4].house} (${st.transit.grahas[4].rashiName}), Shani in H${st.transit.grahas[6].house} (${st.transit.grahas[6].rashiName}).`,
          `Composite Flow: ${st.lifeScores.composite}/100 (Career ${st.lifeScores.artha}, Purpose ${st.lifeScores.dharma}, Love ${st.lifeScores.kama}).`,
        ],
        detailedNarrative: ce.note
          ? `Personal note: “${ce.note}” (logged during ${st.activeDasha.maha.name}–${st.activeDasha.antar.subName} Dasha).`
          : `Personal milestone logged during ${st.activeDasha.maha.name}–${st.activeDasha.antar.subName} Dasha.`,
        guidance: 'Use Inspect Sky to review exact house transits and Tarabala on this date.',
        dashaPlanet: st.activeDasha.maha.lord,
      };
    });
    base.events = [...base.events, ...mappedCustom].sort((a, b) => a.age - b.age);
    return base;
  }

  let profile = rebuildProfile();
  let spouseProfile = spouseBirth ? buildNatalProfile(spouseBirth, [], settings) : null;

  const computeTodayAge = () => {
    const now = new Date();
    const todayJD = toJulianDay(now.getFullYear(), now.getMonth() + 1, now.getDate(), 12 - (birth.tz || 5.5));
    return clamp((todayJD - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);
  };
  let age = computeTodayAge();
  let cachedTodayAstro = stateAtAge(profile, computeTodayAge());

  const mqLarge = window.matchMedia('(min-width: 768px)');
  let preferredDesktopLayout = saved.preferredDesktopLayout || 'cockpit';
  let seekerFreq = saved.seekerFreq || 'life';

  let activeTab = saved.activeTab || 'observatory';
  let tracked = 4; // Guru
  let chartMode = 'north';
  let spouseChartMode = 'north';
  let timelineScale = 'life';
  // Default to 3 maximally separated high-contrast hues (Gold Career, Rose Love, Cyan Peace)
  let activeDims = {artha: true, dharma: false, kama: true, moksha: true, vitality: false};
  let evCategory = 'ALL';
  let evSearch = '';
  let selectedMahaIdx = null;
  let wheelOpts = {
    showNatal: true,
    showTransit: true,
    showDrishti: true,
    showBindus: true,
    showTrails: true,
    showNakshatras: true,
    alignLagnaEast: true,
  };

  let playing = false;
  let playSpeedIdx = 2;
  let rafId = null;
  let lastTs = 0;
  let warpAnim = null;

  const isCockpitActive = () => mqLarge.matches && preferredDesktopLayout === 'cockpit';

  const root = document.getElementById('app');
  root.innerHTML = '';

  // 1. Mobile & Reader Shell
  const readerEl = document.createElement('div');
  readerEl.className = 'app-shell';
  readerEl.innerHTML = `
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">${BRAND_WHEEL_SVG}</span>
          <div style="min-inline-size:0">
            <div class="brand-title">Kala-Chakra · Jyotisha</div>
            <div id="topProfileSub" class="brand-sub"></div>
          </div>
        </div>
        <div class="topbar-actions">
          <button type="button" id="btnDailyOpen" class="btn btn-sm daily-pill-btn">Today</button>
          <button type="button" id="btnEnterCockpit" class="btn btn-sm btn-cockpit-switch">3D Cockpit</button>
          <button type="button" id="btnBirthEdit" class="btn btn-primary btn-sm">Birth &amp; Map</button>
          <button type="button" id="btnThemeReader" class="btn btn-sm" title="Switch Theme: Auto (Device) / Dark / Light">Auto</button>
          <button type="button" id="btnHelpOpen" class="btn btn-sm" title="Glossary &amp; Terms (Key ?)">? Guide</button>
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

    <section class="time-ribbon" aria-label="Segmented Timeline Seeker and Controls">
      <div class="time-ribbon-inner">
        <div id="readerSeekerHost" class="reader-seeker-host"></div>

        <div class="reader-tr-bar">
          <div class="time-readout">
            <span id="trAge" class="time-age">36.5y</span>
            <input id="trDateInput" type="date" class="input" aria-label="Jump to exact date" style="width:auto;font-size:12.5px;padding:3px 7px"/>
            <span id="trDashaPill" class="time-dasha-pill">RA · SK · SA</span>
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
            <button type="button" id="trNatal" class="btn btn-sm btn-subtle">Birth</button>
            <button type="button" id="trToday" class="btn btn-sm btn-subtle">Today</button>
          </div>
        </div>
      </div>
    </section>

    <main id="viewHost" class="main-content" aria-live="polite"></main>

    <nav class="mobile-nav" role="tablist" aria-label="Mobile Navigation">
      ${NAV_TABS.map(
        (t) => `<button type="button" role="tab" data-nav="${t.id}" aria-selected="${t.id === activeTab}">
          <span class="m-ic" aria-hidden="true">${t.icon}</span>
          <span>${t.label}</span>
        </button>`,
      ).join('')}
    </nav>
  `;
  root.appendChild(readerEl);

  const $ = (s) => readerEl.querySelector(s);
  const viewHost = $('#viewHost');
  const trAge = $('#trAge');
  const trDateInput = $('#trDateInput');
  const trDashaPill = $('#trDashaPill');

  function persist() {
    saveState({
      birth,
      isCustomProfile,
      spouseBirth,
      settings,
      customEvents,
      activeTab,
      preferredDesktopLayout,
      seekerFreq,
    });
  }

  function cancelWarp() {
    if (warpAnim) {
      cancelAnimationFrame(warpAnim);
      warpAnim = null;
    }
  }

  function stopPlayback() {
    playing = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function buildAppState() {
    const astro = stateAtAge(profile, age);
    return {
      profile,
      spouseProfile,
      astro,
      age,
      tracked,
      chartMode,
      spouseChartMode,
      timelineScale,
      activeDims,
      evCategory,
      evSearch,
      selectedMahaIdx,
      wheelOpts,
      customEvents,
      allEvents: profile.events,
    };
  }

  const readerSeeker = createTimelineSeeker($('#readerSeekerHost'), {
    onSeek: (targetAge) => actions.setAgeDirect(targetAge),
    onFreqChange: (f) => actions.setSeekerFreq(f),
  });

  function renderReaderChrome(appState) {
    const {astro} = appState;
    $('#topProfileSub').innerHTML = `
      <b>${profile.birth.name}</b>
      <span>· ${profile.natal.lagna.rashiName} Lagna · ${profile.natal.grahas[1].rashiName} Rashi</span>
      <span>· ${profile.birth.placeName}</span>
    `;
    const verdict = computeDailyVerdict(cachedTodayAstro);
    const dBtn = $('#btnDailyOpen');
    dBtn.textContent = verdict.shortBadge;
    dBtn.dataset.tone = verdict.tone;
    $('#btnThemeReader').textContent = themeLabel();

    readerSeeker.update(appState, seekerFreq);

    trAge.textContent = `${age.toFixed(1)}y`;
    trDateInput.value = astro.cal.dateStr;
    trDashaPill.textContent = astro.activeDasha.shortCode;

    const playBtn = $('#trPlay');
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
    playBtn.setAttribute('aria-pressed', String(playing));

    readerEl.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.dataset.nav === activeTab));
    });
  }

  function renderAll() {
    const cockpitOn = isCockpitActive();
    cockpit.el.hidden = !cockpitOn;
    readerEl.hidden = cockpitOn;
    document.body.classList.toggle('cockpit-locked', cockpitOn);

    const appState = buildAppState();

    if (cockpitOn) {
      cockpit.update(appState, {playing, playSpeedIdx, wheelOpts, todayAstro: cachedTodayAstro, seekerFreq});
    } else {
      renderReaderChrome(appState);
      const host = document.createElement('div');
      viewHost.replaceChildren(host);
      if (activeTab === 'observatory') renderObservatoryView(host, appState, actions);
      else if (activeTab === 'timeline') renderTimelineView(host, appState, actions);
      else if (activeTab === 'calendar') renderCalendarView(host, appState, actions);
      else if (activeTab === 'dashas') renderDashasView(host, appState, actions);
      else if (activeTab === 'spouse') renderSpouseView(host, appState, actions);
    }
  }

  function warpToAge(target) {
    stopPlayback();
    cancelWarp();
    const dest = clamp(target, 0, 100);
    const start = age;
    if (!isCockpitActive() || Math.abs(dest - start) < 0.04) {
      age = dest;
      renderAll();
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      age = dest;
      renderAll();
      return;
    }
    const dur = Math.min(780, Math.max(360, Math.abs(dest - start) * 24));
    const t0 = performance.now();
    const step = (now) => {
      const u = clamp((now - t0) / dur, 0, 1);
      const eased = 1 - Math.pow(1 - u, 3);
      age = start + (dest - start) * eased;
      renderAll();
      if (u < 1) {
        warpAnim = requestAnimationFrame(step);
      } else {
        age = dest;
        warpAnim = null;
        renderAll();
      }
    };
    warpAnim = requestAnimationFrame(step);
  }

  const actions = {
    setAge(nextAge) {
      cancelWarp();
      age = clamp(nextAge, 0, 100);
      renderAll();
    },
    setAgeDirect(nextAge) {
      stopPlayback();
      cancelWarp();
      age = clamp(nextAge, 0, 100);
      renderAll();
    },
    stepAge(delta) {
      stopPlayback();
      cancelWarp();
      age = clamp(age + delta, 0, 100);
      renderAll();
    },
    warpToAge,
    setSeekerFreq(f) {
      seekerFreq = f;
      persist();
      renderAll();
    },
    setDate(y, m, d) {
      stopPlayback();
      cancelWarp();
      const jd = toJulianDay(y, m, d, 12 - (birth.tz || 5.5));
      const target = clamp((jd - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);
      warpToAge(target);
    },
    jumpToday(animate = false) {
      const target = computeTodayAge();
      if (animate) warpToAge(target);
      else actions.setAgeDirect(target);
    },
    togglePlay() {
      cancelWarp();
      playing = !playing;
      if (playing) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      } else {
        stopPlayback();
      }
      renderAll();
    },
    setPlaySpeed(idx) {
      playSpeedIdx = idx;
      if ($('#trSpeed')) $('#trSpeed').value = String(idx);
    },
    setTracked(gid) {
      tracked = gid;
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
      wheelOpts = {...wheelOpts, [key]: !wheelOpts[key]};
      renderAll();
    },
    setTimelineScale(sc) {
      timelineScale = sc;
      renderAll();
    },
    toggleDim(k) {
      activeDims = {...activeDims, [k]: !activeDims[k]};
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
      renderAll();
    },
    addCustomEvent(ev) {
      customEvents = [...customEvents, ev];
      profile = rebuildProfile();
      cachedTodayAstro = stateAtAge(profile, computeTodayAge());
      persist();
      renderAll();
    },
    deleteCustomEvent(id) {
      customEvents = customEvents.filter((c) => c.id !== id);
      profile = rebuildProfile();
      cachedTodayAstro = stateAtAge(profile, computeTodayAge());
      persist();
      renderAll();
    },
    updateSettings(patch) {
      settings = {
        ...settings,
        ...patch,
        weights: patch.weights ? {...settings.weights, ...patch.weights} : settings.weights,
      };
      profile = rebuildProfile();
      cachedTodayAstro = stateAtAge(profile, computeTodayAge());
      if (spouseBirth) spouseProfile = buildNatalProfile(spouseBirth, [], settings);
      persist();
      renderAll();
    },
    resetSettings() {
      settings = {...DEFAULT_SETTINGS, weights: {...DEFAULT_SETTINGS.weights}};
      profile = rebuildProfile();
      cachedTodayAstro = stateAtAge(profile, computeTodayAge());
      if (spouseBirth) spouseProfile = buildNatalProfile(spouseBirth, [], settings);
      persist();
      renderAll();
    },
    openBirthModal() {
      stopPlayback();
      cancelWarp();
      birthModal.open('primary', birth);
    },
    openSpouseModal() {
      stopPlayback();
      cancelWarp();
      birthModal.open('spouse', spouseBirth || PRESETS[1]);
    },
    openHelpModal() {
      helpModal.open();
    },
    openDailyModal() {
      stopPlayback();
      cancelWarp();
      dailyModal.open({profile, todayAstro: cachedTodayAstro, spouseProfile, isCustomProfile});
    },
    openAIDeepDive(focusEvent) {
      stopPlayback();
      cancelWarp();
      const targetAstro = focusEvent ? stateAtAge(profile, focusEvent.age) : cachedTodayAstro;
      dailyModal.open({profile, todayAstro: targetAstro, spouseProfile, isCustomProfile, focusEvent});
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
    cycleTheme() {
      cycleThemePreference();
      renderAll();
    },
    setLayoutMode(mode) {
      preferredDesktopLayout = mode;
      persist();
      renderAll();
      if (mode === 'reader') window.scrollTo({top: 0, behavior: 'instant'});
    },
  };

  // 2. Large-Screen Gamified Cockpit Shell
  const cockpit = createCockpit({
    root,
    brandSvg: BRAND_WHEEL_SVG,
    icons: ICONS,
    playSpeeds: PLAY_SPEEDS,
    actions,
  });

  // 3. Modals
  const birthModal = createBirthModal({
    onSave(role, payload) {
      if (role === 'spouse') {
        spouseBirth = payload;
        spouseProfile = buildNatalProfile(spouseBirth, [], settings);
        if (isCockpitActive()) cockpit.setDrawer('spouse');
        else activeTab = 'spouse';
      } else {
        birth = payload;
        isCustomProfile = true;
        profile = rebuildProfile();
        age = computeTodayAge();
        cachedTodayAstro = stateAtAge(profile, age);
        selectedMahaIdx = null;
        cockpit.resetTrails();
      }
      persist();
      renderAll();
    },
  });

  const helpModal = createHelpModal();

  const dailyModal = createDailyModal({
    onDismissForToday() {
      try {
        localStorage.setItem(DAILY_SEEN_KEY, todayKey());
      } catch {
        // Ignore storage errors
      }
    },
    onEditBirth() {
      actions.openBirthModal();
    },
  });

  function tick(ts) {
    if (!playing) return;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    age += dt * PLAY_SPEEDS[playSpeedIdx].rate;
    if (age >= 100) {
      age = 100;
      stopPlayback();
    }
    renderAll();
    if (playing) rafId = requestAnimationFrame(tick);
  }

  readerEl.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]')?.dataset.nav;
    if (nav) {
      activeTab = nav;
      persist();
      renderAll();
      window.scrollTo({top: 0, behavior: 'instant'});
      return;
    }
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step !== undefined) actions.stepAge(Number(step));
  });

  $('#btnEnterCockpit').addEventListener('click', () => actions.setLayoutMode('cockpit'));
  $('#btnBirthEdit').addEventListener('click', () => actions.openBirthModal());
  $('#btnDailyOpen').addEventListener('click', () => actions.openDailyModal());
  $('#btnThemeReader').addEventListener('click', () => actions.cycleTheme());
  $('#btnHelpOpen').addEventListener('click', () => actions.openHelpModal());

  trDateInput.addEventListener('change', () => {
    if (!trDateInput.value) return;
    const [y, m, d] = trDateInput.value.split('-').map(Number);
    actions.setDate(y, m, d);
  });
  $('#trPlay').addEventListener('click', () => actions.togglePlay());
  $('#trSpeed').addEventListener('change', (e) => actions.setPlaySpeed(Number(e.target.value)));
  $('#trNatal').addEventListener('click', () => actions.setAgeDirect(0));
  $('#trToday').addEventListener('click', () => actions.jumpToday(false));

  mqLarge.addEventListener('change', () => renderAll());
  onThemeChange(() => renderAll());

  addEventListener('keydown', (e) => {
    if (birthModal.dialog.open || helpModal.dialog.open || dailyModal.dialog.open) return;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'Escape' && isCockpitActive() && cockpit.getOpenDrawer()) {
      cockpit.setDrawer('stage');
      e.preventDefault();
    } else if (e.key === '?' || (e.shiftKey && e.key === '/')) {
      helpModal.open();
      e.preventDefault();
    } else if ((e.key === 'h' || e.key === 'H') && isCockpitActive()) {
      cockpit.toggleZen();
      e.preventDefault();
    } else if (e.key === ' ') {
      actions.togglePlay();
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      actions.stepAge(-(e.shiftKey ? 1 : 1 / 12));
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      actions.stepAge(e.shiftKey ? 1 : 1 / 12);
      e.preventDefault();
    }
  });

  renderAll();

  // Auto-open Daily Pulse briefing once per calendar day on visit
  let lastSeen = '';
  try { lastSeen = localStorage.getItem(DAILY_SEEN_KEY) || ''; } catch {}
  if (lastSeen !== todayKey()) {
    setTimeout(() => {
      if (!birthModal.dialog.open && !helpModal.dialog.open && !dailyModal.dialog.open) {
        actions.openDailyModal();
      }
    }, 260);
  }

  window.JYOTISH_APP = {
    actions,
    cockpit,
    get state() {
      return {
        birth,
        isCustomProfile,
        spouseBirth,
        age,
        activeTab,
        profile,
        spouseProfile,
        settings,
        cockpitActive: isCockpitActive(),
        themePreference: getThemePreference(),
        seekerFreq,
      };
    },
  };
}

bootApp();
