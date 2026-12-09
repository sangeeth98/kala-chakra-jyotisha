// View 6: Generic Collective Jyotisha Matrix (Rashi × Nakshatra × Active Dasha × Region)
// 100% individual-agnostic, full-screen population sky-weather observatory for any Day / Week / Month / Year.
// Includes:
//   1. Interactive 12-Rashi Collective Gochara SVG Sky Wheel
//   2. Global Regional Sunrise Variation Comparison
//   3. Dual Care & Peak Cohort Radars
//   4. 36 Rashi × Nakshatra Matrix (with 5-axis Purushartha micro-bars), 108 Rashi × Dasha Heatmap & 27-Star 5D Board
//   5. Sticky Deep Combo Inspector with 5-Axis Pentagon Radar SVG, Multi-Period Trajectory Curve SVG & Vimshottari Ladder

import {
  computeCollectiveMatrix,
  computeComboTrajectory,
  REGIONAL_PRESETS,
} from '../engine/collective-matrix.js';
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

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
}

// Visual 1: Interactive 12-Rashi Collective Gochara SVG Sky Wheel
function renderCollectiveSkyWheelSvg(data, selCombo, dark) {
  const cx = 160;
  const cy = 160;
  const rIn = 58;
  const rOut = 148;
  const moonR = data.anchorSky.moonRashi;
  const chandraR = (moonR + 5) % 12;
  const gridStroke = dark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)';
  const ringBg = dark ? 'rgba(15,23,42,0.84)' : 'rgba(248,250,252,0.95)';

  const wedges = Array.from({length: 12}, (_, r) => {
    const rd = data.rashiData[r];
    const isSel = r === selCombo.rashi;
    const isChandra = r === chandraR;
    const d0 = -90 + r * 30;
    const d1 = d0 + 30;
    const dMid = d0 + 15;

    const [ox0, oy0] = polar(cx, cy, rOut, d0);
    const [ox1, oy1] = polar(cx, cy, rOut, d1);
    const [ix1, iy1] = polar(cx, cy, rIn, d1);
    const [ix0, iy0] = polar(cx, cy, rIn, d0);
    const pathD = [
      `M ${ox0.toFixed(1)} ${oy0.toFixed(1)}`,
      `A ${rOut} ${rOut} 0 0 1 ${ox1.toFixed(1)} ${oy1.toFixed(1)}`,
      `L ${ix1.toFixed(1)} ${iy1.toFixed(1)}`,
      `A ${rIn} ${rIn} 0 0 0 ${ix0.toFixed(1)} ${iy0.toFixed(1)}`,
      'Z',
    ].join(' ');

    const [ax, ay] = polar(cx, cy, 124, dMid);

    // Transiting planets currently residing in this Rashi (cleanly separated inside the inner band)
    const inSign = data.anchorSky.grahas.filter((g) => g.rashi === r);
    const pMarks = inSign
      .map((g, idx) => {
        const count = inSign.length;
        const spread = count === 1 ? 0 : count === 2 ? (idx === 0 ? -7.5 : 7.5) : (idx - (count - 1) / 2) * 8.4;
        const radP = count >= 3 ? (idx % 2 === 0 ? 72 : 89) : 80;
        const [px, py] = polar(cx, cy, radP, dMid + spread);
        return `
          <g class="combo-wheel-planet">
            <title>${grahaName(g.i)}${g.retro && g.i < 7 ? ' (R)' : ''} · ${rashiName(r)} ${Math.floor(g.degInRashi)}° · ${nakshatraName(g.nakshatra)}</title>
            <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="${GRAHAS[g.i].color}" stroke="${dark ? '#0b1120' : '#ffffff'}" stroke-width="1"/>
            <text x="${px.toFixed(1)}" y="${(py + 8.4).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="800" fill="var(--ink-sec)">${grahaShort(g.i)}</text>
          </g>`;
      })
      .join('');

    // Subtle accent outer arc for active sign, coral inner dashed arc for Chandrashtama
    let extraArc = '';
    if (isSel) {
      const [ax0, ay0] = polar(cx, cy, rOut + 4, d0 + 1.5);
      const [ax1, ay1] = polar(cx, cy, rOut + 4, d1 - 1.5);
      extraArc += `<path d="M ${ax0.toFixed(1)} ${ay0.toFixed(1)} A ${rOut + 4} ${rOut + 4} 0 0 1 ${ax1.toFixed(1)} ${ay1.toFixed(1)}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>`;
    }
    if (isChandra) {
      const [cx0, cy0] = polar(cx, cy, rIn + 3.2, d0 + 2);
      const [cx1, cy1] = polar(cx, cy, rIn + 3.2, d1 - 2);
      extraArc += `<path d="M ${cx0.toFixed(1)} ${cy0.toFixed(1)} A ${rIn + 3.2} ${rIn + 3.2} 0 0 1 ${cx1.toFixed(1)} ${cy1.toFixed(1)}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="3 2.5"/>`;
    }

    return `
      <g class="combo-wheel-wedge ${isSel ? 'active' : ''}" data-pick-rashi="${r}" role="button" tabindex="0" aria-label="${rashiName(r)} — ${rd.score}/100">
        <title>${rashiName(r)} · ${rd.score}/100 · ${grahaShort(4)} H${rd.guruH} · ${grahaShort(6)} H${rd.shaniH}${isChandra ? ` · ⚠ ${t('term.chandrashtama')}` : ''}</title>
        <path d="${pathD}" fill="${heatBg(rd.score, dark)}" stroke="${isSel ? 'var(--accent)' : gridStroke}" stroke-width="${isSel ? 2.2 : 1}"/>
        ${extraArc}
        <text x="${ax.toFixed(1)}" y="${(ay - 3.2).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="800" fill="var(--ink)">${RASHIS[r].glyph} ${rashiShort(r)}</text>
        <text x="${ax.toFixed(1)}" y="${(ay + 8.6).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" font-family="JetBrains Mono, monospace" fill="${heatFg(rd.score)}">${rd.score}</text>
        ${pMarks}
      </g>`;
  }).join('');

  return `
    <svg class="combo-wheel-svg" viewBox="0 0 320 320" role="img" aria-label="${t('combo.skyWheelTitle')}">
      <circle cx="${cx}" cy="${cy}" r="${rOut + 8}" fill="none" stroke="${gridStroke}" stroke-dasharray="2 4"/>
      ${wedges}
      <circle cx="${cx}" cy="${cy}" r="${rIn - 3}" fill="${ringBg}" stroke="var(--border-strong)" stroke-width="1.2"/>
      <text x="${cx}" y="${cy - 18}" text-anchor="middle" font-size="8.6" font-weight="800" fill="var(--ink-mute)" letter-spacing="0.06em">${grahaShort(1)} · ${rashiShort(moonR)}</text>
      <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="11" font-weight="800" fill="var(--ink)">${nakshatraName(data.anchorSky.moonNak)}</text>
      <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="8.8" font-weight="700" fill="var(--ink-sec)">${tithiName(data.anchorSky.tithiNum)}</text>
      <text x="${cx}" y="${cy + 27}" text-anchor="middle" font-size="9.2" font-weight="800" fill="var(--accent)">⚠8 ${rashiShort(chandraR)}</text>
    </svg>`;
}

