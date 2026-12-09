// Theme-Aware Retina SVG Kala-Chakra Celestial Wheel (Mobile & Reader Observatory View)

import {D2R, mod, NAKSHATRAS, RASHIS} from '../engine/ephemeris.js';
import {bhavaShort, grahaName, grahaPair, grahaShort, nakshatraName, nakshatraShort, rashiName, rashiShort, t} from '../i18n/index.js';
import {getChartPalette, isDarkTheme, planetInk} from './theme.js';

function spreadAngles(items, minGapDeg = 13.5) {
  const sorted = items.map((it) => ({...it, drawLon: it.lon})).sort((a, b) => a.drawLon - b.drawLon);
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      const b = sorted[(i + 1) % sorted.length];
      const diff = mod(b.drawLon - a.drawLon, 360);
      if (diff < minGapDeg) {
        const push = (minGapDeg - diff) / 2;
        a.drawLon = mod(a.drawLon - push, 360);
        b.drawLon = mod(b.drawLon + push, 360);
      }
    }
  }
  return sorted;
}

export function renderKalaChakraWheel(svgEl, state, opts = {}) {
  const dark = isDarkTheme();
  const pal = getChartPalette(dark);
  const {natal, transit, activeDasha} = state;
  const tracked = opts.tracked ?? 4;
  const showNatal = opts.showNatal !== false;
  const showTransit = opts.showTransit !== false;
  const showDrishti = opts.showDrishti !== false;
  const showBindus = opts.showBindus !== false;
  const showNakshatras = opts.showNakshatras !== false;
  const alignLagnaEast = opts.alignLagnaEast !== false;

  const CX = 280;
  const CY = 280;
  const baseOffset = alignLagnaEast ? 180 + natal.lagna.lon : -90;
  const lonToXY = (lonDeg, r) => {
    const rad = (baseOffset - lonDeg) * D2R;
    return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
  };
  const arcSeg = (rIn, rOut, lon0, lon1) => {
    const [x0, y0] = lonToXY(lon0, rOut);
    const [x1, y1] = lonToXY(lon1, rOut);
    const [x2, y2] = lonToXY(lon1, rIn);
    const [x3, y3] = lonToXY(lon0, rIn);
    return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${rOut} ${rOut} 0 0 0 ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} A ${rIn} ${rIn} 0 0 1 ${x3.toFixed(1)} ${y3.toFixed(1)} Z`;
  };

  let h = `
    <defs>
      <radialGradient id="dialBg" cx="50%" cy="50%" r="52%">
        <stop offset="0%" stop-color="${dark ? '#141c2e' : '#fffdf9'}"/>
        <stop offset="78%" stop-color="${dark ? '#0f1626' : '#f6f2e8'}"/>
        <stop offset="100%" stop-color="${dark ? '#0b101d' : '#ece6d8'}"/>
      </radialGradient>
    </defs>
    <circle cx="${CX}" cy="${CY}" r="266" fill="url(#dialBg)" stroke="${pal.lineStrong}" stroke-width="1.4"/>
  `;

  if (showNakshatras) {
    const birthNak = natal.grahas[1].nakshatra;
    const currNak = transit.grahas[1].nakshatra;
    for (let i = 0; i < 27; i++) {
      const a0 = i * (360 / 27);
      const a1 = (i + 1) * (360 / 27);
      const fill =
        i === birthNak ? (dark ? 'rgba(251,146,60,0.28)' : 'rgba(200,62,29,0.22)')
        : i === currNak ? (dark ? 'rgba(34,211,238,0.26)' : 'rgba(2,132,199,0.20)')
        : i % 2 === 0 ? (dark ? 'rgba(148,163,184,0.06)' : 'rgba(180,150,96,0.09)')
        : 'transparent';
      h += `<path d="${arcSeg(238, 262, a0, a1)}" fill="${fill}" stroke="${pal.line}" stroke-width="0.65"><title>${t('term.nakshatra')} ${i + 1}: ${nakshatraName(i)} (${grahaName(NAKSHATRAS[i].lord)})</title></path>`;
      const [tx, ty] = lonToXY((a0 + a1) / 2, 250);
      const tCol = i === birthNak ? pal.accent : i === currNak ? (dark ? '#22d3ee' : '#0284c7') : pal.inkMute;
      h += `<text x="${tx.toFixed(1)}" y="${(ty + 2.8).toFixed(1)}" text-anchor="middle" font-size="6.6" font-weight="${i === birthNak || i === currNak ? '800' : '600'}" fill="${tCol}">${nakshatraShort(i)}</text>`;
    }
  }

  const trackedG = transit.grahas[tracked];
  for (let r = 0; r < 12; r++) {
    const a0 = r * 30;
    const a1 = (r + 1) * 30;
    const hNum = mod(r - natal.lagna.rashi, 12) + 1;
    const isLagnaR = r === natal.lagna.rashi;
    const isTrackedR = r === trackedG.rashi;
    const bindus = natal.bindusByRashi[r];

    const segFill = isTrackedR
      ? (dark ? 'rgba(251,146,60,0.18)' : 'rgba(200,62,29,0.12)')
      : isLagnaR
      ? (dark ? 'rgba(245,158,11,0.15)' : 'rgba(180,83,9,0.10)')
      : r % 2 === 0
      ? (dark ? 'rgba(148,163,184,0.05)' : 'rgba(22,24,29,0.03)')
      : pal.bg;
    h += `<path d="${arcSeg(196, 238, a0, a1)}" fill="${segFill}" stroke="${pal.line}" stroke-width="1"><title>${rashiName(r)} · H${hNum} (${bhavaShort(hNum)}) · ${bindus} ${t('term.bindus')}</title></path>`;

    if (showBindus) {
      const bRatio = Math.min(1, Math.max(0.18, (bindus - 16) / 24));
      const bCol = bindus >= 30 ? '#10b981' : bindus >= 26 ? '#f59e0b' : '#64748b';
      h += `<path d="${arcSeg(238 - bRatio * 6.5, 238, a0 + 2, a1 - 2)}" fill="${bCol}" opacity="0.72"/>`;
    }

    const [rx, ry] = lonToXY(a0 + 15, 213);
    h += `<text x="${rx.toFixed(1)}" y="${(ry - 2.5).toFixed(1)}" text-anchor="middle" font-size="9.0" font-weight="800" fill="${isLagnaR ? pal.accent : pal.ink}">${RASHIS[r].glyph} ${rashiShort(r)}</text>`;
    h += `<text x="${rx.toFixed(1)}" y="${(ry + 7.5).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="700" fill="${pal.inkMute}">H${hNum}${showBindus ? ` · ${bindus}b` : ''}</text>`;

    const [sx, sy] = lonToXY(a0, 196);
    const [ex, ey] = lonToXY(a0, 72);
    h += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${pal.grid}" stroke-width="0.7" stroke-dasharray="2 3"/>`;
  }

  h += `<circle cx="${CX}" cy="${CY}" r="160" fill="none" stroke="${pal.line}" stroke-width="1.1"/>`;
  h += `<circle cx="${CX}" cy="${CY}" r="134" fill="none" stroke="${pal.grid}" stroke-width="0.8" stroke-dasharray="3 3"/>`;
  h += `<circle cx="${CX}" cy="${CY}" r="108" fill="none" stroke="${pal.line}" stroke-width="1"/>`;

  const [ax1, ay1] = lonToXY(natal.lagna.lon, 238);
  const [ax2, ay2] = lonToXY(natal.lagna.lon, 186);
  const [axOpp, ayOpp] = lonToXY(mod(natal.lagna.lon + 180, 360), 196);
  h += `<line x1="${ax2.toFixed(1)}" y1="${ay2.toFixed(1)}" x2="${axOpp.toFixed(1)}" y2="${ayOpp.toFixed(1)}" stroke="${pal.accent}" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="4 4"/>`;
  h += `<line x1="${ax1.toFixed(1)}" y1="${ay1.toFixed(1)}" x2="${ax2.toFixed(1)}" y2="${ay2.toFixed(1)}" stroke="${pal.accent}" stroke-width="3.2" stroke-linecap="round"/>`;
  const [alx, aly] = lonToXY(natal.lagna.lon, 270);
  h += `<rect x="${(alx - 24).toFixed(1)}" y="${(aly - 8).toFixed(1)}" width="48" height="15" rx="7.5" fill="${pal.accent}"/>`;
  h += `<text x="${alx.toFixed(1)}" y="${(aly + 2.5).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="800" fill="#fff">${t('term.lagna').toUpperCase()}</text>`;

  if (showDrishti) {
    const srcG = showTransit ? transit.grahas[tracked] : natal.grahas[tracked];
    const [fx, fy] = lonToXY(srcG.lon, showTransit ? 160 : 108);
    const col = planetInk(srcG.color, dark);
    for (const rIdx of srcG.aspectedRashis) {
      const targetLon = rIdx * 30 + 15;
      const [tx, ty] = lonToXY(targetLon, 194);
      const qx = CX + (fx + tx - 2 * CX) * 0.22;
      const qy = CY + (fy + ty - 2 * CY) * 0.22;
      h += `<path d="M ${fx.toFixed(1)} ${fy.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.65"/>`;
      h += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="3.2" fill="${col}" opacity="0.88"/>`;
    }
  }

  const nodeSrc = showTransit ? transit : natal;
  const [rnx, rny] = lonToXY(nodeSrc.grahas[7].lon, showTransit ? 160 : 108);
  const [knx, kny] = lonToXY(nodeSrc.grahas[8].lon, showTransit ? 160 : 108);
  h += `<line x1="${rnx.toFixed(1)}" y1="${rny.toFixed(1)}" x2="${knx.toFixed(1)}" y2="${kny.toFixed(1)}" stroke="${dark ? '#c084fc' : '#7c3aed'}" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.45"/>`;

  if (showNatal) {
    const natalPts = spreadAngles(natal.grahas, 14);
    for (const p of natalPts) {
      const [x, y] = lonToXY(p.drawLon, 108);
      const [tx, ty] = lonToXY(p.lon, 128);
      const isSel = p.i === tracked;
      const ink = planetInk(p.color, dark);
      h += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${ink}" stroke-width="0.9" opacity="0.45"/>`;
      h += `<g data-wheel-graha="${p.i}" style="cursor:pointer"><title>${t('term.natal')} ${grahaPair(p.i)} · ${rashiName(p.rashi)} ${p.degFormatted} (H${p.house})</title>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isSel ? 12.5 : 10.5}" fill="${pal.bg}" stroke="${ink}" stroke-width="${isSel ? 2.6 : 1.7}"/>
        <text x="${x.toFixed(1)}" y="${(y + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" fill="${ink}">${grahaShort(p.i)}</text>
      </g>`;
    }
  }

  if (showTransit) {
    const trPts = spreadAngles(transit.grahas, 13.5);
    for (const p of trPts) {
      const [x, y] = lonToXY(p.drawLon, 160);
      const [tx, ty] = lonToXY(p.lon, 195);
      const isSel = p.i === tracked;
      h += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${p.color}" stroke-width="${isSel ? 1.8 : 0.9}" opacity="${isSel ? 0.85 : 0.45}"/>`;
      h += `<g data-wheel-graha="${p.i}" style="cursor:pointer"><title>${t('term.transit')} ${grahaPair(p.i)} · ${rashiName(p.rashi)} ${p.degFormatted} (H${p.house})</title>
        ${isSel ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17.5" fill="none" stroke="${pal.accent}" stroke-width="1.8" stroke-dasharray="3 2"/>` : ''}
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isSel ? 13.5 : 11.5}" fill="${p.color}" stroke="${pal.bg}" stroke-width="1.8"/>
        <text x="${x.toFixed(1)}" y="${(y + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" fill="#ffffff">${grahaShort(p.i)}${p.retro && p.i < 7 ? '*' : ''}</text>
      </g>`;
    }
  }

  const sel = showTransit ? transit.grahas[tracked] : natal.grahas[tracked];
  const selNatal = natal.grahas[tracked];
  h += `
    <circle cx="${CX}" cy="${CY}" r="72" fill="${pal.bgCenter}" stroke="${pal.lineStrong}" stroke-width="1.4"/>
    <circle cx="${CX}" cy="${CY}" r="66" fill="none" stroke="${pal.grid}" stroke-width="0.9"/>
    <text x="${CX}" y="${CY - 31}" text-anchor="middle" font-size="14" font-weight="800" fill="${planetInk(sel.color, dark)}">${sel.glyph}</text>
    <text x="${CX}" y="${CY - 12}" text-anchor="middle" font-size="11.2" font-weight="800" fill="${pal.ink}">${grahaName(sel.i).toUpperCase()}</text>
    <text x="${CX}" y="${CY + 4}" text-anchor="middle" font-size="9.2" font-weight="700" fill="${pal.accent}">${rashiName(sel.rashi)} ${sel.degFormatted}</text>
    <text x="${CX}" y="${CY + 18}" text-anchor="middle" font-size="7.8" font-weight="600" fill="${pal.inkMute}">${t('term.transit')} H${transit.grahas[tracked].house} · ${t('term.natal')} H${selNatal.house}</text>
    <text x="${CX}" y="${CY + 31}" text-anchor="middle" font-size="8" font-weight="700" fill="${pal.inkSec}">${grahaShort(activeDasha.maha.lord)} · ${grahaShort(activeDasha.antar.subLord)} · ${grahaShort(activeDasha.pratyantarLord)}</text>
    <text x="${CX}" y="${CY + 44}" text-anchor="middle" font-size="7.6" font-weight="600" fill="${pal.inkMute}">${selNatal.shadbalaRupas}R · ${sel.retro ? t('term.retrograde') : t('term.direct')}</text>
  `;

  svgEl.innerHTML = h;
}
