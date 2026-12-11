// Kala-Chakra Jyotisha Observatory — Multi-Profile Responsive Dual-Mode Controller
// - Clean first-visit onboarding (NO preloaded sample user)
// - Unlimited browser-cached profiles with hover-scroll topbar Profile Roller
// - Device-default Light/Dark theme synced across every surface, drawer, modal & SVG chart
// - Laptop & iPad (>= 768px): Gamified 3D Observatory Cockpit + Rust WASM Spouse Discovery
// - Mobile phones (< 768px): Streamlined touch-first layout with Segmented Seeker & bottom tabs

import {
  buildNatalProfile,
  clamp,
  DEFAULT_SETTINGS,
  fromJulianDay,
  parseBirthToJD,
  SIDEREAL_YEAR,
  stateAtAge,
  toJulianDay,
} from './engine/ephemeris.js';
import {loadStore, makeProfileId, removeProfile, saveStore, upsertProfile} from './engine/profile-store.js';
import {
  formatDisplayDate,
  getLang,
  initLanguage,
  nakshatraName,
  onLangChange,
  rashiName,
  setLanguage,
  t,
} from './i18n/index.js';
import {createBirthModal} from './ui/birth-modal.js';
import {createChronoOdometer} from './ui/chrono-odometer.js';
import {createCockpit} from './ui/cockpit.js';
import {computeDailyVerdict, createDailyModal} from './ui/daily-modal.js';
import {createHelpModal} from './ui/help-modal.js';
import {createLanguagePicker} from './ui/lang-picker.js';
import {runViewTransition} from './ui/motion.js';
import {createOnboardingView} from './ui/onboarding.js';
import {createProfileRoller} from './ui/profile-roller.js';
import {applyThemePreference, cycleThemePreference, getThemePreference, onThemeChange, themeLabel} from './ui/theme.js';
import {createTimelineSeeker} from './ui/timeline-seeker.js';
import {renderCalendarView} from './ui/view-calendar.js';
import {renderCombosView} from './ui/view-combos.js';
import {renderDashasView} from './ui/view-dashas.js';
import {renderObservatoryView} from './ui/view-observatory.js';
import {renderSpouseView} from './ui/view-spouse.js';
import {renderTimelineView} from './ui/view-timeline.js';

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
  combos: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="3" width="5.5" height="5.5" rx="1.2"/><rect x="11.5" y="3" width="5.5" height="5.5" rx="1.2"/><rect x="3" y="11.5" width="5.5" height="5.5" rx="1.2"/><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1.2"/></svg>`,
};

