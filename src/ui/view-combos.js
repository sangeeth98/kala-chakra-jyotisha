// View 6: Generic Collective Jyotisha Matrix (Rashi × Nakshatra × Active Dasha × Region)
// Individual-agnostic population sky-weather analyzer for any Day / Week / Month / Year.
// Lets anyone see which Rashi × Nakshatra & Dasha combinations need care vs enjoy peak focus,
// and how regional Sunrise Panchanga / Ayanamsha shifts the daily cohorts across the globe.

import {computeCollectiveMatrix, REGIONAL_PRESETS} from '../engine/collective-matrix.js';
import {GRAHAS, RASHIS} from '../engine/ephemeris.js';
import {
  dimName,
  formatDisplayDate,
  formatMonthYear,
  grahaName,
  grahaShort,
  nakshatraName,
  pakshaName,
  rashiName,
  rashiShort,
  t,
  tarabalaBadge,
  tarabalaName,
  tithiName,
} from '../i18n/index.js';
import {getDimPalette, isDarkTheme} from './theme.js';

const DIM_KEYS = ['artha', 'dharma', 'kama', 'moksha', 'vitality'];

// Persistent view state across theme/language re-renders
const comboUiState = {
  period: 'day', // 'day' | 'week' | 'month' | 'year'
  lens: 'rashi_nak', // 'rashi_nak' | 'rashi_dasha' | 'nak_5d'
  dimFilter: 'composite', // 'composite' | 'artha' | 'dharma' | 'kama' | 'moksha' | 'vitality'
  regionId: 'in_south',
  anchorDate: null, // {year, month, day} — defaults to today's calendar date
  selectedComboId: null, // 'r-nak'
  selectedDashaLord: null, // optional highlighted Mahadasha lord (0..8)
};

