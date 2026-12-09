// Living Full-360° 3D Kala-Chakra Celestial Orrery (60 FPS HiDPI Canvas)
// Features:
// - Singularity-free unit-quaternion trackball camera (360° free tumble + shortest-arc SLERP Reset)
// - Living astrophysical motion: subtle 3D idle sway, staggered planetary buoyancy, flowing Drishti
//   energy pulses, Saturn ring shimmer, Rahu–Ketu nodal motes, Surya solar corona & click ripples
// - Complete 5-layer hover hit-testing (Transit Grahas, Natal Anchors, 12 Rashis + Bindus,
//   27 Nakshatra stars & Udaya Lagna) powering rich floating short-form decoding tooltips

import {BHAVA_DOMAINS, D2R, GRAHAS, mod, NAKSHATRAS, RASHIS} from '../engine/ephemeris.js';
import {
  bhavaShort,
  dignityName,
  getLangMeta,
  grahaName,
  grahaPair,
  grahaShort,
  nakshatraName,
  nakshatraShort,
  rashiName,
  rashiShort,
  t,
  tarabalaBadge,
  tarabalaName,
} from '../i18n/index.js';

// Unit Quaternion [x, y, z, w] helpers
function quatNorm(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}
function quatMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}
function quatAxisAngle(ax, ay, az, rad) {
  const half = rad * 0.5;
  const s = Math.sin(half);
  return [ax * s, ay * s, az * s, Math.cos(half)];
}
function quatFromYawPitch(yaw, pitch) {
  return quatNorm(quatMul(quatAxisAngle(1, 0, 0, pitch), quatAxisAngle(0, 1, 0, yaw)));
}
function quatSlerp(a, b, t) {
  let [bx, by, bz, bw] = b;
  let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (dot > 0.9995) {
    return quatNorm([
      a[0] + (bx - a[0]) * t,
      a[1] + (by - a[1]) * t,
      a[2] + (bz - a[2]) * t,
      a[3] + (bw - a[3]) * t,
    ]);
  }
  const theta0 = Math.acos(Math.min(1, Math.max(-1, dot)));
  const sin0 = Math.sin(theta0);
  const w0 = Math.sin((1 - t) * theta0) / sin0;
  const w1 = Math.sin(t * theta0) / sin0;
  return [a[0] * w0 + bx * w1, a[1] * w0 + by * w1, a[2] * w0 + bz * w1, a[3] * w0 + bw * w1];
}
function quatToMat3(q) {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;
  return [
    1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy),
    2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx),
    2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy),
  ];
}

const CAMERA_PRESETS = {
  orrery: {q: () => quatFromYawPitch(0.38, 0.68), dist: 760, panX: 0, panY: 14},
  top: {q: () => quatFromYawPitch(0.0, 1.48), dist: 740, panX: 0, panY: 0},
  horizon: {q: () => quatFromYawPitch(0.45, 0.24), dist: 730, panX: 0, panY: 28},
};

const STARS = Array.from({length: 130}, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 71.9) * 43758.5453;
  return {
    x: s1 - Math.floor(s1),
    y: s2 - Math.floor(s2),
    r: 0.6 + (s3 - Math.floor(s3)) * 1.35,
    speed: 0.6 + (i % 5) * 0.28,
    phase: (i * 0.73) % (Math.PI * 2),
  };
});

// Subtle 3D orbital dust motes slowly drifting around the ecliptic rim
const DUST_MOTES = Array.from({length: 34}, (_, i) => ({
  lon0: (i * 10.7 + (i % 3) * 4.1) % 360,
  r: 148 + (i % 7) * 24,
  y: -14 + (i % 5) * 9,
  speed: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 4) * 0.85),
  size: 1.0 + (i % 3) * 0.55,
  phase: i * 0.9,
}));

const GRAHA_RADII = [14.2, 11.4, 9.8, 8.8, 13.8, 10.6, 12.2, 10.2, 9.6];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function mixWhite(hex, amt) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) + (255 - ((n >> 16) & 255)) * amt));
  const g = Math.min(255, Math.round(((n >> 8) & 255) + (255 - ((n >> 8) & 255)) * amt));
  const b = Math.min(255, Math.round((n & 255) + (255 - (n & 255)) * amt));
  return `rgb(${r},${g},${b})`;
}