const NAV_TABS = [
  {id: 'observatory', icon: ICONS.observatory, label: 'Observatory'},
  {id: 'timeline', icon: ICONS.timeline, label: 'Timeline'},
  {id: 'calendar', icon: ICONS.calendar, label: 'Calendar'},
  {id: 'dashas', icon: ICONS.dashas, label: 'Dashas'},
  {id: 'spouse', icon: ICONS.spouse, label: 'Partner', secondary: true},
  {id: 'combos', icon: ICONS.combos, label: 'Combos'},
];

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function bootApp() {
  applyThemePreference(getThemePreference());

  const store = loadStore();
  let profiles = store.profiles;
  let activeProfileId = store.activeProfileId;
  let settings = store.settings;
  let preferredDesktopLayout = store.preferredDesktopLayout || 'cockpit';
  let seekerFreq = store.seekerFreq || 'life';
  let activeTab = store.activeTab && store.activeTab !== 'combos' ? store.activeTab : 'observatory';
  let combosFullscreen = false;

  const getActiveRecord = () => profiles.find((p) => p.id === activeProfileId) || profiles[0] || null;

  function buildFullProfile(rec) {
    if (!rec) return null;
    const base = buildNatalProfile(rec, [], settings);
    const customEvents = rec.customEvents || [];
    const mappedCustom = customEvents.map((ce) => {
      const dateStr = ce.date || ce.dateStr || '2024-01-01';
      const jd = parseBirthToJD(dateStr, '12:00', rec.tz || 5.5);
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

  let profile = null;
  let spouseProfile = null; // Either active profile's saved real partner OR a simulated hypothetical match
  let simulatedSpouseBirth = null;
  let spouseTab = 'analysis'; // Primary: 'analysis' (Real Partner) | Hidden lab: 'finder' (WASM OLS)
  let age = 25;
  let cachedTodayAstro = null;

  const computeTodayAgeFor = (prof) => {
    if (!prof) return 25;
    const now = new Date();
    const todayJD = toJulianDay(now.getFullYear(), now.getMonth() + 1, now.getDate(), 12 - (prof.birth.tz || 5.5));
    return clamp((todayJD - prof.birth.jd) / SIDEREAL_YEAR, 0, 100);
  };

  function hydrateActiveProfile(resetToToday = false) {
    const rec = getActiveRecord();
    if (!rec) {
      profile = null;
      spouseProfile = null;
      simulatedSpouseBirth = null;
      cachedTodayAstro = null;
      return;
    }
    activeProfileId = rec.id;
    profile = buildFullProfile(rec);
    const activeSpouse = simulatedSpouseBirth || rec.spouseBirth;
    spouseProfile = activeSpouse ? buildNatalProfile(activeSpouse, [], settings) : null;
    const tAge = computeTodayAgeFor(profile);
    if (resetToToday) age = tAge;
    cachedTodayAstro = stateAtAge(profile, tAge);
  }

  hydrateActiveProfile(true);

  const mqLarge = window.matchMedia('(min-width: 768px)');
  let tracked = 4; // Guru
  let chartMode = 'north';
  let spouseChartMode = 'north';
  let timelineScale = 'life';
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

  const isCockpitActive = () => Boolean(profile) && mqLarge.matches && preferredDesktopLayout === 'cockpit';

  const root = document.getElementById('app');
  root.innerHTML = '';

  // 0. Clean First-Visit Onboarding View (No Sample Users)
  const onboarding = createOnboardingView({
    root,
    brandSvg: BRAND_WHEEL_SVG,
    onCreateProfile(payload) {
      const id = makeProfileId(payload.name);
      const res = upsertProfile(profiles, {...payload, id});
      profiles = res.profiles;
      activeProfileId = res.saved.id;
      simulatedSpouseBirth = null;
      spouseTab = 'analysis';
      combosFullscreen = false;
      hydrateActiveProfile(true);
      persist();
      renderAll();
    },
    onCycleTheme() {
      actions.cycleTheme();
    },
    onOpenHelp() {
      actions.openHelpModal();
    },
    onOpenCombos() {
      actions.openCombosFullscreen();
    },
  });

  // 0b. Dedicated Full-Screen Collective Matrix Studio Shell (100% profile-free, zero personal chrome)
  const combosShell = document.createElement('div');
  combosShell.id = 'combosShell';
  combosShell.className = 'combos-fullscreen-shell';
  combosShell.hidden = true;
  combosShell.innerHTML = `
    <header class="combos-fs-header">
      <div class="combos-fs-inner">
        <div class="row" style="gap:10px;align-items:center">
          <span class="brand-mark" aria-hidden="true">${BRAND_WHEEL_SVG}</span>
          <div>
            <div id="fsCombosTitle" class="brand-title">${t('app.title')} · ${t('nav.combos')}</div>
            <div id="fsCombosSub" class="card-subtitle">${t('drawer.combos.sub')}</div>
          </div>
        </div>
        <div class="row" style="gap:6px;align-items:center">
          <button type="button" id="fsCombosBackBtn" class="btn btn-sm btn-primary" data-kbd="Esc" data-kbd-pos="bottom" aria-keyshortcuts="Escape">${t('combo.createMyChart')}</button>
          <div id="fsCombosLangHost"></div>
          <button type="button" id="fsCombosThemeBtn" class="btn btn-sm" data-kbd="M" data-kbd-pos="bottom" aria-keyshortcuts="m">Auto</button>
          <button type="button" id="fsCombosHelpBtn" class="btn btn-sm" data-kbd="?" data-kbd-pos="bottom" aria-keyshortcuts="?">${t('btn.guide')}</button>
        </div>
      </div>
    </header>
    <main id="combosMainHost" class="combos-fs-main"></main>
  `;
  root.appendChild(combosShell);

  const fsCombosLangPicker = createLanguagePicker(combosShell.querySelector('#fsCombosLangHost'), {
    buttonClass: 'btn btn-sm',
    showKbd: true,
  });
  combosShell.querySelector('#fsCombosBackBtn').addEventListener('click', () => actions.closeCombosFullscreen());
  combosShell.querySelector('#fsCombosThemeBtn').addEventListener('click', () => actions.cycleTheme());
  combosShell.querySelector('#fsCombosHelpBtn').addEventListener('click', () => actions.openHelpModal());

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
          <div id="readerProfileHost" class="reader-profile-host"></div>
          <button type="button" id="btnDailyOpen" class="btn btn-sm daily-pill-btn">Today</button>
          <button type="button" id="btnEnterCockpit" class="btn btn-sm btn-cockpit-switch">3D Cockpit</button>
          <div id="readerLangHost"></div>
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

    <section class="time-ribbon" aria-label="Chronometer Odometer and Segmented Timeline">
      <div class="time-ribbon-inner">
        <div id="readerSeekerHost" class="reader-seeker-host"></div>

        <div class="reader-tr-bar">
          <div class="time-readout">
            <span id="trAge" class="time-age" title="Hover and scroll to nudge age">25.0y</span>
            <div id="readerOdoHost" class="reader-odo-host"></div>
          </div>
          <div class="time-controls">
            <button type="button" id="trPlay" class="btn btn-sm btn-primary" title="Play / Pause Time Flow (Space)">▶ Play</button>
            <button type="button" id="trSpeedBtn" class="btn btn-sm" title="Click or scroll to change playback speed">3 mo/s</button>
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

  function persist() {
    saveStore({
      profiles,
      activeProfileId,
      settings,
      preferredDesktopLayout,
      seekerFreq,
      activeTab,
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
    const rec = getActiveRecord();
    const astro = stateAtAge(profile, age);
    return {
      profile,
      profiles,
      activeProfileId,
      spouseProfile,
      isSimulatedSpouse: Boolean(simulatedSpouseBirth),
      spouseTab,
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
      customEvents: rec?.customEvents || [],
      allEvents: profile.events,
    };
  }

  const readerProfileRoller = createProfileRoller($('#readerProfileHost'), {
    compact: true,
    onSwitchProfile: (id) => actions.switchProfile(id),
    onOpenManager: (startNew) => actions.openBirthModal(Boolean(startNew)),
  });

  const readerLangPicker = createLanguagePicker($('#readerLangHost'), {
    buttonClass: 'btn btn-sm',
  });

  const readerSeeker = createTimelineSeeker($('#readerSeekerHost'), {
    onSeek: (targetAge) => actions.setAgeDirect(targetAge),
    onFreqChange: (f) => actions.setSeekerFreq(f),
  });

  const readerOdometer = createChronoOdometer($('#readerOdoHost'), {
    compact: true,
    onJumpAge: (a) => actions.setAgeDirect(a),
    onJumpDate: (y, m, d) => actions.setDateDirect(y, m, d),
  });

  const READER_NAV_KEYS = {
    observatory: 'nav.observatory',
    timeline: 'nav.timeline',
    calendar: 'nav.calendar',
    dashas: 'nav.dashas',
    spouse: 'nav.partner',
    combos: 'nav.combos',
  };

  function renderReaderChrome(appState) {
    readerProfileRoller.update(profiles, activeProfileId);
    readerLangPicker.update();
    readerEl.querySelector('.brand-title').textContent = t('app.title');
    $('#btnEnterCockpit').textContent = t('btn.3dCockpit');
    $('#btnHelpOpen').textContent = t('btn.guide');
    $('#trNatal').textContent = t('btn.birth');
    $('#trToday').textContent = t('btn.today');

    const moonN = profile.natal.grahas[1];
    const b = profile.birth;
    const tzStr = `UTC${b.tz >= 0 ? '+' : ''}${b.tz}`;
    const dobCal = fromJulianDay(b.jd, b.tz);
    const dobPretty = formatDisplayDate(dobCal.year, dobCal.month, dobCal.day);
    $('#topProfileSub').innerHTML = `
      <div><b>${b.name}</b> · ${dobPretty} ${b.time} · ${b.placeName}</div>
      <div>${rashiName(profile.natal.lagna.rashi)} ${t('term.lagna')} · ${rashiName(moonN.rashi)} ${t('term.rashi')} · ${nakshatraName(moonN.nakshatra)} P${moonN.pada} · ${tzStr}</div>
    `;
    const verdict = computeDailyVerdict(cachedTodayAstro);
    const dBtn = $('#btnDailyOpen');
    dBtn.textContent = verdict.shortBadge;
    dBtn.dataset.tone = verdict.tone;
    $('#btnThemeReader').textContent = themeLabel();

    readerSeeker.update(appState, seekerFreq);
    readerOdometer.update(appState);

    trAge.textContent = `${age.toFixed(1)}y`;

    const playBtn = $('#trPlay');
    playBtn.textContent = playing ? `⏸ ${t('btn.pause')}` : `▶ ${t('btn.play')}`;
    $('#trSpeedBtn').textContent = PLAY_SPEEDS[playSpeedIdx]?.label || '3 mo/s';

    readerEl.querySelectorAll('.nav-tabs [data-nav]').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.dataset.nav === activeTab));
      const navDef = NAV_TABS.find((x) => x.id === btn.dataset.nav);
      const k = READER_NAV_KEYS[btn.dataset.nav];
      if (navDef && k) btn.innerHTML = `<span aria-hidden="true">${navDef.icon}</span> ${t(k)}`;
    });
    readerEl.querySelectorAll('.mobile-nav [data-nav]').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.dataset.nav === activeTab));
      const lblEl = btn.querySelector('span:last-child');
      const k = READER_NAV_KEYS[btn.dataset.nav];
      if (lblEl && k) lblEl.textContent = t(k);
    });
  }

  function renderAll() {
    if (combosFullscreen) {
      stopPlayback();
      cancelWarp();
      document.body.classList.remove('cockpit-locked');
      onboarding.hide();
      cockpit.el.hidden = true;
      readerEl.hidden = true;
      combosShell.hidden = false;
      combosShell.querySelector('#fsCombosTitle').textContent = `${t('app.title')} · ${t('nav.combos')}`;
      combosShell.querySelector('#fsCombosSub').textContent = t('drawer.combos.sub');
      combosShell.querySelector('#fsCombosBackBtn').textContent = profile
        ? t('combo.backToChart')
        : t('combo.createMyChart');
      combosShell.querySelector('#fsCombosThemeBtn').textContent = themeLabel();
      combosShell.querySelector('#fsCombosHelpBtn').textContent = t('btn.guide');
      fsCombosLangPicker.update();
      renderCombosView(combosShell.querySelector('#combosMainHost'));
      return;
    }

    combosShell.hidden = true;

    if (!profile) {
      stopPlayback();
      cancelWarp();
      document.body.classList.remove('cockpit-locked');
      cockpit.el.hidden = true;
      readerEl.hidden = true;
      onboarding.show();
      return;
    }

    onboarding.hide();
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
    if (!profile) return;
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
      if (!profile) return;
      stopPlayback();
      cancelWarp();
      const jd = toJulianDay(y, m, d, 12 - (profile.birth.tz || 5.5));
      const target = clamp((jd - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);
      warpToAge(target);
    },
    setDateDirect(y, m, d) {
      if (!profile) return;
      stopPlayback();
      cancelWarp();
      const jd = toJulianDay(y, m, d, 12 - (profile.birth.tz || 5.5));
      age = clamp((jd - profile.birth.jd) / SIDEREAL_YEAR, 0, 100);
      renderAll();
    },
    jumpToday(animate = false) {
      const target = computeTodayAgeFor(profile);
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
    cyclePlaySpeed(dir = 1) {
      playSpeedIdx = (playSpeedIdx + dir + PLAY_SPEEDS.length) % PLAY_SPEEDS.length;
      renderAll();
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
    setSpouseTab(t) {
      spouseTab = t;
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
    switchProfile(id) {
      if (!profiles.some((p) => p.id === id) || id === activeProfileId) return;
      stopPlayback();
      cancelWarp();
      activeProfileId = id;
      simulatedSpouseBirth = null;
      selectedMahaIdx = null;
      hydrateActiveProfile(true);
      spouseTab = 'analysis';
      cockpit.resetTrails();
      persist();
      renderAll();
    },
    addCustomEvent(ev) {
      const rec = getActiveRecord();
      if (!rec) return;
      rec.customEvents = [...(rec.customEvents || []), ev];
      hydrateActiveProfile(false);
      persist();
      renderAll();
    },
    deleteCustomEvent(id) {
      const rec = getActiveRecord();
      if (!rec) return;
      rec.customEvents = (rec.customEvents || []).filter((c) => c.id !== id);
      hydrateActiveProfile(false);
      persist();
      renderAll();
    },
    updateSettings(patch) {
      settings = {
        ...settings,
        ...patch,
        weights: patch.weights ? {...settings.weights, ...patch.weights} : settings.weights,
      };
      hydrateActiveProfile(false);
      persist();
      renderAll();
    },
    resetSettings() {
      settings = {...DEFAULT_SETTINGS, weights: {...DEFAULT_SETTINGS.weights}};
      hydrateActiveProfile(false);
      persist();
      renderAll();
    },
    openBirthModal(startNew = false) {
      stopPlayback();
      cancelWarp();
      birthModal.open('primary', getActiveRecord(), profiles, startNew);
    },
    openProfileSwitcher() {
      if (isCockpitActive()) cockpit.profileRoller.toggle();
      else readerProfileRoller.toggle();
    },
    openSpouseModal() {
      stopPlayback();
      cancelWarp();
      const rec = getActiveRecord();
      birthModal.open('spouse', simulatedSpouseBirth || rec?.spouseBirth || null, profiles, false);
    },
    openHelpModal() {
      helpModal.open();
    },
    openDailyModal() {
      if (!profile) return;
      stopPlayback();
      cancelWarp();
      dailyModal.open({profile, todayAstro: cachedTodayAstro, spouseProfile, isCustomProfile: true});
    },
    openAIDeepDive(focusEvent) {
      if (!profile) return;
      stopPlayback();
      cancelWarp();
      const targetAstro = focusEvent ? stateAtAge(profile, focusEvent.age) : cachedTodayAstro;
      dailyModal.open({profile, todayAstro: targetAstro, spouseProfile, isCustomProfile: true, focusEvent});
    },
    simulateHypotheticalSpouse(birthPayload) {
      simulatedSpouseBirth = birthPayload;
      spouseProfile = buildNatalProfile(birthPayload, [], settings);
      spouseTab = 'analysis';
      renderAll();
    },
    saveSimulatedSpouse() {
      const rec = getActiveRecord();
      if (!rec || !simulatedSpouseBirth) return;
      rec.spouseBirth = {...simulatedSpouseBirth, isHypothetical: false};
      simulatedSpouseBirth = null;
      spouseProfile = buildNatalProfile(rec.spouseBirth, [], settings);
      persist();
      renderAll();
    },
    clearSpouse() {
      const rec = getActiveRecord();
      if (rec) rec.spouseBirth = null;
      simulatedSpouseBirth = null;
      spouseProfile = null;
      spouseTab = 'analysis';
      persist();
      renderAll();
    },
    cycleTheme() {
      cycleThemePreference();
      onboarding.refreshTheme();
      renderAll();
    },
    setLayoutMode(mode) {
      preferredDesktopLayout = mode;
      persist();
      renderAll();
      if (mode === 'reader') window.scrollTo({top: 0, behavior: 'instant'});
    },
    openCombosFullscreen() {
      stopPlayback();
      cancelWarp();
      runViewTransition(
        () => {
          combosFullscreen = true;
          renderAll();
          window.scrollTo({top: 0, behavior: 'instant'});
        },
        {dir: 'zoom', animateEl: () => combosShell, focusTarget: () => combosShell.querySelector('#fsCombosBackBtn')},
      );
    },
    closeCombosFullscreen() {
      runViewTransition(
        () => {
          combosFullscreen = false;
          if (activeTab === 'combos') activeTab = 'observatory';
          renderAll();
          window.scrollTo({top: 0, behavior: 'instant'});
        },
        {dir: 'back', animateEl: () => (profile ? (isCockpitActive() ? cockpit.el : readerEl) : onboarding.el)},
      );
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
    onSave(role, payload, isNewProfile) {
      if (role === 'spouse') {
        const rec = getActiveRecord();
        if (rec) rec.spouseBirth = payload;
        simulatedSpouseBirth = null;
        spouseProfile = buildNatalProfile(payload, [], settings);
        spouseTab = 'analysis';
        if (isCockpitActive()) cockpit.setDrawer('spouse');
        else activeTab = 'spouse';
      } else {
        const targetId = isNewProfile ? makeProfileId(payload.name) : (payload.id || activeProfileId || makeProfileId(payload.name));
        const res = upsertProfile(profiles, {...payload, id: targetId});
        profiles = res.profiles;
        activeProfileId = res.saved.id;
        simulatedSpouseBirth = null;
        selectedMahaIdx = null;
        hydrateActiveProfile(true);
        spouseTab = 'analysis';
        cockpit.resetTrails();
      }
      persist();
      renderAll();
    },
    onSwitchProfile(id) {
      actions.switchProfile(id);
    },
    onDeleteProfile(id) {
      profiles = removeProfile(profiles, id);
      if (activeProfileId === id) {
        activeProfileId = profiles[0]?.id || null;
      }
      simulatedSpouseBirth = null;
      hydrateActiveProfile(true);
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
      if (nav === 'combos') {
        actions.openCombosFullscreen();
        return;
      }
      if (nav !== activeTab) {
        const prevIdx = NAV_TABS.findIndex((x) => x.id === activeTab);
        const nextIdx = NAV_TABS.findIndex((x) => x.id === nav);
        runViewTransition(() => {
          activeTab = nav;
          persist();
          renderAll();
          window.scrollTo({top: 0, behavior: 'instant'});
        }, {dir: nextIdx > prevIdx ? 'forward' : 'back', animateEl: () => viewHost});
      }
      return;
    }
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step !== undefined) actions.stepAge(Number(step));
  });

  $('#btnEnterCockpit').addEventListener('click', () => actions.setLayoutMode('cockpit'));
  $('#btnDailyOpen').addEventListener('click', () => actions.openDailyModal());
  $('#btnThemeReader').addEventListener('click', () => actions.cycleTheme());
  $('#btnHelpOpen').addEventListener('click', () => actions.openHelpModal());

  trAge.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      actions.stepAge(e.deltaY > 0 ? 0.5 : -0.5);
    },
    {passive: false},
  );
  $('#trPlay').addEventListener('click', () => actions.togglePlay());
  $('#trSpeedBtn').addEventListener('click', () => actions.cyclePlaySpeed(1));
  $('#trSpeedBtn').addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      actions.cyclePlaySpeed(e.deltaY > 0 ? 1 : -1);
    },
    {passive: false},
  );
  $('#trNatal').addEventListener('click', () => actions.setAgeDirect(0));
  $('#trToday').addEventListener('click', () => actions.jumpToday(false));

  mqLarge.addEventListener('change', () => renderAll());
  onThemeChange(() => {
    onboarding.refreshTheme();
    renderAll();
  });
  onLangChange(() => {
    onboarding.refreshLang();
    renderAll();
  });

  const CHART_MODE_CYCLE = ['north', 'south', 'navamsha', 'dashamsha', 'transit'];
  const VIEW_KEYS = {
    '1': ['stage', 'observatory'],
    '2': ['timeline', 'timeline'],
    '3': ['calendar', 'calendar'],
    '4': ['dashas', 'dashas'],
    '5': ['spouse', 'spouse'],
    '6': ['combos', 'combos'],
  };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // Never override browser shortcuts!
    if (birthModal.dialog.open || helpModal.dialog.open || dailyModal.dialog.open) return;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) || e.target.isContentEditable) return;

    const k = e.key;
    const kl = k.toLowerCase();

    // Full-Screen Collective Matrix shortcuts (works both with and without a birth profile!)
    if (combosFullscreen) {
      if (k === 'Escape' || k === '0' || k === '1') {
        actions.closeCombosFullscreen();
        e.preventDefault();
        return;
      }
      if (k === '?' || (e.shiftKey && k === '/')) {
        helpModal.open();
        e.preventDefault();
        return;
      }
      if (kl === 'm') {
        actions.cycleTheme();
        e.preventDefault();
        return;
      }
      if (kl === 'w') {
        fsCombosLangPicker.toggle();
        e.preventDefault();
        return;
      }
      if (profile && VIEW_KEYS[k] && k !== '6') {
        const [ckName, tabName] = VIEW_KEYS[k];
        combosFullscreen = false;
        if (isCockpitActive()) cockpit.setDrawer(ckName);
        else {
          activeTab = tabName;
          persist();
        }
        renderAll();
        e.preventDefault();
      }
      return;
    }

    // First-Visit Onboarding shortcuts (no profile yet)
    if (!profile) {
      if (k === '6') { actions.openCombosFullscreen(); e.preventDefault(); return; }
      if (k === '?' || (e.shiftKey && k === '/')) { helpModal.open(); e.preventDefault(); return; }
      if (kl === 'm') { actions.cycleTheme(); e.preventDefault(); return; }
      if (kl === 'w') { onboarding.langPicker.toggle(); e.preventDefault(); return; }
      return;
    }

    // 1–6: Views (Key 6 opens Full-Screen Collective Matrix; 0 / Escape closes drawer back to 3D Stage)
    if (VIEW_KEYS[k]) {
      if (k === '6') {
        actions.openCombosFullscreen();
        e.preventDefault();
        return;
      }
      const [ckName, tabName] = VIEW_KEYS[k];
      if (isCockpitActive()) cockpit.setDrawer(ckName);
      else {
        activeTab = tabName;
        persist();
        renderAll();
      }
      e.preventDefault();
      return;
    }
    if ((k === 'Escape' || k === '0') && isCockpitActive() && cockpit.getOpenDrawer()) {
      cockpit.setDrawer('stage');
      e.preventDefault();
      return;
    }

    // Help & Shortcuts Guide
    if (k === '?' || (e.shiftKey && k === '/')) {
      helpModal.open();
      e.preventDefault();
      return;
    }

    // Kundali Matrix Mode Cycle (K)
    if (kl === 'k') {
      const idx = CHART_MODE_CYCLE.indexOf(chartMode);
      actions.setChartMode(CHART_MODE_CYCLE[(idx + 1) % CHART_MODE_CYCLE.length]);
      e.preventDefault();
      return;
    }

    // Graha Planet Navigation ([ / ] or G / Shift+G)
    if (k === ']' || (kl === 'g' && !e.shiftKey)) {
      actions.setTracked((tracked + 1) % 9);
      e.preventDefault();
      return;
    }
    if (k === '[' || (kl === 'g' && e.shiftKey)) {
      actions.setTracked((tracked + 8) % 9);
      e.preventDefault();
      return;
    }

    // 3D Stage Camera & Layer Shortcuts
    if (kl === 'v' && isCockpitActive()) { cockpit.cycleCamera(); e.preventDefault(); return; }
    if (kl === 'f' && isCockpitActive()) { cockpit.focusTracked(); e.preventDefault(); return; }
    if (kl === 'r' && isCockpitActive()) { cockpit.resetCamera(); e.preventDefault(); return; }
    if ((k === '+' || k === '=') && isCockpitActive()) { cockpit.zoomBy(-110); e.preventDefault(); return; }
    if ((k === '-' || k === '_') && isCockpitActive()) { cockpit.zoomBy(110); e.preventDefault(); return; }
    if (kl === 'n') { actions.toggleWheelOpt('showNatal'); e.preventDefault(); return; }
    if (kl === 'd') { actions.toggleWheelOpt('showDrishti'); e.preventDefault(); return; }
    if (kl === 'b') { actions.toggleWheelOpt('showBindus'); e.preventDefault(); return; }
    if (kl === 't') { actions.toggleWheelOpt('showTrails'); e.preventDefault(); return; }
    if (kl === 'l') { actions.toggleWheelOpt('alignLagnaEast'); e.preventDefault(); return; }

    // Chronometer & Time Flow
    if (k === ' ') { actions.togglePlay(); e.preventDefault(); return; }
    if (k === 'ArrowLeft') { actions.stepAge(-(e.shiftKey ? 1 : 1 / 12)); e.preventDefault(); return; }
    if (k === 'ArrowRight') { actions.stepAge(e.shiftKey ? 1 : 1 / 12); e.preventDefault(); return; }
    if (kl === 's') { actions.cyclePlaySpeed(1); e.preventDefault(); return; }
    if (kl === 'o') { actions.warpToAge(0); e.preventDefault(); return; }
    if (kl === 'j') { actions.jumpToday(true); e.preventDefault(); return; }

    // Profiles & Workspace
    if (kl === 'p') {
      if (e.shiftKey && profiles.length > 1) {
        const curIdx = profiles.findIndex((p) => p.id === activeProfileId);
        actions.switchProfile(profiles[(curIdx + 1) % profiles.length].id);
      } else {
        actions.openProfileSwitcher();
      }
      e.preventDefault();
      return;
    }
    if (kl === 'y') { actions.openDailyModal(); e.preventDefault(); return; }
    if (kl === 'h' && isCockpitActive()) { cockpit.toggleZen(); e.preventDefault(); return; }
    if (kl === 'm') { actions.cycleTheme(); e.preventDefault(); return; }
    if (kl === 'w') {
      if (isCockpitActive()) cockpit.langPicker.toggle();
      else readerLangPicker.toggle();
      e.preventDefault();
      return;
    }
  });

  renderAll();
  initLanguage().then(() => {
    onboarding.refreshLang();
    renderAll();
  });

  // Auto-open Daily Pulse briefing once per calendar day ONLY for returning users with a saved profile
  if (profile) {
    let lastSeen = '';
    try { lastSeen = localStorage.getItem(DAILY_SEEN_KEY) || ''; } catch {}
    if (lastSeen !== todayKey()) {
      setTimeout(() => {
        if (profile && !combosFullscreen && !birthModal.dialog.open && !helpModal.dialog.open && !dailyModal.dialog.open) {
          actions.openDailyModal();
        }
      }, 280);
    }
  }

  window.JYOTISH_APP = {
    actions,
    cockpit,
    get state() {
      return {
        profiles,
        activeProfileId,
        hasProfile: Boolean(profile),
        combosFullscreen,
        age,
        activeTab,
        profile,
        spouseProfile,
        isSimulatedSpouse: Boolean(simulatedSpouseBirth),
        spouseTab,
        settings,
        cockpitActive: isCockpitActive(),
        themePreference: getThemePreference(),
        lang: getLang(),
        seekerFreq,
      };
    },
    setLanguage,
  };
}

bootApp();