function todayYMD() {
  const d = new Date();
  return {year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate()};
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function shiftAnchorDate({year, month, day}, period, delta) {
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (period === 'day') dt.setUTCDate(dt.getUTCDate() + delta);
  else if (period === 'week') dt.setUTCDate(dt.getUTCDate() + delta * 7);
  else if (period === 'month') dt.setUTCMonth(dt.getUTCMonth() + delta);
  else dt.setUTCFullYear(dt.getUTCFullYear() + delta);
  return {year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate()};
}

function heatBg(score, dark) {
  if (score >= 76) return dark ? 'rgba(16, 185, 129, 0.24)' : 'rgba(5, 150, 105, 0.16)';
  if (score >= 67) return dark ? 'rgba(34, 211, 238, 0.16)' : 'rgba(2, 132, 199, 0.11)';
  if (score >= 56) return dark ? 'rgba(148, 163, 184, 0.10)' : 'rgba(100, 116, 139, 0.08)';
  if (score >= 47) return dark ? 'rgba(245, 158, 11, 0.20)' : 'rgba(217, 119, 6, 0.14)';
  return dark ? 'rgba(244, 63, 94, 0.25)' : 'rgba(220, 38, 38, 0.15)';
}

function heatFg(score) {
  if (score >= 76) return 'var(--good)';
  if (score >= 67) return 'var(--blue)';
  if (score >= 56) return 'var(--ink)';
  if (score >= 47) return 'var(--gold)';
  return 'var(--accent)';
}

function statusBadge(status) {
  if (status === 'care') return `<span class="badge badge-accent">${t('combo.careNeeded')}</span>`;
  if (status === 'peak') return `<span class="badge badge-good">${t('combo.peakFlow')}</span>`;
  return `<span class="badge badge-blue">${t('combo.steady')}</span>`;
}

function formatPeriodBanner(anchor, period) {
  if (period === 'day') return formatDisplayDate(anchor.year, anchor.month, anchor.day);
  if (period === 'week') {
    const end = shiftAnchorDate(anchor, 'day', 6);
    return `${formatDisplayDate(anchor.year, anchor.month, anchor.day)} – ${formatDisplayDate(end.year, end.month, end.day)}`;
  }
  if (period === 'month') return formatMonthYear(anchor.year, anchor.month);
  return `${anchor.year}`;
}

function buildComboAdvice(combo, period, selectedLord) {
  const focusLbl = dimName(combo.focusDim);
  const careLbl = dimName(combo.careDim);
  const lines = [];

  if (combo.chandrashtamaFrac > 0.01) {
    lines.push(
      period === 'day'
        ? `${t('term.chandrashtama')}: Moon crosses the 8th sign from ${rashiName(combo.rashi)} today — keep conversations calm, double-check details, and avoid hurried high-stakes commitments.`
        : `${t('term.chandrashtama')} window (${combo.chandrashtamaDates.join(', ')}): schedule buffer time and protect ${careLbl} on those transit days.`,
    );
  }
  if (combo.shaniH === 8 || combo.shaniH === 1) {
    lines.push(
      `${grahaName(6)} H${combo.shaniH} (${combo.shaniH === 8 ? 'Ashtama Shani' : 'Sade Sati Peak'}): prioritize durable routines, sleep, and patience over aggressive shortcuts.`,
    );
  } else if (combo.shaniH === 12 || combo.shaniH === 4 || combo.shaniH === 2) {
    lines.push(`${grahaName(6)} H${combo.shaniH}: steady structural consolidation pays off; guard against fatigue in ${careLbl}.`);
  } else if ([3, 6, 11].includes(combo.shaniH)) {
    lines.push(`${grahaName(6)} Upachaya H${combo.shaniH}: strong execution grit — consistent effort compounds visibly in ${focusLbl}.`);
  }

  if ([2, 5, 7, 9, 11].includes(combo.guruH)) {
    lines.push(`${grahaName(4)} H${combo.guruH}: expansive blessing on ${focusLbl} — lean into mentorship, strategic growth, and collaborative commitments.`);
  } else if (combo.guruH === 8 || combo.guruH === 12) {
    lines.push(`${grahaName(4)} H${combo.guruH}: favors quiet research, long-horizon preparation, and protecting ${careLbl}.`);
  }

  const peakD = combo.peakDashas.map((d) => grahaName(d.lord)).join(' / ');
  const careD = combo.careDashas.map((d) => grahaName(d.lord)).join(' / ');
  lines.push(
    `${t('term.dasha')}: Natives running ${peakD} ${t('term.mahadasha')} catch the strongest tailwind right now, while ${careD} ${t('term.mahadasha')} cohorts benefit from slower pacing.`,
  );

  if (selectedLord !== null && selectedLord !== undefined) {
    const dEntry = combo.dashaPattern.find((d) => d.lord === selectedLord);
    if (dEntry) {
      lines.unshift(
        `Focused Cohort (${rashiName(combo.rashi)} · ${grahaName(selectedLord)} ${t('term.mahadasha')}): ${grahaName(selectedLord)} transits H${dEntry.lordHouse} from ${rashiName(combo.rashi)} — score ${dEntry.score}/100 (${dEntry.tier === 'peak' ? t('combo.peakFlow') : dEntry.tier === 'care' ? t('combo.careNeeded') : t('combo.steady')}).`,
      );
    }
  }
  return lines;
}

export function renderCombosView(container, appState = {}, actions = {}) {
  if (!comboUiState.anchorDate) {
    comboUiState.anchorDate = todayYMD();
  }

  const profile = appState?.profile || null;
  const userRashi = profile?.natal?.grahas?.[1]?.rashi ?? -1;
  const userNak = profile?.natal?.grahas?.[1]?.nakshatra ?? -1;
  const userComboId = userRashi >= 0 && userNak >= 0 ? `${userRashi}-${userNak}` : null;

  const customRegion = profile?.birth
    ? {
        name: profile.birth.placeName,
        label: `${profile.birth.placeName} (UTC${profile.birth.tz >= 0 ? '+' : ''}${profile.birth.tz})`,
        lat: profile.birth.lat,
        lon: profile.birth.lon,
        tz: profile.birth.tz,
        ayanamsha: profile.settings?.ayanamsha || 'lahiri',
      }
    : null;

  const host = document.createElement('div');
  host.className = 'stack combo-shell';
  container.replaceChildren(host);

  function render() {
    const dark = isDarkTheme();
    const dimCols = getDimPalette(dark);
    const data = computeCollectiveMatrix({
      year: comboUiState.anchorDate.year,
      month: comboUiState.anchorDate.month,
      day: comboUiState.anchorDate.day,
      period: comboUiState.period,
      regionId: comboUiState.regionId,
      customRegion,
    });

    if (!comboUiState.selectedComboId || !data.combos.some((c) => c.id === comboUiState.selectedComboId)) {
      comboUiState.selectedComboId = data.careWatch[0]?.id || data.combos[0].id;
    }

    const selCombo = data.combos.find((c) => c.id === comboUiState.selectedComboId) || data.combos[0];
    const scoreOf = (c) => (comboUiState.dimFilter === 'composite' ? c.composite : c.dims[comboUiState.dimFilter]);
    const anchorIso = `${comboUiState.anchorDate.year}-${pad2(comboUiState.anchorDate.month)}-${pad2(comboUiState.anchorDate.day)}`;
    const periodLabel = formatPeriodBanner(comboUiState.anchorDate, comboUiState.period);

    const skyPills = data.anchorSky.grahas
      .map(
        (g) => `
        <span class="combo-sky-pill" title="${grahaName(g.i)} · ${rashiName(g.rashi)} ${Math.floor(g.degInRashi)}° · ${nakshatraName(g.nakshatra)} P${g.pada}">
          <span class="p-dot" style="background:${GRAHAS[g.i].color}"></span>
          <b>${grahaShort(g.i)}${g.retro && g.i < 7 ? '*' : ''}</b>
          <span>${rashiShort(g.rashi)}</span>
        </span>`,
      )
      .join('');

    const regionOptions = [
      ...REGIONAL_PRESETS.map(
        (r) => `<option value="${r.id}" ${comboUiState.regionId === r.id ? 'selected' : ''}>${r.label}</option>`,
      ),
      ...(customRegion
        ? [`<option value="custom" ${comboUiState.regionId === 'custom' ? 'selected' : ''}>★ ${customRegion.label}</option>`]
        : []),
    ].join('');

    const renderRadarList = (list, kind) =>
      list
        .map((c) => {
          const isSel = c.id === selCombo.id;
          const isUser = c.id === userComboId;
          const keyDasha = kind === 'care' ? c.careDashas[0] : c.peakDashas[0];
          const primaryTag = c.tags[0];
          return `
            <button type="button" class="combo-radar-item ${isSel ? 'active' : ''}" data-pick-combo="${c.id}">
              <div class="combo-radar-top">
                <div class="row" style="gap:5px;align-items:center">
                  <span style="font-size:13px">${RASHIS[c.rashi].glyph}</span>
                  <b>${rashiName(c.rashi)} · ${nakshatraName(c.nakshatra)}</b>
                  <span class="combo-pada-chip">${c.padaSpan}</span>
                  ${isUser ? `<span class="badge badge-gold">YOU</span>` : ''}
                </div>
                <span class="combo-score-num" style="color:${heatFg(c.composite)}">${c.composite}</span>
              </div>
              <div class="combo-radar-meta">
                ${primaryTag ? `<span class="badge badge-${primaryTag.tone}">${primaryTag.taraNum ? tarabalaName(primaryTag.taraNum) : primaryTag.label}</span>` : ''}
                <span>${kind === 'care' ? t('combo.protectDim') : t('combo.focusDim')}: <b>${dimName(kind === 'care' ? c.careDim : c.focusDim)}</b></span>
                <span>· ${t('term.dasha')}: <b>${grahaName(keyDasha.lord)}</b></span>
              </div>
            </button>`;
        })
        .join('');

    // Build Main Matrix Lens HTML
    let lensHtml = '';
    if (comboUiState.lens === 'rashi_nak') {
      const rows = Array.from({length: 12}, (_, r) => {
        const rd = data.rashiData[r];
        const bands = data.combos.filter((c) => c.rashi === r);
        const rTag = rd.tags[0];
        return `
          <div class="combo-rn-row">
            <div class="combo-rn-rashi">
              <div class="row" style="gap:5px;align-items:center">
                <span>${RASHIS[r].glyph}</span>
                <b>${rashiName(r)}</b>
              </div>
              <div class="combo-rn-rsub">
                ${rTag ? `<span class="combo-mini-dot tone-${rTag.tone}" title="${rTag.label}"></span><span>${rTag.label}</span>` : `<span>${grahaShort(4)} H${rd.guruH} · ${grahaShort(6)} H${rd.shaniH}</span>`}
              </div>
            </div>
            <div class="combo-rn-cells">
              ${bands
                .map((c) => {
                  const val = scoreOf(c);
                  const isSel = c.id === selCombo.id;
                  const isUser = c.id === userComboId;
                  const flag = c.chandrashtamaFrac > 0.01 ? '⚠8' : c.status === 'care' ? '!' : c.status === 'peak' ? '★' : '';
                  return `
                    <button
                      type="button"
                      class="combo-rn-cell ${isSel ? 'selected' : ''} ${isUser ? 'is-user' : ''}"
                      data-pick-combo="${c.id}"
                      style="background:${heatBg(val, dark)}"
                      title="${rashiName(c.rashi)} · ${nakshatraName(c.nakshatra)} (${c.padaSpan}) · ${val}/100 · ${t('combo.focusDim')}: ${dimName(c.focusDim)}"
                    >
                      <div class="combo-cell-head">
                        <span class="combo-cell-nak">${nakshatraName(c.nakshatra)}</span>
                        <b class="combo-cell-val" style="color:${heatFg(val)}">${val}</b>
                      </div>
                      <div class="combo-cell-foot">
                        <span>${c.padaSpan} · ${grahaShort(c.birthLord)}</span>
                        <span>${flag || dimName(c.focusDim).split(' ')[0]}</span>
                      </div>
                    </button>`;
                })
                .join('')}
            </div>
          </div>`;
      }).join('');

      lensHtml = `
        <div class="combo-dim-bar">
          <span class="combo-dim-lbl">${t('combo.colorBy')}:</span>
          ${[
            ['composite', t('daily.lifeScore')],
            ...DIM_KEYS.map((k) => [k, dimName(k)]),
          ]
            .map(
              ([k, lbl]) => `
            <button type="button" class="btn btn-sm ${comboUiState.dimFilter === k ? 'active' : ''}" data-dim-filter="${k}">${lbl}</button>`,
            )
            .join('')}
        </div>
        <div class="combo-rn-grid">${rows}</div>
      `;
    } else if (comboUiState.lens === 'rashi_dasha') {
      lensHtml = `
        <div class="table-wrap" tabindex="0" role="region" aria-label="12 Rashis by 9 Active Mahadashas Heatmap">
          <table class="combo-hm-table">
            <thead>
              <tr>
                <th>${t('term.rashi')} \\ ${t('term.mahadasha')}</th>
                ${GRAHAS.map((g) => `<th title="${grahaName(g.i)} ${t('term.mahadasha')}"><span class="p-dot" style="background:${g.color};margin-inline-end:3px"></span>${grahaShort(g.i)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${data.rashiData
                .map((rd) => {
                  const defaultBand = data.combos.find((c) => c.rashi === rd.rashi);
                  return `
                  <tr>
                    <th class="combo-hm-rashi">${RASHIS[rd.rashi].glyph} ${rashiName(rd.rashi)}</th>
                    ${rd.dashas
                      .map((d) => {
                        const isSel = selCombo.rashi === rd.rashi && comboUiState.selectedDashaLord === d.lord;
                        return `
                        <td>
                          <button
                            type="button"
                            class="combo-hm-cell ${isSel ? 'selected' : ''}"
                            data-pick-rashi-dasha="${defaultBand.id}|${d.lord}"
                            style="background:${heatBg(d.score, dark)};color:${heatFg(d.score)}"
                            title="${rashiName(rd.rashi)} × ${grahaName(d.lord)} ${t('term.mahadasha')} · H${d.lordHouse} · ${d.score}/100"
                          >
                            <b>${d.score}</b>
                            <span>H${d.lordHouse}</span>
                          </button>
                        </td>`;
                      })
                      .join('')}
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      // Lens 3: 27 Nakshatras × 5 Purushartha Dimensions Board
      lensHtml = `
        <div class="table-wrap" tabindex="0" role="region" aria-label="27 Nakshatras across 5 Life Dimensions">
          <table class="data-table stackable combo-nak-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${t('term.nakshatra')}</th>
                <th>${t('term.rashi')}</th>
                <th>${t('term.tarabala')}</th>
                ${DIM_KEYS.map((k) => `<th>${dimName(k).split('·')[0].trim()}</th>`).join('')}
                <th>${t('combo.focusDim')}</th>
              </tr>
            </thead>
            <tbody>
              ${data.nakshatraBoard
                .map((nb, idx) => {
                  const isSel = selCombo.nakshatra === nb.nakshatra;
                  return `
                  <tr class="${isSel ? 'selected' : ''}" data-pick-combo="${nb.primaryComboId}" style="cursor:pointer">
                    <th>${idx + 1}</th>
                    <td data-label="${t('term.nakshatra')}"><b>${nakshatraName(nb.nakshatra)}</b> <small style="color:var(--ink-mute)">(${grahaShort(nb.birthLord)})</small></td>
                    <td data-label="${t('term.rashi')}">${nb.rashis.map((r) => rashiShort(r)).join('/')}</td>
                    <td data-label="${t('term.tarabala')}">
                      <span class="badge ${nb.hasChandrashtama ? 'badge-accent' : nb.anchorTara.quality === 'good' ? 'badge-good' : 'badge-gold'}">
                        ${comboUiState.period === 'day' ? tarabalaName(nb.anchorTara.num) : `${nb.goodTaraPct}% ★`}
                      </span>
                    </td>
                    ${DIM_KEYS.map((k) => `<td data-label="${dimName(k)}"><b style="color:${heatFg(nb.dims[k])}">${nb.dims[k]}</b></td>`).join('')}
                    <td data-label="${t('combo.focusDim')}"><b>${dimName(nb.focusDim)}</b></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // Build Inspector Panel for Selected Combo
    const adviceLines = buildComboAdvice(selCombo, comboUiState.period, comboUiState.selectedDashaLord);

    host.innerHTML = `
      <!-- 1. COLLECTIVE COMMAND BAR: PERIOD + DATE + REGION + LIVE SKY -->
      <section class="card combo-cmd-card" aria-label="Collective Matrix Controls">
        <div class="combo-cmd-top">
          <div>
            <h2 class="card-title">${t('combo.title')}</h2>
            <div class="card-subtitle">${t('combo.sub')}</div>
          </div>

          <div class="row" style="gap:6px;align-items:center">
            <div class="combo-seg-group" role="group" aria-label="Analysis Period">
              ${[
                ['day', t('combo.day')],
                ['week', t('combo.week')],
                ['month', t('combo.month')],
                ['year', t('combo.year')],
              ]
                .map(
                  ([p, lbl]) => `
                <button type="button" class="combo-seg-btn ${comboUiState.period === p ? 'active' : ''}" data-combo-period="${p}">${lbl}</button>`,
                )
                .join('')}
            </div>

            <div class="row" style="gap:4px">
              <button type="button" class="btn btn-sm" data-combo-shift="-1" aria-label="Previous period">◀</button>
              <input id="comboDateInput" type="date" class="input combo-date-in" value="${anchorIso}" min="1900-01-01" max="2100-12-31"/>
              <button type="button" class="btn btn-sm" data-combo-shift="1" aria-label="Next period">▶</button>
              <button type="button" class="btn btn-sm" id="comboTodayBtn">${t('btn.today')}</button>
              ${
                appState?.astro?.cal
                  ? `<button type="button" class="btn btn-sm btn-subtle" id="comboSyncChronoBtn" title="Sync date to Chronometer">${t('combo.syncChrono')}</button>`
                  : ''
              }
            </div>
          </div>
        </div>

        <div class="combo-region-bar">
          <div class="row" style="gap:8px;align-items:center;flex:1;min-inline-size:240px">
            <label for="comboRegionSel" class="combo-region-lbl">${t('combo.region')}:</label>
            <select id="comboRegionSel" class="input combo-region-sel">${regionOptions}</select>
            <span class="badge badge-mute mono">☀ ${data.anchorSky.sunriseLocal} · ${data.region.ayanamsha.toUpperCase()} · ${data.region.lunarMode}</span>
          </div>
          <div class="combo-period-pill">
            <b>${periodLabel}</b> · ${pakshaName(data.anchorSky.paksha)} ${tithiName(data.anchorSky.tithiNum)} · ${grahaName(1)}: ${rashiName(data.anchorSky.moonRashi)} (${nakshatraName(data.anchorSky.moonNak)})
          </div>
        </div>

        <div class="combo-sky-strip" aria-label="Sidereal Planetary Transits at Local Sunrise">
          <span class="combo-sky-lbl">${t('combo.liveSky')}:</span>
          ${skyPills}
        </div>
      </section>

      <!-- 2. GLOBAL REGIONAL SUNRISE VARIATION COMPARISON -->
      <section class="card combo-region-card" aria-label="Regional Sunrise Panchanga Comparison">
        <div class="card-head" style="margin-bottom:8px">
          <div>
            <h3 class="card-title" style="font-size:13.5px">${t('combo.regionalShiftTitle')}</h3>
            <div class="card-subtitle">${data.hasRegionalShift ? t('combo.regionalShiftYes') : t('combo.regionalShiftSame')}</div>
          </div>
          <span class="badge ${data.hasRegionalShift ? 'badge-gold' : 'badge-good'}">${data.hasRegionalShift ? t('combo.shiftDetected') : t('combo.alignedGlobally')}</span>
        </div>
        <div class="combo-reg-grid">
          ${data.regionalComparison
            .map(
              (rc) => `
            <button type="button" class="combo-reg-tile ${comboUiState.regionId === rc.id ? 'active' : ''}" data-pick-region="${rc.id}">
              <div class="row" style="justify-content:space-between;gap:4px">
                <b>${rc.short}</b>
                <span class="mono" style="font-size:10px;color:var(--ink-mute)">☀ ${rc.sunriseLocal}</span>
              </div>
              <div style="font-size:11.5px;color:var(--ink-sec);margin-top:2px">${nakshatraName(rc.moonNak)} · ${tithiName(rc.tithiNum)}</div>
              <div style="font-size:10.5px;color:var(--accent);font-weight:700;margin-top:2px">⚠ ${t('term.chandrashtama')}: ${rashiName(rc.chandrashtamaRashi)}</div>
            </button>`,
            )
            .join('')}
        </div>
      </section>

      <!-- 3. DUAL COHORT RADAR: WHO NEEDS CARE VS PEAK TAILWIND WINDOWS -->
      <div class="grid-2">
        <section class="card combo-radar-care" aria-label="Cohorts Needing Extra Care">
          <div class="card-head" style="margin-bottom:8px">
            <div>
              <h3 class="card-title">${t('combo.careRadarTitle')}</h3>
              <div class="card-subtitle">${t('combo.careRadarSub')}</div>
            </div>
            <span class="badge badge-accent">${t('combo.careNeeded')}</span>
          </div>
          <div class="stack" style="gap:6px">${renderRadarList(data.careWatch.slice(0, 5), 'care')}</div>
        </section>

        <section class="card combo-radar-peak" aria-label="Cohorts With Peak Tailwinds">
          <div class="card-head" style="margin-bottom:8px">
            <div>
              <h3 class="card-title">${t('combo.peakRadarTitle')}</h3>
              <div class="card-subtitle">${t('combo.peakRadarSub')}</div>
            </div>
            <span class="badge badge-good">${t('combo.peakFlow')}</span>
          </div>
          <div class="stack" style="gap:6px">${renderRadarList(data.peakFlow.slice(0, 5), 'peak')}</div>
        </section>
      </div>

      <!-- 4. INTERACTIVE MULTI-LENS MATRIX + DEEP COMBO INSPECTOR -->
      <div class="combo-workspace">
        <section class="card combo-matrix-card" aria-label="Interactive Rashi, Nakshatra and Dasha Matrix">
          <div class="card-head" style="margin-bottom:10px">
            <div class="combo-seg-group" role="tablist" aria-label="Matrix Visualization Mode">
              <button type="button" role="tab" class="combo-seg-btn ${comboUiState.lens === 'rashi_nak' ? 'active' : ''}" data-combo-lens="rashi_nak" aria-selected="${comboUiState.lens === 'rashi_nak'}">${t('combo.lensRashiNak')}</button>
              <button type="button" role="tab" class="combo-seg-btn ${comboUiState.lens === 'rashi_dasha' ? 'active' : ''}" data-combo-lens="rashi_dasha" aria-selected="${comboUiState.lens === 'rashi_dasha'}">${t('combo.lensRashiDasha')}</button>
              <button type="button" role="tab" class="combo-seg-btn ${comboUiState.lens === 'nak_5d' ? 'active' : ''}" data-combo-lens="nak_5d" aria-selected="${comboUiState.lens === 'nak_5d'}">${t('combo.lensNak5d')}</button>
            </div>
            <div class="row" style="gap:6px;font-size:10.5px;color:var(--ink-mute)">
              <span><b style="color:var(--good)">■</b> 76+</span>
              <span><b style="color:var(--blue)">■</b> 67–75</span>
              <span><b style="color:var(--gold)">■</b> 47–55</span>
              <span><b style="color:var(--accent)">■</b> ≤46</span>
            </div>
          </div>
          ${lensHtml}
        </section>

        <!-- RIGHT STICKY INSPECTOR FOR SELECTED COMBO -->
        <aside class="card combo-inspector" aria-label="Selected Combination Deep Analysis">
          <div class="card-head" style="margin-bottom:8px">
            <div>
              <div class="row" style="gap:6px;align-items:center">
                <span style="font-size:17px">${RASHIS[selCombo.rashi].glyph}</span>
                <h3 style="font-size:16px;font-weight:800">${rashiName(selCombo.rashi)} × ${nakshatraName(selCombo.nakshatra)}</h3>
              </div>
              <div class="card-subtitle">${selCombo.padaSpan} · ${t('term.dasha')} Seed: <b>${grahaName(selCombo.birthLord)}</b> ${selCombo.id === userComboId ? '· ★ YOU' : ''}</div>
            </div>
            <div style="text-align:end">
              <div class="combo-big-score" style="color:${heatFg(selCombo.composite)}">${selCombo.composite}</div>
              ${statusBadge(selCombo.status)}
            </div>
          </div>

          <div class="row" style="gap:5px;margin-bottom:10px">
            ${selCombo.tags.map((tg) => `<span class="badge badge-${tg.tone}">${tg.taraNum ? tarabalaName(tg.taraNum) : tg.label}</span>`).join('')}
            <span class="badge badge-mute">${t('term.tarabala')}: ${comboUiState.period === 'day' ? `${tarabalaName(selCombo.anchorTara.num)} (${tarabalaBadge(selCombo.anchorTara.num)})` : `${selCombo.goodTaraPct}% ★`}</span>
          </div>

          <!-- 5 LIFE DIMENSIONS: FOCUS VS PROTECT -->
          <div class="combo-focus-split">
            <div class="combo-focus-box good">
              <span>${t('combo.focusDim').toUpperCase()}</span>
              <b>${dimName(selCombo.focusDim)} (${selCombo.dims[selCombo.focusDim]})</b>
            </div>
            <div class="combo-focus-box care">
              <span>${t('combo.protectDim').toUpperCase()}</span>
              <b>${dimName(selCombo.careDim)} (${selCombo.dims[selCombo.careDim]})</b>
            </div>
          </div>

          <div class="ck-gauges" style="margin:10px 0 12px">
            ${DIM_KEYS.map((k) => {
              const v = selCombo.dims[k];
              return `
              <div class="ck-gauge-row">
                <div class="ck-gauge-lbl"><span>${dimName(k)}</span><b>${v}</b></div>
                <div class="ck-gauge-bar"><div class="ck-gauge-fill" style="width:${v}%;background:${dimCols[k]}"></div></div>
              </div>`;
            }).join('')}
          </div>

          <!-- VIMSHOTTARI DASHA PATTERN LADDER FOR THIS RASHI × NAKSHATRA COMBO -->
          <div class="combo-dasha-box">
            <div class="row" style="justify-content:space-between;align-items:baseline;margin-bottom:6px">
              <span class="combo-sub-k">${t('combo.dashaPatternTitle')}</span>
              <span style="font-size:10px;color:var(--ink-mute)">${t('combo.dashaPatternSub')}</span>
            </div>
            <div class="combo-dasha-ladder">
              ${selCombo.dashaPattern
                .map((d) => {
                  const isAct = comboUiState.selectedDashaLord === d.lord;
                  return `
                  <button
                    type="button"
                    class="combo-dasha-chip ${isAct ? 'active' : ''}"
                    data-pick-dlord="${d.lord}"
                    style="background:${heatBg(d.score, dark)};border-color:${isAct ? 'var(--accent)' : 'var(--border)'}"
                    title="${grahaName(d.lord)} ${t('term.mahadasha')} (${d.years}y) · H${d.lordHouse} · ${d.score}/100"
                  >
                    <span class="row" style="gap:4px;align-items:center">
                      <span class="p-dot" style="background:${GRAHAS[d.lord].color}"></span>
                      <b>${grahaName(d.lord)}</b>
                    </span>
                    <span class="mono" style="font-size:11px;font-weight:800;color:${heatFg(d.score)}">${d.score} · H${d.lordHouse}</span>
                  </button>`;
                })
                .join('')}
            </div>
          </div>

          <!-- CONCRETE FOCUS & CARE NOTES -->
          <div style="margin-top:12px">
            <div class="combo-sub-k" style="margin-bottom:5px">${t('combo.guidanceTitle')}</div>
            <ul class="proof-list" style="margin:0">
              ${adviceLines.map((line) => `<li>${line}</li>`).join('')}
            </ul>
          </div>
        </aside>
      </div>
    `;
  }

  // Single delegated click & change listeners (never stacked!)
  host.addEventListener('click', (e) => {
    const pBtn = e.target.closest('[data-combo-period]')?.dataset.comboPeriod;
    if (pBtn) {
      comboUiState.period = pBtn;
      render();
      return;
    }

    const sh = e.target.closest('[data-combo-shift]')?.dataset.comboShift;
    if (sh) {
      comboUiState.anchorDate = shiftAnchorDate(comboUiState.anchorDate, comboUiState.period, Number(sh));
      render();
      return;
    }

    if (e.target.closest('#comboTodayBtn')) {
      comboUiState.anchorDate = todayYMD();
      render();
      return;
    }

    if (e.target.closest('#comboSyncChronoBtn') && appState?.astro?.cal) {
      const c = appState.astro.cal;
      comboUiState.anchorDate = {year: c.year, month: c.month, day: c.day};
      render();
      return;
    }

    const regPick = e.target.closest('[data-pick-region]')?.dataset.pickRegion;
    if (regPick) {
      comboUiState.regionId = regPick;
      render();
      return;
    }

    const lensPick = e.target.closest('[data-combo-lens]')?.dataset.comboLens;
    if (lensPick) {
      comboUiState.lens = lensPick;
      render();
      return;
    }

    const dimPick = e.target.closest('[data-dim-filter]')?.dataset.dimFilter;
    if (dimPick) {
      comboUiState.dimFilter = dimPick;
      render();
      return;
    }

    const comboPick = e.target.closest('[data-pick-combo]')?.dataset.pickCombo;
    if (comboPick) {
      comboUiState.selectedComboId = comboPick;
      comboUiState.selectedDashaLord = null;
      render();
      return;
    }

    const rdPick = e.target.closest('[data-pick-rashi-dasha]')?.dataset.pickRashiDasha;
    if (rdPick) {
      const [cid, lordStr] = rdPick.split('|');
      comboUiState.selectedComboId = cid;
      comboUiState.selectedDashaLord = Number(lordStr);
      render();
      return;
    }

    const dlord = e.target.closest('[data-pick-dlord]')?.dataset.pickDlord;
    if (dlord !== undefined) {
      const num = Number(dlord);
      comboUiState.selectedDashaLord = comboUiState.selectedDashaLord === num ? null : num;
      render();
    }
  });

  host.addEventListener('change', (e) => {
    if (e.target.id === 'comboRegionSel') {
      comboUiState.regionId = e.target.value;
      render();
    } else if (e.target.id === 'comboDateInput' && e.target.value) {
      const [y, m, d] = e.target.value.split('-').map(Number);
      if (y && m && d) {
        comboUiState.anchorDate = {year: y, month: m, day: d};
        render();
      }
    }
  });

  render();
  return {refresh: render};
}
