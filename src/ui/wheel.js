// Reworked Kala-Chakra Celestial Observatory Wheel (Pure Retina SVG)
// Clean concentric astrolabe dial: 27 Nakshatras -> 12 Rashis + Bindus -> Live Gochara Transits ->
// Natal Janma Anchors -> Smooth Curved Drishti Aspect Chords -> Zero visual clutter on mobile, tablet & desktop!

import {BHAVA_DOMAINS, D2R, GRAHAS, mod, NAKSHATRAS, RASHIS} from '../engine/ephemeris.js';

// Spread closely spaced planets slightly in visual angle while preserving true-degree tick pointers
function spreadAngles(items, minGapDeg = 13.5) {
  const sorted = items.map((it) => ({...it, drawLon: it.lon})).sort((a, b) => a.drawLon - b.drawLon);
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      const b = sorted[(i + 1) % sorted.length];
      let diff = mod(b.drawLon - a.drawLon, 360);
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
  // Angle conversion:
  // If alignLagnaEast: Natal Lagna sits at 180° (left / eastern horizon), zodiac proceeds counter-clockwise
  // Else: Mesha 0° sits at top (-90°), proceeding counter-clockwise
  const baseOffset = alignLagnaEast ? 180 + natal.lagna.lon : -90;
  const lonToXY = (lonDeg, r) => {
    const rad = (baseOffset - lonDeg) * D2R; // CCW visual sweep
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
        <stop offset="0%" stop-color="#fffdf9"/>
        <stop offset="78%" stop-color="#f6f2e8"/>
        <stop offset="100%" stop-color="#ece6d8"/>
      </radialGradient>
    </defs>
    <circle cx="${CX}" cy="${CY}" r="266" fill="url(#dialBg)" stroke="#c5beae" stroke-width="1.5"/>
  `;

  // 1. Outer 27-Nakshatra Lunar Mansion Ring (R = 238..262)
  if (showNakshatras) {
    const birthNak = natal.grahas[1].nakshatra;
    const currNak = transit.grahas[1].nakshatra;
    for (let i = 0; i < 27; i++) {
      const a0 = i * (360 / 27);
      const a1 = (i + 1) * (360 / 27);
      const fill = i === birthNak ? 'rgba(200,62,29,0.22)' : i === currNak ? 'rgba(2,132,199,0.20)' : i % 2 === 0 ? 'rgba(180,150,96,0.09)' : 'transparent';
      h += `<path d="${arcSeg(238, 262, a0, a1)}" fill="${fill}" stroke="#d8d1c2" stroke-width="0.65"><title>Nakshatra ${i + 1}: ${NAKSHATRAS[i].name} (Lord: ${GRAHAS[NAKSHATRAS[i].lord].sanskrit})</title></path>`;
      const [tx, ty] = lonToXY((a0 + a1) / 2, 250);
      h += `<text x="${tx.toFixed(1)}" y="${(ty + 2.8).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="${i === birthNak || i === currNak ? '800' : '600'}" fill="${i === birthNak ? '#c83e1d' : i === currNak ? '#0284c7' : '#6c685e'}">${NAKSHATRAS[i].name.slice(0, 4)}</text>`;
    }
  }

  // 2. 12-Rashi Zodiac Band (R = 196..238) + Optional Ashtakavarga Bindu Petals
  const trackedG = transit.grahas[tracked];
  for (let r = 0; r < 12; r++) {
    const a0 = r * 30;
    const a1 = (r + 1) * 30;
    const hNum = mod(r - natal.lagna.rashi, 12) + 1;
    const isLagnaR = r === natal.lagna.rashi;
    const isTrackedR = r === trackedG.rashi;
    const bindus = natal.bindusByRashi[r];

    const segFill = isTrackedR
      ? 'rgba(200,62,29,0.12)'
      : isLagnaR
      ? 'rgba(180,83,9,0.10)'
      : r % 2 === 0
      ? 'rgba(22,24,29,0.03)'
      : '#fffdf9';
    h += `<path d="${arcSeg(196, 238, a0, a1)}" fill="${segFill}" stroke="#b9b2a1" stroke-width="1"><title>${RASHIS[r].sanskrit} (${RASHIS[r].english}) · House ${hNum} (${BHAVA_DOMAINS[hNum - 1].short}) · ${bindus} Bindus</title></path>`;

    // Clean Bindu strength petal along outer rim of Rashi band (R = 231..238) so text never collides
    if (showBindus) {
      const bRatio = Math.min(1, Math.max(0.18, (bindus - 16) / 24));
      const bCol = bindus >= 30 ? '#15803d' : bindus >= 26 ? '#b45309' : '#94a3b8';
      h += `<path d="${arcSeg(238 - bRatio * 6.5, 238, a0 + 2, a1 - 2)}" fill="${bCol}" opacity="0.62"/>`;
    }

    // Rashi Sanskrit Name + House badge cleanly stacked vertically around a single radial anchor (never collides at 3/9 o'clock!)
    const [rx, ry] = lonToXY(a0 + 15, 213);
    h += `<text x="${rx.toFixed(1)}" y="${(ry - 2.5).toFixed(1)}" text-anchor="middle" font-size="9.2" font-weight="800" fill="${isLagnaR ? '#c83e1d' : '#252932'}">${RASHIS[r].glyph} ${RASHIS[r].code}</text>`;
    h += `<text x="${rx.toFixed(1)}" y="${(ry + 7.5).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="700" fill="#6b707c">H${hNum}${showBindus ? ` · ${bindus}b` : ''}</text>`;

    // Delicate House boundary line extending faintly to inner circle
    const [sx, sy] = lonToXY(a0, 196);
    const [ex, ey] = lonToXY(a0, 72);
    h += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#ded8ca" stroke-width="0.7" stroke-dasharray="2 3"/>`;
  }

  // Concentric Track Circles for Transit (outer, R=160) & Natal (inner, R=108)
  h += `<circle cx="${CX}" cy="${CY}" r="160" fill="none" stroke="#d4cebf" stroke-width="1.1"/>`;
  h += `<circle cx="${CX}" cy="${CY}" r="134" fill="none" stroke="#e4dfd2" stroke-width="0.8" stroke-dasharray="3 3"/>`;
  h += `<circle cx="${CX}" cy="${CY}" r="108" fill="none" stroke="#d4cebf" stroke-width="1"/>`;

  // 3. Udaya Lagna (Ascendant) Horizon Axis Arrow
  const [ax1, ay1] = lonToXY(natal.lagna.lon, 238);
  const [ax2, ay2] = lonToXY(natal.lagna.lon, 186);
  const [axOpp, ayOpp] = lonToXY(mod(natal.lagna.lon + 180, 360), 196);
  h += `<line x1="${ax2.toFixed(1)}" y1="${ay2.toFixed(1)}" x2="${axOpp.toFixed(1)}" y2="${ayOpp.toFixed(1)}" stroke="rgba(200,62,29,0.22)" stroke-width="1" stroke-dasharray="4 4"/>`;
  h += `<line x1="${ax1.toFixed(1)}" y1="${ay1.toFixed(1)}" x2="${ax2.toFixed(1)}" y2="${ay2.toFixed(1)}" stroke="#c83e1d" stroke-width="3.2" stroke-linecap="round"/>`;
  const [alx, aly] = lonToXY(natal.lagna.lon, 270);
  h += `<rect x="${(alx - 20).toFixed(1)}" y="${(aly - 8).toFixed(1)}" width="40" height="15" rx="7.5" fill="#c83e1d"/>`;
  h += `<text x="${alx.toFixed(1)}" y="${(aly + 2.5).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="800" fill="#fff">LAGNA</text>`;

  // 4. Curved Parashari Drishti Aspect Chords inside inner sanctum (zero clutter!)
  if (showDrishti) {
    const srcG = showTransit ? transit.grahas[tracked] : natal.grahas[tracked];
    const [sx, sy] = lonToXY(srcG.lon, showTransit ? 144 : 96);
    for (const rIdx of srcG.aspectedRashis) {
      const targetLon = rIdx * 30 + 15;
      const [tx, ty] = lonToXY(targetLon, 188);
      h += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${CX} ${CY} ${tx.toFixed(1)} ${ty.toFixed(1)}" fill="none" stroke="${srcG.color}" stroke-width="1.6" stroke-opacity="0.55" stroke-dasharray="4 3"/>`;
      h += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="3.6" fill="${srcG.color}" opacity="0.8"/>`;
    }
  }

  // 5. Rahu-Ketu Nodal Opposition Axis (clearly distinguishing lunar nodes!)
  if (showTransit) {
    const [rx, ry] = lonToXY(transit.grahas[7].lon, 160);
    const [kx, ky] = lonToXY(transit.grahas[8].lon, 160);
    h += `<line x1="${rx.toFixed(1)}" y1="${ry.toFixed(1)}" x2="${kx.toFixed(1)}" y2="${ky.toFixed(1)}" stroke="rgba(124,58,237,0.35)" stroke-width="1.2" stroke-dasharray="5 4"/>`;
  }

  // 6. Inner Natal (Janma t0) Planets Ring (R = 108)
  if (showNatal) {
    const nSpread = spreadAngles(natal.grahas, 14);
    for (const g of nSpread) {
      const [tx, ty] = lonToXY(g.lon, 132);
      const [px, py] = lonToXY(g.drawLon, 108);
      const isTr = g.i === tracked;
      h += `<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${g.color}" stroke-width="0.8" opacity="0.45"/>`;
      h += `<g data-wheel-graha="${g.i}" style="cursor:pointer">
        <title>Natal ${g.sanskrit} (${g.english}) · ${g.rashiName} ${g.degFormatted} (H${g.house}) · Click to inspect</title>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${isTr ? 11.5 : 9.5}" fill="#fff" stroke="${g.color}" stroke-width="${isTr ? 2.4 : 1.6}"/>
        <text x="${px.toFixed(1)}" y="${(py + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="800" fill="${g.color}">${g.code}</text>
      </g>`;
    }
  }

  // 7. Outer Live Gochara (Transit) Planets Ring (R = 160)
  if (showTransit) {
    const tSpread = spreadAngles(transit.grahas, 13.5);
    for (const g of tSpread) {
      const [rx, ry] = lonToXY(g.lon, 194);
      const [px, py] = lonToXY(g.drawLon, 160);
      const isTr = g.i === tracked;
      h += `<line x1="${rx.toFixed(1)}" y1="${ry.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${g.color}" stroke-width="1" opacity="0.55"/>`;
      h += `<circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="2.2" fill="${g.color}"/>`;
      h += `<g data-wheel-graha="${g.i}" style="cursor:pointer">
        <title>Transit ${g.sanskrit} (${g.english}) · ${g.rashiName} ${g.degFormatted} (H${g.house}) ${g.retro ? '· Vakri (Retrograde)' : '· Direct'}</title>
        ${isTr ? `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="16.5" fill="none" stroke="${g.color}" stroke-width="1.8" stroke-dasharray="3 2"/>` : ''}
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${isTr ? 13 : 11.5}" fill="${g.color}" stroke="#ffffff" stroke-width="2"/>
        <text x="${px.toFixed(1)}" y="${(py + 3.5).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="800" fill="#ffffff">${g.code}${g.retro && g.i < 7 ? '*' : ''}</text>
      </g>`;
    }
  }

  // 8. Center Medallion (Active Tracked Graha + Dasha Summary)
  const tg = transit.grahas[tracked];
  const ng = natal.grahas[tracked];
  h += `
    <circle cx="${CX}" cy="${CY}" r="70" fill="#fffdf9" stroke="#cfc8b8" stroke-width="1.4"/>
    <circle cx="${CX}" cy="${CY}" r="65" fill="none" stroke="${tg.color}" stroke-width="1.2" opacity="0.35"/>
    <text x="${CX}" y="${CY - 27}" text-anchor="middle" font-size="18" font-weight="800" fill="${tg.color}">${tg.glyph}</text>
    <text x="${CX}" y="${CY - 10}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#16181d">${tg.sanskrit.toUpperCase()}</text>
    <text x="${CX}" y="${CY + 4}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#3e434d">${tg.rashiName} ${tg.degFormatted}</text>
    <text x="${CX}" y="${CY + 17}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#5a606c">Transit H${tg.house} · Natal H${ng.house}</text>
    <text x="${CX}" y="${CY + 31}" text-anchor="middle" font-size="8.2" font-weight="700" fill="#c83e1d">${activeDasha.maha.code} · ${activeDasha.antar.subCode} · ${activeDasha.pratyantarCode}</text>
    <text x="${CX}" y="${CY + 44}" text-anchor="middle" font-size="7.5" font-weight="600" fill="#5a606c">${ng.shadbalaRupas} Rupas · ${tg.retro ? 'Vakri*' : 'Margi'}</text>
  `;

  svgEl.innerHTML = h;
}