// Visual 2: 5-Axis Purushartha Pentagon Radar SVG
function renderDimensionRadarSvg(dims, dark, dimCols) {
  const cx = 92;
  const cy = 90;
  const R = 50;
  const gridStroke = dark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)';
  const polyFill = dark ? 'rgba(56, 189, 248, 0.24)' : 'rgba(2, 132, 199, 0.16)';

  const rings = [0.33, 0.66, 1.0]
    .map((frac) => {
      const pts = DIM_KEYS.map((_, i) => polar(cx, cy, R * frac, -90 + i * 72).map((n) => n.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="${gridStroke}" stroke-width="1"/>`;
    })
    .join('');

  const spokes = DIM_KEYS.map((_, i) => {
    const [x, y] = polar(cx, cy, R, -90 + i * 72);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${gridStroke}" stroke-width="1"/>`;
  }).join('');

  const dataPts = DIM_KEYS.map((k, i) => {
    const v = Math.max(12, Math.min(100, dims[k] || 50));
    return polar(cx, cy, (R * v) / 100, -90 + i * 72);
  });
  const polyStr = dataPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  const vertices = DIM_KEYS.map((k, i) => {
    const [vx, vy] = dataPts[i];
    const deg = -90 + i * 72;
    const [lx, ly] = polar(cx, cy, R + 16, deg);
    const shortLbl = dimName(k).split('·')[0].trim();
    const anchor = i === 0 ? 'middle' : i === 1 || i === 2 ? 'start' : 'end';
    const dx = i === 0 ? 0 : i === 1 || i === 2 ? -4 : 4;
    const dy = i === 0 ? -2 : i === 2 || i === 3 ? 6 : 3;
    return `
      <circle cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="3.6" fill="${dimCols[k]}" stroke="${dark ? '#0b1120' : '#ffffff'}" stroke-width="1.2">
        <title>${dimName(k)}: ${dims[k]}/100</title>
      </circle>
      <text x="${(lx + dx).toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}" font-size="8.8" font-weight="700" fill="var(--ink-sec)">${shortLbl}</text>`;
  }).join('');

  return `
    <svg class="combo-radar-svg" viewBox="0 0 184 172" role="img" aria-label="${t('combo.radarTitle')}">
      ${rings}
      ${spokes}
      <polygon points="${polyStr}" fill="${polyFill}" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round"/>
      ${vertices}
    </svg>`;
}

// Visual 3: Multi-Period Trajectory Sparkline SVG
function renderTrajectorySvg(pts, period, dark) {
  if (!pts || !pts.length) return '';
  const W = 360;
  const H = 112;
  const padL = 28;
  const padR = 14;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yOf = (score) => padT + ((100 - Math.max(15, Math.min(100, score))) / 85) * plotH;
  const xOf = (i) => padL + (pts.length <= 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW);

  const coords = pts.map((p, i) => [xOf(i), yOf(p.score)]);
  const lineStr = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaStr = `${padL},${padT + plotH} ${lineStr} ${coords[coords.length - 1][0].toFixed(1)},${padT + plotH}`;

  const y75 = yOf(75).toFixed(1);
  const y50 = yOf(50).toFixed(1);
  const areaFill = dark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(2, 132, 199, 0.10)';
  const gridCol = dark ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.12)';

  const labelStep = period === 'month' ? 3 : period === 'year' ? 2 : 1;

  const dotsAndLabels = pts
    .map((p, i) => {
      const [x, y] = coords[i];
      const dotCol = p.chandrashtama
        ? 'var(--accent)'
        : p.score >= 76
          ? 'var(--good)'
          : p.score <= 48
            ? 'var(--gold)'
            : 'var(--blue)';
      const showLbl = i % labelStep === 0 || i === pts.length - 1;
      return `
        ${p.chandrashtama ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="none" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="2 2"/>` : ''}
        ${p.isAnchor ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="none" stroke="var(--ink)" stroke-width="1.3"/>` : ''}
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${p.chandrashtama ? 4 : 3.3}" fill="${dotCol}" stroke="${dark ? '#0b1120' : '#ffffff'}" stroke-width="1">
          <title>${p.label}: ${p.score}/100 · ${tarabalaName(p.taraNum)}${p.chandrashtama ? ` · ⚠ ${t('term.chandrashtama')}` : ''}</title>
        </circle>
        ${showLbl ? `<text x="${x.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="8.5" font-weight="${p.isAnchor ? '800' : '600'}" fill="${p.isAnchor ? 'var(--ink)' : 'var(--ink-mute)'}">${p.label}</text>` : ''}`;
    })
    .join('');

  return `
    <svg class="combo-traj-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('combo.trendTitle')}">
      <line x1="${padL}" y1="${y75}" x2="${W - padR}" y2="${y75}" stroke="var(--good)" stroke-opacity="0.38" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${y50}" x2="${W - padR}" y2="${y50}" stroke="var(--accent)" stroke-opacity="0.38" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="${gridCol}"/>
      <text x="${padL - 5}" y="${Number(y75) + 3}" text-anchor="end" font-size="8" font-family="JetBrains Mono, monospace" fill="var(--good)">75</text>
      <text x="${padL - 5}" y="${Number(y50) + 3}" text-anchor="end" font-size="8" font-family="JetBrains Mono, monospace" fill="var(--accent)">50</text>
      <polygon points="${areaStr}" fill="${areaFill}"/>
      <polyline points="${lineStr}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      ${dotsAndLabels}
    </svg>`;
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

export function renderCombosView(container) {
  if (!comboUiState.anchorDate) {
    comboUiState.anchorDate = todayYMD();
  }

  const host = document.createElement('div');
  host.className = 'stack combo-shell';
  container.replaceChildren(host);

  let latestData = null;

  function render() {
    const dark = isDarkTheme();
    const dimCols = getDimPalette(dark);
    const data = computeCollectiveMatrix({
      year: comboUiState.anchorDate.year,
      month: comboUiState.anchorDate.month,
      day: comboUiState.anchorDate.day,
      period: comboUiState.period,
      regionId: comboUiState.regionId,
    });
    latestData = data;

    if (!comboUiState.selectedComboId || !data.combos.some((c) => c.id === comboUiState.selectedComboId)) {
      comboUiState.selectedComboId = data.careWatch[0]?.id || data.combos[0].id;
    }

    const selCombo = data.combos.find((c) => c.id === comboUiState.selectedComboId) || data.combos[0];
    const scoreOf = (c) => (comboUiState.dimFilter === 'composite' ? c.composite : c.dims[comboUiState.dimFilter]);
    const anchorIso = `${comboUiState.anchorDate.year}-${pad2(comboUiState.anchorDate.month)}-${pad2(comboUiState.anchorDate.day)}`;
    const periodLabel = formatPeriodBanner(comboUiState.anchorDate, comboUiState.period);

    const trajPts = computeComboTrajectory({
      rashi: selCombo.rashi,
      nakshatra: selCombo.nakshatra,
      anchorDate: comboUiState.anchorDate,
      period: comboUiState.period,
      region: data.region,
    });
    const trajPeak = trajPts.reduce((best, p) => (p.score > best.score ? p : best), trajPts[0]);
    const trajChandra = trajPts.filter((p) => p.chandrashtama);
    const trendSubKey =
      comboUiState.period === 'year'
        ? 'combo.trendYearSub'
        : comboUiState.period === 'month'
          ? 'combo.trendMonthSub'
          : 'combo.trendDaySub';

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

    const regionOptions = REGIONAL_PRESETS.map(
      (r) => `<option value="${r.id}" ${comboUiState.regionId === r.id ? 'selected' : ''}>${r.label}</option>`,
    ).join('');

    const renderRadarList = (list, kind) =>
      list
        .map((c) => {
          const isSel = c.id === selCombo.id;
          const keyDasha = kind === 'care' ? c.careDashas[0] : c.peakDashas[0];
          const primaryTag = c.tags[0];
          return `
            <button type="button" class="combo-radar-item ${isSel ? 'active' : ''}" data-pick-combo="${c.id}">
              <div class="combo-radar-top">
                <div class="row" style="gap:5px;align-items:center">
                  <span style="font-size:13px">${RASHIS[c.rashi].glyph}</span>
                  <b>${rashiName(c.rashi)} · ${nakshatraName(c.nakshatra)}</b>
                  <span class="combo-pada-chip">${c.padaSpan}</span>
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
        const isSelRashi = selCombo.rashi === r;
        return `
          <div class="combo-rn-row ${isSelRashi ? 'rashi-active' : ''}">
            <button type="button" class="combo-rn-rashi" data-pick-rashi="${r}" title="${rashiName(r)} · ${rd.score}/100">
              <div class="row" style="gap:5px;align-items:center;justify-content:space-between;width:100%">
                <span class="row" style="gap:4px;align-items:center"><span>${RASHIS[r].glyph}</span><b>${rashiName(r)}</b></span>
                <span class="mono" style="font-size:11px;font-weight:800;color:${heatFg(rd.score)}">${rd.score}</span>
              </div>
              <div class="combo-rn-rsub">
                ${rTag ? `<span class="combo-mini-dot tone-${rTag.tone}" title="${rTag.label}"></span><span>${rTag.label}</span>` : `<span>${grahaShort(4)} H${rd.guruH} · ${grahaShort(6)} H${rd.shaniH}</span>`}
              </div>
            </button>
            <div class="combo-rn-cells">
              ${bands
                .map((c) => {
                  const val = scoreOf(c);
                  const isSel = c.id === selCombo.id;
                  const flag = c.chandrashtamaFrac > 0.01 ? '⚠8' : c.status === 'care' ? '!' : c.status === 'peak' ? '★' : '';
                  const dimTip = DIM_KEYS.map((k) => `${dimName(k).split('·')[0].trim()} ${c.dims[k]}`).join(' · ');
                  return `
                    <button
                      type="button"
                      class="combo-rn-cell ${isSel ? 'selected' : ''}"
                      data-pick-combo="${c.id}"
                      style="background:${heatBg(val, dark)}"
                      title="${rashiName(c.rashi)} · ${nakshatraName(c.nakshatra)} (${c.padaSpan}) · ${val}/100 · ${dimTip}"
                    >
                      <div class="combo-cell-head">
                        <span class="combo-cell-nak">${nakshatraName(c.nakshatra)}</span>
                        <b class="combo-cell-val" style="color:${heatFg(val)}">${val}</b>
                      </div>
                      <div class="combo-cell-foot">
                        <span>${c.padaSpan} · ${grahaShort(c.birthLord)}</span>
                        <span>${flag || dimName(c.focusDim).split(' ')[0]}</span>
                      </div>
                      <div class="combo-microbars" aria-hidden="true">
                        ${DIM_KEYS.map((k) => `<span class="combo-mb-track"><span class="combo-mb-fill" style="width:${c.dims[k]}%;background:${dimCols[k]}"></span></span>`).join('')}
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

    const adviceLines = buildComboAdvice(selCombo, comboUiState.period, comboUiState.selectedDashaLord);

    host.innerHTML = `
      <!-- 1. COLLECTIVE COMMAND BAR: PERIOD + DATE + REGION + LIVE SKY -->
      <section class="card combo-cmd-card" aria-label="Collective Matrix Controls">
        <div class="combo-cmd-top">
          <div>
            <h1 class="card-title" style="font-size:16.5px">${t('combo.title')}</h1>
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

      <!-- 2. FULL-SCREEN 3-COLUMN OVERVIEW: CARE RADAR | 12-RASHI SKY WHEEL | PEAK RADAR -->
      <div class="combo-overview-grid">
        <section class="card combo-radar-care" aria-label="Cohorts Needing Extra Care">
          <div class="card-head" style="margin-bottom:8px">
            <div>
              <h2 class="card-title">${t('combo.careRadarTitle')}</h2>
              <div class="card-subtitle">${t('combo.careRadarSub')}</div>
            </div>
            <span class="badge badge-accent">${t('combo.careNeeded')}</span>
          </div>
          <div class="stack" style="gap:6px">${renderRadarList(data.careWatch.slice(0, 5), 'care')}</div>
        </section>

        <section class="card combo-wheel-card" aria-label="Interactive 12-Rashi Collective Gochara Sky Wheel">
          <div class="card-head" style="margin-bottom:4px">
            <div>
              <h2 class="card-title" style="font-size:13.5px">${t('combo.skyWheelTitle')}</h2>
              <div class="card-subtitle">${t('combo.skyWheelSub')}</div>
            </div>
          </div>
          <div class="combo-wheel-wrap">${renderCollectiveSkyWheelSvg(data, selCombo, dark)}</div>
        </section>

        <section class="card combo-radar-peak" aria-label="Cohorts With Peak Tailwinds">
          <div class="card-head" style="margin-bottom:8px">
            <div>
              <h2 class="card-title">${t('combo.peakRadarTitle')}</h2>
              <div class="card-subtitle">${t('combo.peakRadarSub')}</div>
            </div>
            <span class="badge badge-good">${t('combo.peakFlow')}</span>
          </div>
          <div class="stack" style="gap:6px">${renderRadarList(data.peakFlow.slice(0, 5), 'peak')}</div>
        </section>
      </div>

      <!-- 3. INTERACTIVE FULL-SCREEN MATRIX + DEEP COMBO INSPECTOR -->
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
                <span style="font-size:18px">${RASHIS[selCombo.rashi].glyph}</span>
                <h2 style="font-size:16.5px;font-weight:800">${rashiName(selCombo.rashi)} × ${nakshatraName(selCombo.nakshatra)}</h2>
              </div>
              <div class="card-subtitle">${selCombo.padaSpan} · ${t('term.dasha')} Seed: <b>${grahaName(selCombo.birthLord)}</b></div>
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

          <!-- 5-AXIS PENTAGON RADAR + NUMERIC GAUGES -->
          <div class="combo-dims-visual">
            <div class="combo-radar-box">${renderDimensionRadarSvg(selCombo.dims, dark, dimCols)}</div>
            <div class="ck-gauges" style="flex:1;min-inline-size:160px">
              ${DIM_KEYS.map((k) => {
                const v = selCombo.dims[k];
                return `
                <div class="ck-gauge-row">
                  <div class="ck-gauge-lbl"><span>${dimName(k)}</span><b>${v}</b></div>
                  <div class="ck-gauge-bar"><div class="ck-gauge-fill" style="width:${v}%;background:${dimCols[k]}"></div></div>
                </div>`;
              }).join('')}
            </div>
          </div>

          <!-- PERIOD TRAJECTORY SPARKLINE SVG -->
          <div class="combo-traj-box">
            <div class="row" style="justify-content:space-between;align-items:baseline;gap:6px;margin-bottom:4px">
              <span class="combo-sub-k">${t('combo.trendTitle')}</span>
              <span class="row" style="gap:4px">
                ${trajPeak ? `<span class="badge badge-good">★ ${trajPeak.label} (${trajPeak.score})</span>` : ''}
                ${trajChandra.length ? `<span class="badge badge-accent">⚠8 ${trajChandra.map((x) => x.label).slice(0, 2).join(', ')}</span>` : ''}
              </span>
            </div>
            <div style="font-size:10.5px;color:var(--ink-mute);margin-bottom:4px">${t(trendSubKey)}</div>
            ${renderTrajectorySvg(trajPts, comboUiState.period, dark)}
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

      <!-- 4. GLOBAL REGIONAL SUNRISE VARIATION COMPARISON -->
      <section class="card combo-region-card" aria-label="Regional Sunrise Panchanga Comparison">
        <div class="card-head" style="margin-bottom:8px">
          <div>
            <h2 class="card-title" style="font-size:13.5px">${t('combo.regionalShiftTitle')}</h2>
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
    `;
  }

  function pickRashiBand(rIdx) {
    if (!latestData) return;
    const bands = latestData.combos.filter((c) => c.rashi === rIdx);
    if (!bands.length) return;
    const curPos = bands.findIndex((c) => c.id === comboUiState.selectedComboId);
    const nextBand = curPos >= 0 ? bands[(curPos + 1) % bands.length] : bands[0];
    comboUiState.selectedComboId = nextBand.id;
    comboUiState.selectedDashaLord = null;
    render();
  }

  // Single delegated click, keyboard & change listeners (never stacked!)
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

    const rashiPick = e.target.closest('[data-pick-rashi]')?.dataset.pickRashi;
    if (rashiPick !== undefined) {
      pickRashiBand(Number(rashiPick));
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

  host.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const w = e.target.closest('[data-pick-rashi]');
      if (w) {
        e.preventDefault();
        pickRashiBand(Number(w.dataset.pickRashi));
      }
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