export function createOrrery3D(canvas, {onSelectGraha, onHoverInfo}) {
  const ctx = canvas.getContext('2d');
  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let camQ = CAMERA_PRESETS.orrery.q();
  let targetQ = [...camQ];
  let rotMat = quatToMat3(camQ);
  const cam = {dist: CAMERA_PRESETS.orrery.dist, panX: 0, panY: 14};
  const targetCam = {...cam};

  let astro = null;
  let tracked = 4;
  let isDark = true;
  let opts = {
    showNatal: true,
    showDrishti: true,
    showBindus: true,
    showTrails: true,
    showNakshatras: true,
    alignLagnaEast: true,
  };

  const trails = Array.from({length: 9}, () => []);
  let lastLonSnap = null;

  // Interactive 5-layer hit targets computed every frame
  let hitTargets = []; // {type: 'transit'|'natal'|'lagna'|'rashi'|'nak', id, x, y, r, depth}
  let hoveredTarget = null; // {type, id}
  let lastPointerPos = null; // {lx, ly, clientX, clientY}
  let ripples = []; // [{lon, r, y, color, t0}]
  let lastInteractTs = 0;

  let rafId = null;
  let startTs = performance.now();

  function project(wx, wy, wz, w, h, fov = 820) {
    const x1 = rotMat[0] * wx + rotMat[1] * wy + rotMat[2] * wz;
    const y1 = rotMat[3] * wx + rotMat[4] * wy + rotMat[5] * wz;
    const z1 = rotMat[6] * wx + rotMat[7] * wy + rotMat[8] * wz;

    const depth = cam.dist + z1;
    if (depth < 40) return null;
    const fitScale = w < 960 ? 0.66 : w < 1260 ? 0.84 : 1.0;
    const scale = (fov * fitScale) / depth;
    return {
      x: w * 0.5 + cam.panX + x1 * scale,
      y: h * 0.5 + cam.panY - y1 * scale,
      scale,
      depth,
    };
  }

  function lonToWorld(lonDeg, r, y = 0) {
    const lagnaOffset = opts.alignLagnaEast && astro ? 180 + astro.natal.lagna.lon : -90;
    const ang = (lagnaOffset - lonDeg) * D2R;
    return [r * Math.cos(ang), y, r * Math.sin(ang)];
  }

  // Inverse ray-plane intersection against ecliptic Y=0 so hovering ANYWHERE on the 12-Rashi or 27-Nakshatra rings decodes it cleanly!
  function screenToEclipticPolar(lx, ly, w, h, fov = 820) {
    const fitScale = w < 960 ? 0.66 : w < 1260 ? 0.84 : 1.0;
    const f = fov * fitScale;
    const u = (lx - w * 0.5 - cam.panX) / f;
    const v = -(ly - h * 0.5 - cam.panY) / f;
    // Ray in camera space: P_cam(s) = (u*s, v*s, s - cam.dist), world Y = rotMat^T row 1 dot P_cam = 0
    // Camera->World is transpose of rotMat: W_y = rotMat[1]*x1 + rotMat[4]*y1 + rotMat[7]*z1
    const a = rotMat[1] * u + rotMat[4] * v + rotMat[7];
    const b = -rotMat[7] * cam.dist;
    if (Math.abs(a) < 1e-4) return null;
    const s = -b / a;
    if (s < 40) return null;
    const x1 = u * s;
    const y1 = v * s;
    const z1 = s - cam.dist;
    const wx = rotMat[0] * x1 + rotMat[3] * y1 + rotMat[6] * z1;
    const wz = rotMat[2] * x1 + rotMat[5] * y1 + rotMat[8] * z1;
    const r = Math.hypot(wx, wz);
    const angDeg = Math.atan2(wz, wx) / D2R;
    const lagnaOffset = opts.alignLagnaEast && astro ? 180 + astro.natal.lagna.lon : -90;
    const lon = mod(lagnaOffset - angDeg, 360);
    return {r, lon};
  }

  function recordTrails(nextAstro) {
    if (!nextAstro) return;
    if (!lastLonSnap) {
      lastLonSnap = nextAstro.transit.grahas.map((g) => g.lon);
      nextAstro.transit.grahas.forEach((g, i) => { trails[i] = [g.lon]; });
      return;
    }
    let moved = false;
    nextAstro.transit.grahas.forEach((g, i) => {
      let diff = Math.abs(g.lon - lastLonSnap[i]);
      if (diff > 180) diff = 360 - diff;
      if (diff > 0.25) moved = true;
    });
    if (moved) {
      nextAstro.transit.grahas.forEach((g, i) => {
        const arr = trails[i];
        arr.push(g.lon);
        if (arr.length > 26) arr.shift();
        lastLonSnap[i] = g.lon;
      });
    }
  }

  function spawnRipple(lon, r, y, color) {
    ripples.push({lon, r, y, color, t0: performance.now()});
    if (ripples.length > 6) ripples.shift();
  }

  function setState(nextAstro, nextTracked, nextOpts, darkFlag) {
    const changedTracked = nextTracked !== tracked && nextAstro;
    astro = nextAstro;
    tracked = nextTracked;
    if (nextOpts) opts = {...opts, ...nextOpts};
    isDark = Boolean(darkFlag);
    recordTrails(nextAstro);
    if (changedTracked && nextAstro) {
      const g = nextAstro.transit.grahas[nextTracked];
      spawnRipple(g.lon, 178, 18, g.color);
    }
  }

  function setPreset(name) {
    lastInteractTs = performance.now();
    if (name === 'focus' && astro) {
      const g = astro.transit.grahas[tracked];
      const [wx, , wz] = lonToWorld(g.lon, 178, 0);
      targetQ = quatFromYawPitch(Math.atan2(wx, wz) * 0.5, 0.58);
      targetCam.dist = 560;
      targetCam.panX = 0;
      targetCam.panY = 12;
      spawnRipple(g.lon, 178, 20, g.color);
      return;
    }
    const p = CAMERA_PRESETS[name] || CAMERA_PRESETS.orrery;
    targetQ = p.q();
    targetCam.dist = p.dist;
    targetCam.panX = p.panX;
    targetCam.panY = p.panY;
  }

  function resetCamera() {
    setPreset('orrery');
  }

  function zoomBy(delta) {
    lastInteractTs = performance.now();
    targetCam.dist = clamp(targetCam.dist + delta, 380, 1320);
  }

  function resetTrails() {
    lastLonSnap = null;
    trails.forEach((t) => { t.length = 0; });
    if (astro) recordTrails(astro);
  }

  function spreadAngles(grahas, minGapDeg = 11.5) {
    const arr = grahas.map((g) => ({g, drawLon: g.lon})).sort((a, b) => a.drawLon - b.drawLon);
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < arr.length; i++) {
        const a = arr[i];
        const b = arr[(i + 1) % arr.length];
        const diff = mod(b.drawLon - a.drawLon, 360);
        if (diff < minGapDeg) {
          const push = (minGapDeg - diff) / 2;
          a.drawLon = mod(a.drawLon - push, 360);
          b.drawLon = mod(b.drawLon + push, 360);
        }
      }
    }
    const map = new Map();
    arr.forEach((it) => map.set(it.g.i, it.drawLon));
    return map;
  }

  function drawRingPolyline(radius, y, segments, w, h, strokeStyle, lineWidth, dash = null) {
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= segments; i++) {
      const ang = (i / segments) * Math.PI * 2;
      const p = project(radius * Math.cos(ang), y, radius * Math.sin(ang), w, h);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; }
      else ctx.lineTo(p.x, p.y);
    }
    ctx.save();
    if (dash) ctx.setLineDash(dash);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.restore();
  }

  function drawFilledArcBand(rIn, rOut, lon0, lon1, y, w, h, fillStyle, strokeStyle, lineWidth = 0.8) {
    const steps = Math.max(4, Math.ceil(Math.abs(lon1 - lon0) / 5));
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const l = lon0 + ((lon1 - lon0) * i) / steps;
      const [wx, wy, wz] = lonToWorld(l, rOut, y);
      const p = project(wx, wy, wz, w, h);
      if (!p) return;
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    for (let i = steps; i >= 0; i--) {
      const l = lon0 + ((lon1 - lon0) * i) / steps;
      const [wx, wy, wz] = lonToWorld(l, rIn, y);
      const p = project(wx, wy, wz, w, h);
      if (!p) return;
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
    if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  // Resolve full human-readable hover dossier for any hovered element on the 3D map
  function buildHoverPayload(target, clientX, clientY) {
    if (!target || !astro) return null;
    const {natal, transit} = astro;

    if (target.type === 'transit') {
      const g = transit.grahas[target.id];
      const nG = natal.grahas[target.id];
      return {
        clientX,
        clientY,
        color: g.color,
        code: `${grahaShort(g.i)}${g.retro && g.i < 7 ? '*' : ''}`,
        tag: t('term.transit').toUpperCase(),
        title: grahaPair(g.i),
        rows: [
          [t('term.rashi'), `${rashiName(g.rashi)} ${g.degFormatted}`],
          [t('term.house'), `H${g.house} · ${bhavaShort(g.house)}`],
          [t('term.nakshatra'), `${nakshatraName(g.nakshatra)} · ${t('term.pada')} ${g.pada}`],
          [t('hud.role'), `${g.retro ? t('term.retrograde') : t('term.direct')} · ${nG.functional.role}`],
          [t('term.drishti'), `H${g.aspectedHouses.join(', H')}`],
        ],
        hint: '[F] 3D · [D] Drishti · [ / ] Graha',
      };
    }

    if (target.type === 'natal') {
      const g = natal.grahas[target.id];
      return {
        clientX,
        clientY,
        color: g.color,
        code: grahaShort(g.i),
        tag: `${t('term.natal').toUpperCase()} (D-1)`,
        title: `${t('term.natal')} ${grahaPair(g.i)}`,
        rows: [
          [t('term.rashi'), `${rashiName(g.rashi)} ${g.degFormatted} · H${g.house}`],
          [t('term.nakshatra'), `${nakshatraName(g.nakshatra)} · ${t('term.pada')} ${g.pada}`],
          [t('term.shadbala'), `${g.shadbalaRupas}R · ${dignityName(g.dignity)}${g.vargottama ? ' · Vargottama' : ''}`],
          [t('hud.role'), `${g.functional.role}${g.functional.ownedHouses.length ? ` (H${g.functional.ownedHouses.join(', H')})` : ''}`],
        ],
        hint: '[N] Natal · [K] Kundali',
      };
    }

    if (target.type === 'lagna') {
      const lag = natal.lagna;
      const ruler = natal.grahas[RASHIS[lag.rashi].lord];
      return {
        clientX,
        clientY,
        color: '#f97316',
        code: t('term.lagna').toUpperCase(),
        tag: t('term.lagna').toUpperCase(),
        title: `${rashiName(lag.rashi)} ${t('term.lagna')}`,
        rows: [
          [t('term.house'), `${lag.degFormatted} · H1 (${bhavaShort(1)})`],
          [t('hud.role'), `${grahaPair(ruler.i)} · H${ruler.house} ${rashiName(ruler.rashi)}`],
          [`D-9 ${t('term.lagna')}`, rashiName(lag.navamsha)],
        ],
        hint: '[L] Lagna East / Aries Top',
      };
    }

    if (target.type === 'rashi') {
      const r = target.id;
      const hNum = mod(r - natal.lagna.rashi, 12) + 1;
      const bindus = natal.bindusByRashi[r];
      const lordIdx = RASHIS[r].lord;
      return {
        clientX,
        clientY,
        color: bindus >= 30 ? '#10b981' : bindus >= 26 ? '#f59e0b' : '#94a3b8',
        code: `${rashiShort(r)} · H${hNum}`,
        tag: `${t('term.rashi').toUpperCase()} & ${t('term.house').toUpperCase()}`,
        title: `${rashiName(r)} · ${t('term.house')} ${hNum}`,
        rows: [
          [t('term.house'), bhavaShort(hNum)],
          [t('hud.role'), grahaPair(lordIdx)],
          [t('term.bindus'), `${bindus}b`],
        ],
        hint: '[B] Bindus · [V] 3D Camera',
      };
    }

    if (target.type === 'nak') {
      const i = target.id;
      const nk = NAKSHATRAS[i];
      const isBirth = i === natal.grahas[1].nakshatra;
      const isLive = i === transit.grahas[1].nakshatra;
      const deg0 = (i * 360) / 27;
      const deg1 = ((i + 1) * 360) / 27;
      const badge = isBirth ? t('term.janmaNakshatra') : isLive ? `${t('term.transit')} ${grahaName(1)}` : `#${i + 1} / 27`;
      return {
        clientX,
        clientY,
        color: isBirth ? '#f97316' : isLive ? '#22d3ee' : '#a78bfa',
        code: nakshatraShort(i),
        tag: `${t('term.nakshatra').toUpperCase()} (27)`,
        title: nakshatraName(i),
        rows: [
          [t('term.nakshatra'), badge],
          [t('term.dasha'), grahaPair(nk.lord)],
          ['Arc', `${deg0.toFixed(1)}° – ${deg1.toFixed(1)}°`],
        ],
        hint: '[T] Trails · [Space] Play / Pause',
      };
    }

    if (target.type === 'core') {
      const maha = astro.activeDasha.maha;
      const antar = astro.activeDasha.antar;
      const moonN = natal.grahas[1];
      return {
        clientX,
        clientY,
        color: '#22d3ee',
        code: `${grahaShort(maha.lord)} · ${grahaShort(antar.subLord)} · ${grahaShort(astro.activeDasha.pratyantarLord)}`,
        tag: `${t('term.dasha').toUpperCase()} & ${t('term.janmaNakshatra').toUpperCase()}`,
        title: `${grahaName(maha.lord)} → ${grahaName(antar.subLord)} → ${grahaName(astro.activeDasha.pratyantarLord)}`,
        rows: [
          [t('term.mahadasha'), `${grahaName(maha.lord)} (${maha.startDate.slice(0, 4)}–${maha.endDate.slice(0, 4)})`],
          [t('term.antardasha'), grahaName(antar.subLord)],
          [t('term.janmaNakshatra'), `${nakshatraName(moonN.nakshatra)} P${moonN.pada} (${rashiName(moonN.rashi)})`],
          [t('term.tarabala'), `${tarabalaName(astro.tarabala.num)} (${tarabalaBadge(astro.tarabala.num)})`],
        ],
        hint: '[V] Camera · [R] Reset · [Space] Play',
      };
    }

    return null;
  }

  function resolveHoverAt(lx, ly, w, h) {
    // 1. Check 3D spheres & Lagna badge first (front-most wins)
    let best = null;
    let bestDepth = Infinity;
    for (const ht of hitTargets) {
      if (Math.hypot(lx - ht.x, ly - ht.y) <= ht.r && ht.depth < bestDepth) {
        best = {type: ht.type, id: ht.id};
        bestDepth = ht.depth;
      }
    }
    if (best) return best;

    // 2. Otherwise intersect ray with ecliptic plane to decode Core Medallion, 12 Rashis & 27 Nakshatras!
    const pol = screenToEclipticPolar(lx, ly, w, h);
    if (!pol) return null;
    if (pol.r <= 62) {
      return {type: 'core', id: 0};
    }
    if (pol.r >= 214 && pol.r <= 264) {
      return {type: 'rashi', id: Math.floor(pol.lon / 30) % 12};
    }
    if (opts.showNakshatras && pol.r > 264 && pol.r <= 296) {
      return {type: 'nak', id: Math.floor(pol.lon / (360 / 27)) % 27};
    }
    return null;
  }

  function drawFrame(now) {
    const tSec = (now - startTs) * 0.001;
    const reduced = mqReduced.matches;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    // Smooth shortest-arc SLERP + subtle living 3D astrophysical micro-sway when idle!
    const ease = 0.18;
    camQ = quatSlerp(camQ, targetQ, ease);
    let renderQ = camQ;
    const idleFade = reduced || drag ? 0 : clamp((now - lastInteractTs - 800) / 1400, 0, 1);
    if (idleFade > 0.01) {
      const swayY = Math.sin(tSec * 0.38) * 0.042 * idleFade;
      const swayX = Math.cos(tSec * 0.27) * 0.024 * idleFade;
      renderQ = quatNorm(quatMul(quatMul(quatAxisAngle(1, 0, 0, swayX), quatAxisAngle(0, 1, 0, swayY)), camQ));
    }
    rotMat = quatToMat3(renderQ);
    cam.dist += (targetCam.dist - cam.dist) * ease;
    cam.panX += (targetCam.panX - cam.panX) * ease;
    cam.panY += (targetCam.panY - cam.panY) * ease;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Atmospheric Backdrop + Gently Drifting Starfield
    if (isDark) {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#131b2c');
      bg.addColorStop(0.55, '#0b101d');
      bg.addColorStop(1, '#070a12');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (const st of STARS) {
        const driftX = reduced ? 0 : tSec * st.speed * 1.4;
        const sx = ((st.x * w - rotMat[2] * 44 + driftX) % w + w) % w;
        const sy = ((st.y * h + rotMat[5] * 38) % h + h) % h;
        const tw = 0.20 + 0.56 * (0.5 + 0.5 * Math.sin(tSec * st.speed * 1.5 + st.phase));
        ctx.fillStyle = `rgba(218, 229, 255, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#fdfbf6');
      bg.addColorStop(0.6, '#f2eee4');
      bg.addColorStop(1, '#e6e0d2');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    if (!astro) return;
    const {natal, transit, activeDasha} = astro;
    const trackedG = transit.grahas[tracked];

    // Ambient breathing halo under the ecliptic disc
    const centerP = project(0, -10, 0, w, h);
    if (centerP) {
      const breathe = reduced ? 1 : 1 + Math.sin(tSec * 1.1) * 0.04;
      const glowR = 250 * centerP.scale * breathe;
      const gHalo = ctx.createRadialGradient(centerP.x, centerP.y, 14, centerP.x, centerP.y, glowR);
      if (isDark) {
        gHalo.addColorStop(0, 'rgba(245, 158, 11, 0.13)');
        gHalo.addColorStop(0.55, 'rgba(56, 189, 248, 0.045)');
        gHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        gHalo.addColorStop(0, 'rgba(200, 62, 29, 0.075)');
        gHalo.addColorStop(0.6, 'rgba(180, 140, 72, 0.03)');
        gHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = gHalo;
      ctx.beginPath();
      ctx.arc(centerP.x, centerP.y, glowR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Outer 27-Nakshatra Lunar Mansion Ring
    if (opts.showNakshatras) {
      const birthNak = natal.grahas[1].nakshatra;
      const currNak = transit.grahas[1].nakshatra;
      for (let i = 0; i < 27; i++) {
        const a0 = i * (360 / 27);
        const a1 = (i + 1) * (360 / 27);
        const isHovNak = hoveredTarget?.type === 'nak' && hoveredTarget.id === i;
        let fill = isDark
          ? i % 2 === 0 ? 'rgba(148, 163, 184, 0.05)' : 'rgba(15, 23, 42, 0.24)'
          : i % 2 === 0 ? 'rgba(180, 150, 96, 0.10)' : 'rgba(255, 253, 249, 0.55)';
        if (isHovNak) fill = isDark ? 'rgba(167, 139, 250, 0.34)' : 'rgba(109, 40, 217, 0.20)';
        else if (i === birthNak) fill = isDark ? 'rgba(249, 115, 22, 0.34)' : 'rgba(200, 62, 29, 0.24)';
        else if (i === currNak) fill = isDark ? 'rgba(34, 211, 238, 0.28)' : 'rgba(2, 132, 199, 0.20)';
        const stroke = isHovNak
          ? (isDark ? '#c4b5fd' : '#6d28d9')
          : isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(160, 150, 132, 0.36)';
        drawFilledArcBand(264, 294, a0, a1, -4, w, h, fill, stroke, isHovNak ? 1.5 : 0.7);

        const [tx, ty, tz] = lonToWorld((a0 + a1) / 2, 279, -3);
        const tp = project(tx, ty, tz, w, h);
        const uiFont = getLangMeta().cssFont ? `Inter, ${getLangMeta().cssFont}, sans-serif` : 'Inter, sans-serif';
        if (tp && tp.scale > 0.72) {
          ctx.font = `${i === birthNak || i === currNak || isHovNak ? '800' : '600'} ${Math.max(7.5, 8.2 * tp.scale).toFixed(1)}px ${uiFont}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle =
            isHovNak ? (isDark ? '#f5f3ff' : '#4c1d95')
            : i === birthNak ? (isDark ? '#fb923c' : '#c83e1d')
            : i === currNak ? (isDark ? '#22d3ee' : '#0284c7')
            : isDark ? 'rgba(203, 213, 225, 0.62)' : 'rgba(90, 96, 108, 0.78)';
          ctx.fillText(nakshatraShort(i), tp.x, tp.y);
        }
      }
    }

    // 3. 12-Rashi Zodiac Band (with interactive hover illumination!)
    for (let r = 0; r < 12; r++) {
      const a0 = r * 30;
      const a1 = (r + 1) * 30;
      const hNum = mod(r - natal.lagna.rashi, 12) + 1;
      const isLagnaR = r === natal.lagna.rashi;
      const isTrackedR = r === trackedG.rashi;
      const isHovR = hoveredTarget?.type === 'rashi' && hoveredTarget.id === r;
      const bindus = natal.bindusByRashi[r];

      let fill = isDark
        ? r % 2 === 0 ? 'rgba(30, 41, 59, 0.54)' : 'rgba(15, 23, 42, 0.62)'
        : r % 2 === 0 ? 'rgba(246, 242, 232, 0.86)' : 'rgba(255, 253, 249, 0.92)';
      if (isHovR) fill = isDark ? 'rgba(56, 189, 248, 0.24)' : 'rgba(2, 132, 199, 0.16)';
      else if (isTrackedR) fill = isDark ? 'rgba(249, 115, 22, 0.20)' : 'rgba(200, 62, 29, 0.13)';
      else if (isLagnaR) fill = isDark ? 'rgba(234, 179, 8, 0.16)' : 'rgba(180, 83, 9, 0.11)';

      const stroke = isHovR
        ? (isDark ? '#38bdf8' : '#0284c7')
        : isDark ? 'rgba(203, 213, 225, 0.22)' : 'rgba(155, 147, 130, 0.55)';
      drawFilledArcBand(216, 264, a0, a1, 0, w, h, fill, stroke, isHovR ? 1.8 : 1.0);

      const [sx, sy, sz] = lonToWorld(a0, 216, 0);
      const [ex, ey, ez] = lonToWorld(a0, 90, 0);
      const sp = project(sx, sy, sz, w, h);
      const ep = project(ex, ey, ez, w, h);
      if (sp && ep) {
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(ep.x, ep.y);
        ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.09)' : 'rgba(160, 152, 136, 0.22)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      const [lx, ly, lz] = lonToWorld(a0 + 15, 239, 1.5);
      const lp = project(lx, ly, lz, w, h);
      const uiFontR = getLangMeta().cssFont ? `Inter, ${getLangMeta().cssFont}, sans-serif` : 'Inter, sans-serif';
      if (lp) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${Math.max(9.0, 10.6 * lp.scale).toFixed(1)}px ${uiFontR}`;
        ctx.fillStyle = isHovR
          ? (isDark ? '#7dd3fc' : '#0369a1')
          : isLagnaR ? (isDark ? '#fbbf24' : '#c83e1d') : isDark ? '#f1f5f9' : '#1e2430';
        ctx.fillText(`${RASHIS[r].glyph} ${rashiShort(r)}`, lp.x, lp.y - 5.5 * lp.scale);

        ctx.font = `700 ${Math.max(7.5, 8.2 * lp.scale).toFixed(1)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.86)' : '#5a606c';
        ctx.fillText(`H${hNum}${opts.showBindus ? ` · ${bindus}b` : ''}`, lp.x, lp.y + 6.5 * lp.scale);
      }
    }

    // 4. Concentric Orbital Track Rings + Ambient Orbiting 3D Dust Motes
    drawRingPolyline(216, 0, 96, w, h, isDark ? 'rgba(251, 191, 36, 0.30)' : 'rgba(180, 140, 72, 0.52)', 1.4);
    drawRingPolyline(178, 0, 96, w, h, isDark ? 'rgba(56, 189, 248, 0.24)' : 'rgba(148, 142, 128, 0.42)', 1.2);
    drawRingPolyline(144, 0, 84, w, h, isDark ? 'rgba(148, 163, 184, 0.13)' : 'rgba(168, 162, 148, 0.30)', 0.9, [4, 5]);
    if (opts.showNatal) {
      drawRingPolyline(112, 0, 84, w, h, isDark ? 'rgba(249, 115, 22, 0.20)' : 'rgba(180, 140, 72, 0.36)', 1.0);
    }
    drawRingPolyline(64, 2, 64, w, h, isDark ? 'rgba(251, 191, 36, 0.38)' : 'rgba(200, 62, 29, 0.38)', 1.4);

    // Subtle living ambient 3D dust particles orbiting slowly around the astrolabe
    if (!reduced) {
      for (const m of DUST_MOTES) {
        const curLon = mod(m.lon0 + tSec * m.speed, 360);
        const curY = m.y + Math.sin(tSec * 1.1 + m.phase) * 3.5;
        const [mx, my, mz] = lonToWorld(curLon, m.r, curY);
        const mp = project(mx, my, mz, w, h);
        if (!mp) continue;
        const a = (isDark ? 0.36 : 0.22) * (0.5 + 0.5 * Math.sin(tSec * 1.7 + m.phase));
        ctx.fillStyle = isDark ? `rgba(186, 230, 253, ${a.toFixed(2)})` : `rgba(161, 98, 7, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, m.size * mp.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active click ripples expanding softly on the ecliptic plane
    if (ripples.length) {
      ripples = ripples.filter((rp) => now - rp.t0 < 950);
      for (const rp of ripples) {
        const u = (now - rp.t0) / 950;
        const [rx, ry, rz] = lonToWorld(rp.lon, rp.r, rp.y);
        const prp = project(rx, ry, rz, w, h);
        if (!prp) continue;
        ctx.save();
        ctx.beginPath();
        ctx.arc(prp.x, prp.y, (14 + u * 44) * prp.scale, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(rp.color, (1 - u) * 0.72);
        ctx.lineWidth = 2 * (1 - u);
        ctx.stroke();
        ctx.restore();
      }
    }

    hitTargets = [];

    // 5. Udaya Lagna Horizon Beacon (with gentle pulse + hoverable badge!)
    const [lag1x, lag1y, lag1z] = lonToWorld(natal.lagna.lon, 296, 2);
    const [lag2x, lag2y, lag2z] = lonToWorld(natal.lagna.lon, 206, 2);
    const [lagOppx, lagOppy, lagOppz] = lonToWorld(mod(natal.lagna.lon + 180, 360), 216, 0);
    const pLag1 = project(lag1x, lag1y, lag1z, w, h);
    const pLag2 = project(lag2x, lag2y, lag2z, w, h);
    const pLagOpp = project(lagOppx, lagOppy, lagOppz, w, h);
    if (pLag1 && pLag2 && pLagOpp) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = isDark ? 'rgba(251, 146, 60, 0.22)' : 'rgba(200, 62, 29, 0.20)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(pLag2.x, pLag2.y);
      ctx.lineTo(pLagOpp.x, pLagOpp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = isDark ? '#fb923c' : '#c83e1d';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pLag1.x, pLag1.y);
      ctx.lineTo(pLag2.x, pLag2.y);
      ctx.stroke();
      ctx.restore();

      const [lbx, lby, lbz] = lonToWorld(natal.lagna.lon, 314, 12);
      const pLb = project(lbx, lby, lbz, w, h);
      if (pLb) {
        const isHovLag = hoveredTarget?.type === 'lagna';
        const uiFontL = getLangMeta().cssFont ? `Inter, ${getLangMeta().cssFont}, sans-serif` : 'Inter, sans-serif';
        const lagLbl = t('term.lagna').toUpperCase();
        ctx.font = `800 ${Math.max(8, 8.6 * pLb.scale).toFixed(1)}px ${uiFontL}`;
        const bw = Math.max(50 * clamp(pLb.scale, 0.82, 1.15), ctx.measureText(lagLbl).width + 14);
        const bh = 19 * clamp(pLb.scale, 0.82, 1.15);
        hitTargets.push({type: 'lagna', id: 0, x: pLb.x, y: pLb.y, r: Math.max(22, bw * 0.55), depth: pLb.depth - 20});
        ctx.fillStyle = isHovLag ? '#f59e0b' : isDark ? '#ea580c' : '#c83e1d';
        ctx.beginPath();
        ctx.roundRect(pLb.x - bw / 2, pLb.y - bh / 2, bw, bh, 9);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lagLbl, pLb.x, pLb.y + 0.5);
      }
    }

    // 6. Rahu–Ketu Braided Nodal Axis + Flowing Counter-Current Eclipse Motes
    const transitDrawLon = spreadAngles(transit.grahas, 11.5);
    const natalDrawLon = spreadAngles(natal.grahas, 12.5);
    const [rx, ry, rz] = lonToWorld(transitDrawLon.get(7), 178, 16);
    const [kx, ky, kz] = lonToWorld(transitDrawLon.get(8), 178, 16);
    const pr = project(rx, ry, rz, w, h);
    const pk = project(kx, ky, kz, w, h);
    if (pr && pk) {
      const grad = ctx.createLinearGradient(pr.x, pr.y, pk.x, pk.y);
      grad.addColorStop(0, 'rgba(139, 92, 246, 0.58)');
      grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.14)');
      grad.addColorStop(1, 'rgba(20, 184, 166, 0.58)');
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.lineTo(pk.x, pk.y);
      ctx.stroke();
      ctx.restore();

      if (!reduced) {
        const u1 = (tSec * 0.22) % 1;
        const u2 = (tSec * 0.22 + 0.5) % 1;
        for (const u of [u1, u2]) {
          const bx = pr.x + (pk.x - pr.x) * u;
          const by = pr.y + (pk.y - pr.y) * u;
          ctx.fillStyle = u < 0.5 ? 'rgba(167, 139, 250, 0.85)' : 'rgba(45, 212, 191, 0.85)';
          ctx.beginPath();
          ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 7. Dynamic Orbital Motion Trails
    if (opts.showTrails) {
      for (let i = 0; i < 9; i++) {
        const arr = trails[i];
        if (arr.length < 2) continue;
        const g = transit.grahas[i];
        for (let k = 1; k < arr.length; k++) {
          const a = arr[k - 1], b = arr[k];
          let d = Math.abs(b - a);
          if (d > 180) d = 360 - d;
          if (d > 28) continue;
          const frac = k / arr.length;
          const [x0, y0, z0] = lonToWorld(a, 178, 16);
          const [x1, y1, z1] = lonToWorld(b, 178, 16);
          const p0 = project(x0, y0, z0, w, h);
          const p1 = project(x1, y1, z1, w, h);
          if (!p0 || !p1) continue;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = hexToRgba(g.color, (i === tracked ? 0.68 : 0.34) * frac);
          ctx.lineWidth = (i === tracked ? 3.0 : 1.8) * frac * p1.scale;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }
    }

    // 8. Selective 3D Drishti Arcs + Flowing Animated Energy Pulses along each aspect arc!
    if (opts.showDrishti && trackedG) {
      const fromLon = transitDrawLon.get(tracked);
      const [fx, fy, fz] = lonToWorld(fromLon, 178, 22);
      const pf = project(fx, fy, fz, w, h);
      const arcCol = isDark ? mixWhite(trackedG.color, 0.35) : trackedG.color;
      trackedG.aspectedRashis.forEach((rIdx, aIdx) => {
        const [tx, ty, tz] = lonToWorld(rIdx * 30 + 15, 214, 4);
        const [mx, my, mz] = [(fx + tx) * 0.32, 78, (fz + tz) * 0.32];
        const pt = project(tx, ty, tz, w, h);
        const pm = project(mx, my, mz, w, h);
        if (!pf || !pt || !pm) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pf.x, pf.y);
        ctx.quadraticCurveTo(pm.x, pm.y, pt.x, pt.y);
        ctx.strokeStyle = hexToRgba(trackedG.color, isDark ? 0.62 : 0.52);
        ctx.lineWidth = 1.9;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Landing pulse ring on aspected Rashi cusp
        const landPulse = reduced ? 0.4 : (tSec * 0.85 + aIdx * 0.33) % 1;
        ctx.fillStyle = arcCol;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.8 * pt.scale, 0, Math.PI * 2);
        ctx.fill();
        if (!reduced) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, (4 + landPulse * 11) * pt.scale, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(trackedG.color, (1 - landPulse) * 0.65);
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Traveling luminous photon bead gliding smoothly along the quadratic Bezier Drishti arc
          const u = (tSec * 0.48 + aIdx * 0.31) % 1;
          const inv = 1 - u;
          const bx = inv * inv * pf.x + 2 * inv * u * pm.x + u * u * pt.x;
          const by = inv * inv * pf.y + 2 * inv * u * pm.y + u * u * pt.y;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = arcCol;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(bx, by, 2.8 * pf.scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    // 9. Depth-Sorted 3D Render Queue
    const queue = [];

    if (opts.showBindus) {
      for (let r = 0; r < 12; r++) {
        const bindus = natal.bindusByRashi[r];
        const pillarH = Math.max(8, (bindus - 14) * 1.9);
        const midLon = r * 30 + 15;
        const [bx, by, bz] = lonToWorld(midLon, 261, 0);
        const [tx, ty, tz] = lonToWorld(midLon, 261, pillarH);
        const pb = project(bx, by, bz, w, h);
        const pt = project(tx, ty, tz, w, h);
        if (!pb || !pt) continue;
        const col = bindus >= 30 ? '#10b981' : bindus >= 26 ? '#f59e0b' : '#64748b';
        queue.push({
          depth: pb.depth + 4,
          draw: () => {
            const grad = ctx.createLinearGradient(pb.x, pb.y, pt.x, pt.y);
            grad.addColorStop(0, hexToRgba(col, 0.25));
            grad.addColorStop(1, hexToRgba(col, 0.88));
            ctx.strokeStyle = grad;
            ctx.lineWidth = 6.2 * pb.scale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pb.x, pb.y);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
          },
        });
      }
    }

    if (opts.showNatal) {
      for (const g of natal.grahas) {
        const dLon = natalDrawLon.get(g.i);
        const isSel = g.i === tracked;
        const isHov = hoveredTarget?.type === 'natal' && hoveredTarget.id === g.i;
        const bob = reduced ? 0 : Math.sin(tSec * 1.6 + g.i * 0.9) * 1.4;
        const [wx, wy, wz] = lonToWorld(dLon, 112, (isSel ? 9.5 : 5.5) + bob);
        const p = project(wx, wy, wz, w, h);
        if (!p) continue;
        const rad = (isSel || isHov ? 9.6 : 7.6) * p.scale;
        hitTargets.push({type: 'natal', id: g.i, x: p.x, y: p.y, r: Math.max(13, rad + 4), depth: p.depth});
        queue.push({
          depth: p.depth,
          draw: () => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : '#fffdf9';
            ctx.fill();
            ctx.lineWidth = isSel || isHov ? 2.4 : 1.5;
            ctx.strokeStyle = isDark ? mixWhite(g.color, 0.28) : g.color;
            ctx.stroke();
            const uiFontN = getLangMeta().cssFont ? `Inter, ${getLangMeta().cssFont}, sans-serif` : 'Inter, sans-serif';
            ctx.font = `800 ${Math.max(7, 7.5 * p.scale).toFixed(1)}px ${uiFontN}`;
            ctx.fillStyle = isDark ? mixWhite(g.color, 0.38) : g.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(grahaShort(g.i), p.x, p.y + 0.5);
            ctx.restore();
          },
        });
      }
    }

    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(tSec * 3.0);
    for (const g of transit.grahas) {
      const dLon = transitDrawLon.get(g.i);
      const isSel = g.i === tracked;
      const isHov = hoveredTarget?.type === 'transit' && hoveredTarget.id === g.i;
      // Staggered organic planetary buoyancy so every orb gently floats above its ecliptic shadow
      const buoy = reduced ? 0 : Math.sin(tSec * 1.75 + g.i * 0.82) * 2.4;
      const elev = (isSel ? 26 + pulse * 2.2 : 18) + buoy;
      const [wx, wy, wz] = lonToWorld(dLon, 178, elev);
      const [gx, gy, gz] = lonToWorld(dLon, 178, 0);
      const p = project(wx, wy, wz, w, h);
      const pg = project(gx, gy, gz, w, h);
      if (!p || !pg) continue;

      const rad = GRAHA_RADII[g.i] * (isSel ? 1.22 : isHov ? 1.14 : 1.0) * p.scale;
      hitTargets.push({type: 'transit', id: g.i, x: p.x, y: p.y, r: Math.max(17, rad + 6), depth: p.depth});

      queue.push({
        depth: p.depth,
        draw: () => {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(pg.x, pg.y, rad * 0.72, rad * 0.32, 0, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.48)' : 'rgba(22, 24, 29, 0.13)';
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(pg.x, pg.y);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = hexToRgba(g.color, isSel || isHov ? 0.78 : 0.30);
          ctx.lineWidth = isSel || isHov ? 1.6 : 1.0;
          ctx.stroke();

          // Breathing solar corona for Surya & luminous aura for all spheres
          const coronaBoost = g.i === 0 ? 0.32 + pulse * 0.16 : 0;
          const auraR = rad * (isSel || isHov ? 2.4 : 1.7 + coronaBoost);
          const aura = ctx.createRadialGradient(p.x, p.y, rad * 0.25, p.x, p.y, auraR);
          aura.addColorStop(0, hexToRgba(g.color, isSel || isHov ? (isDark ? 0.54 : 0.30) : (isDark ? 0.25 + coronaBoost * 0.4 : 0.13)));
          aura.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
          ctx.fill();

          // Shani tilted 3D rings (back arc)
          const ringTilt = -0.32 + (reduced ? 0 : Math.sin(tSec * 0.9) * 0.04);
          if (g.i === 6) {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rad * 1.92, rad * 0.56, ringTilt, Math.PI, Math.PI * 2);
            ctx.strokeStyle = isDark ? 'rgba(147, 197, 253, 0.72)' : 'rgba(29, 78, 216, 0.55)';
            ctx.lineWidth = Math.max(2, 2.6 * p.scale);
            ctx.stroke();
          }

          const spGrad = ctx.createRadialGradient(p.x - rad * 0.34, p.y - rad * 0.36, rad * 0.1, p.x, p.y, rad);
          spGrad.addColorStop(0, mixWhite(g.color, 0.72));
          spGrad.addColorStop(0.45, isDark ? mixWhite(g.color, 0.12) : g.color);
          spGrad.addColorStop(1, isDark ? '#0b1020' : hexToRgba(g.color, 0.92));
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fillStyle = spGrad;
          ctx.fill();

          if (isSel || isHov) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad + 4.5 + (isSel ? pulse * 1.8 : 0), 0, Math.PI * 2);
            ctx.strokeStyle = isDark ? '#fde68a' : '#16181d';
            ctx.lineWidth = isSel ? 2.0 : 1.4;
            ctx.setLineDash(isSel ? [] : [3, 3]);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Shani tilted 3D rings (front arc + subtle orbiting crystal gleam)
          if (g.i === 6) {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rad * 1.92, rad * 0.56, ringTilt, 0, Math.PI);
            ctx.strokeStyle = isDark ? 'rgba(191, 219, 254, 0.92)' : 'rgba(29, 78, 216, 0.78)';
            ctx.lineWidth = Math.max(2, 2.6 * p.scale);
            ctx.stroke();
            if (!reduced) {
              const ga = (tSec * 1.4) % Math.PI;
              const rxR = rad * 1.92 * Math.cos(ga);
              const ryR = rad * 0.56 * Math.sin(ga);
              const gxR = p.x + rxR * Math.cos(ringTilt) - ryR * Math.sin(ringTilt);
              const gyR = p.y + rxR * Math.sin(ringTilt) + ryR * Math.cos(ringTilt);
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(gxR, gyR, 1.9 * p.scale, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          const uiFontT = getLangMeta().cssFont ? `Inter, ${getLangMeta().cssFont}, sans-serif` : 'Inter, sans-serif';
          ctx.font = `800 ${Math.max(8, rad * 0.72).toFixed(1)}px ${uiFontT}`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(grahaShort(g.i) + (g.retro && g.i < 7 ? '*' : ''), p.x, p.y + 0.5);

          const gLbl = grahaName(g.i);
          const pillText = isSel ? `${gLbl} ${Math.floor(g.degInRashi)}°` : gLbl;
          ctx.font = `${isSel ? '800' : '700'} ${Math.max(9.0, (isSel ? 10.6 : 9.4) * p.scale).toFixed(1)}px ${uiFontT}`;
          const tw = ctx.measureText(pillText).width + 12;
          const th = 16 * clamp(p.scale, 0.82, 1.12);
          const py = p.y - rad - th * 0.72 - 3;
          ctx.fillStyle = isSel
            ? (isDark ? 'rgba(234, 88, 12, 0.92)' : '#16181d')
            : isDark ? 'rgba(15, 23, 42, 0.82)' : 'rgba(255, 253, 249, 0.92)';
          ctx.strokeStyle = isSel ? 'rgba(254, 215, 170, 0.75)' : isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(180, 174, 160, 0.75)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(p.x - tw / 2, py - th / 2, tw, th, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isSel ? '#ffffff' : isDark ? '#e2e8f0' : '#1e2430';
          ctx.fillText(pillText, p.x, py + 0.5);
          ctx.restore();
        },
      });
    }

    queue.sort((a, b) => b.depth - a.depth);
    for (const item of queue) item.draw();

    // 10. Center Live Core Medallion
    const cTop = project(0, 4, 0, w, h);
    if (cTop) {
      const mr = 58 * cTop.scale;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cTop.x, cTop.y, mr, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? 'rgba(12, 18, 32, 0.86)' : 'rgba(255, 253, 249, 0.94)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = isDark ? 'rgba(251, 191, 36, 0.42)' : 'rgba(196, 188, 170, 0.9)';
      ctx.stroke();

      const uiFontC = getLangMeta().cssFont ? `Inter, ${getLangMeta().cssFont}, sans-serif` : 'Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.max(9.5, 11.6 * cTop.scale).toFixed(1)}px ${uiFontC}`;
      ctx.fillStyle = isDark ? '#f8fafc' : '#16181d';
      ctx.fillText(grahaName(trackedG.i).toUpperCase(), cTop.x, cTop.y - 16 * cTop.scale);

      ctx.font = `700 ${Math.max(8.2, 9.2 * cTop.scale).toFixed(1)}px ${uiFontC}`;
      ctx.fillStyle = isDark ? '#fb923c' : '#c83e1d';
      ctx.fillText(`${rashiName(trackedG.rashi)} ${trackedG.degFormatted}`, cTop.x, cTop.y - 1 * cTop.scale);

      ctx.font = `700 ${Math.max(7.2, 8.0 * cTop.scale).toFixed(1)}px ${uiFontC}`;
      ctx.fillStyle = isDark ? '#94a3b8' : '#5a606c';
      ctx.fillText(`H${trackedG.house} · ${bhavaShort(trackedG.house).split(' ')[0]}`, cTop.x, cTop.y + 13 * cTop.scale);

      ctx.font = `700 ${Math.max(7.2, 7.9 * cTop.scale).toFixed(1)}px ${uiFontC}`;
      ctx.fillStyle = isDark ? '#22d3ee' : '#0284c7';
      ctx.fillText(`${grahaShort(activeDasha.maha.lord)} · ${grahaShort(activeDasha.antar.subLord)} · ${grahaShort(activeDasha.pratyantarLord)}`, cTop.x, cTop.y + 27 * cTop.scale);
      ctx.restore();
    }

    // Keep hover tooltip live if cursor sits stationary while the sky moves underneath
    if (lastPointerPos && !drag && onHoverInfo) {
      const nextHov = resolveHoverAt(lastPointerPos.lx, lastPointerPos.ly, w, h);
      const changed =
        (nextHov?.type || null) !== (hoveredTarget?.type || null) ||
        (nextHov?.id ?? -1) !== (hoveredTarget?.id ?? -1);
      if (changed) {
        hoveredTarget = nextHov;
        canvas.style.cursor = nextHov?.type === 'transit' || nextHov?.type === 'natal' ? 'pointer' : 'grab';
        onHoverInfo(buildHoverPayload(nextHov, lastPointerPos.clientX, lastPointerPos.clientY));
      }
    }
  }

  function loop(now) {
    if (canvas.isConnected && canvas.offsetParent !== null) {
      drawFrame(now);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  let drag = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('dblclick', () => resetCamera());

  canvas.addEventListener('pointerdown', (e) => {
    lastInteractTs = performance.now();
    drag = {
      x: e.clientX,
      y: e.clientY,
      x0: e.clientX,
      y0: e.clientY,
      mode: e.button === 2 || e.shiftKey ? 'pan' : 'orbit',
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
    if (onHoverInfo) onHoverInfo(null);
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    lastPointerPos = {lx, ly, clientX: e.clientX, clientY: e.clientY};

    if (drag) {
      lastInteractTs = performance.now();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 5) drag.moved = true;

      if (drag.mode === 'pan') {
        targetCam.panX = clamp(targetCam.panX + dx, -280, 280);
        targetCam.panY = clamp(targetCam.panY + dy, -220, 220);
      } else {
        const dq = quatMul(quatAxisAngle(1, 0, 0, dy * 0.0072), quatAxisAngle(0, 1, 0, dx * 0.0072));
        targetQ = quatNorm(quatMul(dq, targetQ));
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      return;
    }

    const nextHov = resolveHoverAt(lx, ly, rect.width, rect.height);
    hoveredTarget = nextHov;
    canvas.style.cursor = nextHov?.type === 'transit' || nextHov?.type === 'natal' ? 'pointer' : 'grab';
    if (onHoverInfo) {
      onHoverInfo(buildHoverPayload(nextHov, e.clientX, e.clientY));
    }
  });

  canvas.addEventListener('pointerleave', () => {
    lastPointerPos = null;
    hoveredTarget = null;
    if (onHoverInfo) onHoverInfo(null);
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const wasClick = !drag.moved;
    drag = null;
    lastInteractTs = performance.now();
    if (wasClick) {
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      const hit = resolveHoverAt(lx, ly, rect.width, rect.height);
      if (hit && (hit.type === 'transit' || hit.type === 'natal') && onSelectGraha) {
        onSelectGraha(hit.id);
      }
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomBy(e.deltaY * 0.42);
    },
    {passive: false},
  );

  return {
    setState,
    setPreset,
    resetCamera,
    zoomBy,
    resetTrails,
    getMatrix: () => [...rotMat],
    getHitTargets: () => hitTargets.map((ht) => ({...ht})),
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
