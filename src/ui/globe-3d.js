// Gamified 3D Interactive Earth Globe Region Selector (Pure HTML5 2D-Projected 3D Sphere)
// - Renders real Natural Earth 110m country polygons (177 countries) with live hover & click-to-toggle
// - Supports zooming in to display clickable State / Prefecture / County / District beacons
// - Animates glowing 3D great-circle resonance arcs from your birthplace to selected regions & Best Match
// - Unified Dark / Light theme, smooth fly-to continent presets, custom Pin Drop mode & reduced-motion support

import {clamp} from '../engine/ephemeris.js';
import {loadGeoCore, loadWorldCoastlines} from '../engine/geo-atlas.js';
import {isDarkTheme} from './theme.js';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export const CONTINENT_VIEWS = [
  {id: 'world', label: 'World', lat: 20, lon: 55, zoom: 1.0},
  {id: 'IN', label: 'India', lat: 21, lon: 79, zoom: 2.35},
  {id: 'Asia', label: 'Asia', lat: 28, lon: 108, zoom: 1.55},
  {id: 'Europe', label: 'Europe', lat: 50, lon: 14, zoom: 2.05},
  {id: 'Americas', label: 'Americas', lat: 22, lon: -92, zoom: 1.35},
  {id: 'Africa', label: 'Africa', lat: 4, lon: 20, zoom: 1.55},
  {id: 'Oceania', label: 'Oceania', lat: -25, lon: 138, zoom: 1.9},
];

function latLonToVec3(latDeg, lonDeg) {
  const la = latDeg * D2R;
  const lo = lonDeg * D2R;
  const cl = Math.cos(la);
  return [cl * Math.sin(lo), Math.sin(la), cl * Math.cos(lo)];
}

// Point-in-ring ray-casting on flat [lon, lat, ...] ring
function pointInRing(lon, lat, flat) {
  let inside = false;
  const n = flat.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = flat[i * 2];
    const yi = flat[i * 2 + 1];
    const xj = flat[j * 2];
    const yj = flat[j * 2 + 1];
    // Skip antimeridian wrap segments
    if (Math.abs(xi - xj) > 180) continue;
    const intersect = (yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function createGlobe3D(
  container,
  {
    mode = 'multi', // 'multi' (Hypothetical Lab) | 'single' (Birth Location Picker)
    compact = false,
    onToggleCountry,
    onToggleAdmin,
    onDropPin,
    onInspectCountry,
    onPickLocation,
  },
) {
  const isSingle = mode === 'single';
  const wrap = document.createElement('div');
  wrap.className = `globe-stage ${compact ? 'globe-compact' : ''}`;
  wrap.innerHTML = `
    <canvas class="globe-canvas" aria-label="${
      isSingle
        ? 'Interactive 3D Earth Globe — drag to spin, scroll to zoom in, click anywhere to set birth location'
        : 'Interactive 3D Earth Globe — drag to spin, click any country or beacon to select or deselect'
    }"></canvas>
    <div class="globe-tip" hidden role="tooltip"></div>
    <div class="globe-hud-top">
      <div class="globe-quick-views">
        ${CONTINENT_VIEWS.map((v) => `<button type="button" class="globe-chip" data-gview="${v.id}">${v.label}</button>`).join('')}
      </div>
      <div class="globe-tools">
        ${isSingle ? '' : `<button type="button" class="globe-chip" data-gmode="pin" aria-pressed="false" title="Click anywhere on the globe to drop a custom coordinate pin">Pin Drop</button>`}
        <button type="button" class="globe-chip" data-gzoom="0.48" aria-label="Zoom in">＋</button>
        <button type="button" class="globe-chip" data-gzoom="-0.48" aria-label="Zoom out">－</button>
        <button type="button" class="globe-chip" data-greset="1" title="Reset globe view">↺</button>
      </div>
    </div>
    <div class="globe-hud-foot">
      <span class="globe-hint">${
        isSingle
          ? 'Drag to spin · Scroll/＋ to zoom in · Click any spot or beacon to pin birthplace'
          : 'Drag to spin 360° · Click any country or beacon to toggle · Scroll to zoom'
      }</span>
      <span class="globe-legend" id="globeFootBadge">${
        isSingle
          ? `<i style="background:#f97316"></i>Birth Pin`
          : `<i style="background:#f97316"></i>Birthplace <i style="background:#f59e0b"></i>Selected <i style="background:#10b981"></i>Best Cohort`
      }</span>
    </div>
  `;
  container.appendChild(wrap);

  const canvas = wrap.querySelector('.globe-canvas');
  const ctx = canvas.getContext('2d');
  const tipEl = wrap.querySelector('.globe-tip');
  const pinBtn = wrap.querySelector('[data-gmode="pin"]');
  const footBadge = wrap.querySelector('#globeFootBadge');

  let coastlines = null;
  let geoCore = null;
  let destroyed = false;
  let rafId = null;

  // Camera state (center lon/lat facing viewer)
  let rotLon = 78;
  let rotLat = 20;
  let zoom = 1.15;
  let targetLon = 78;
  let targetLat = 20;
  let targetZoom = 1.15;
  let pinMode = false;

  // External reactive state
  let state = {
    home: {name: 'Birthplace', lat: 20.59, lon: 78.96},
    targets: isSingle ? [] : [{kind: 'world', key: 'world', label: 'Entire World'}],
    inspectCc: isSingle ? 'IN' : null,
    results: null,
  };

  let hovered = null; // {kind: 'match'|'admin'|'country', ...}
  let lastInteractTs = 0;
  let drag = null;
  let hitBeacons = []; // populated each frame [{kind, x, y, r, data}]
  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const startTs = performance.now();

  // Subtle decorative stars for dark mode
  const stars = Array.from({length: 70}, (_, i) => ({
    x: ((i * 73.13) % 100) / 100,
    y: ((i * 41.79) % 100) / 100,
    r: 0.6 + (i % 3) * 0.45,
    ph: i * 0.9,
  }));

  Promise.all([loadWorldCoastlines(), loadGeoCore()])
    .then(([cl, core]) => {
      coastlines = cl;
      geoCore = core;
    })
    .catch(() => {});

  function projectVec3(vx, vy, vz, cosLon, sinLon, cosLat, sinLat, cx, cy, R) {
    // Rotate around Y by -rotLon
    const x1 = vx * cosLon - vz * sinLon;
    const z1 = vx * sinLon + vz * cosLon;
    const y1 = vy;
    // Rotate around X by +rotLat
    const y2 = y1 * cosLat - z1 * sinLat;
    const z2 = y1 * sinLat + z1 * cosLat;
    return {
      x: cx + x1 * R,
      y: cy - y2 * R,
      z: z2, // > 0 means front hemisphere
    };
  }

  function screenToLatLon(lx, ly, w, h) {
    const cx = w * 0.5;
    const cy = h * 0.52;
    const baseR = Math.min(w, h) * 0.41;
    const R = baseR * zoom;
    const sx = (lx - cx) / R;
    const sy = -(ly - cy) / R;
    const d2 = sx * sx + sy * sy;
    if (d2 > 1) return null;
    const sz = Math.sqrt(1 - d2);

    const laR = rotLat * D2R;
    const loR = rotLon * D2R;
    const cosLa = Math.cos(laR);
    const sinLa = Math.sin(laR);
    const cosLo = Math.cos(loR);
    const sinLo = Math.sin(loR);

    // Inverse rotate X by -rotLat
    const y1 = sy * cosLa + sz * sinLa;
    const z1 = -sy * sinLa + sz * cosLa;
    const x1 = sx;
    // Inverse rotate Y by +rotLon
    const vx = x1 * cosLo + z1 * sinLo;
    const vz = -x1 * sinLo + z1 * cosLo;
    const vy = y1;

    const lat = Math.asin(clamp(vy, -1, 1)) * R2D;
    const lon = Math.atan2(vx, vz) * R2D;
    return {lat, lon};
  }

  function resolveHover(lx, ly, w, h) {
    // 1. Check clickable beacons first (Matches -> Admins/Pins -> Home)
    for (let i = hitBeacons.length - 1; i >= 0; i--) {
      const b = hitBeacons[i];
      if (Math.hypot(lx - b.x, ly - b.y) <= b.r) return b;
    }
    // 2. Inverse sphere hit -> Natural Earth country polygon
    const ll = screenToLatLon(lx, ly, w, h);
    if (!ll) return null;
    if (coastlines) {
      for (const c of coastlines) {
        if (!c.cc) continue;
        for (const ring of c.rings) {
          if (pointInRing(ll.lon, ll.lat, ring)) {
            const meta = geoCore?.countryByCc.get(c.cc);
            return {
              kind: 'country',
              cc: c.cc,
              name: meta?.name || c.name,
              meta,
              lat: ll.lat,
              lon: ll.lon,
            };
          }
        }
      }
    }
    return {kind: 'ocean', lat: ll.lat, lon: ll.lon};
  }

  function buildSelectedSets() {
    const isWorld = state.targets.some((t) => t.kind === 'world');
    const selectedCcs = new Set();
    const partialCcs = new Set();
    const selectedAdminKeys = new Set();
    const selectedPins = [];

    for (const t of state.targets) {
      if (t.kind === 'country') selectedCcs.add(t.cc);
      else if (t.kind === 'admin') {
        selectedAdminKeys.add(`${t.cc}:${t.code}`);
        partialCcs.add(t.cc);
      } else if (t.kind === 'city' || t.kind === 'pin') {
        if (t.cc) partialCcs.add(t.cc);
        selectedPins.push(t);
      }
    }
    return {isWorld, selectedCcs, partialCcs, selectedAdminKeys, selectedPins};
  }

  function drawGreatCircleArc(vA, vB, cosLo, sinLo, cosLa, sinLa, cx, cy, R, color, width, tSec, reduced, bright = false) {
    const dot = clamp(vA[0] * vB[0] + vA[1] * vB[1] + vA[2] * vB[2], -1, 1);
    const omega = Math.acos(dot);
    if (omega < 0.02) return;
    const sinOm = Math.sin(omega);
    const steps = 28;
    const lift = Math.min(0.32, 0.08 + omega * 0.11);

    ctx.save();
    ctx.beginPath();
    let started = false;
    const screenPts = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const w0 = Math.sin((1 - u) * omega) / sinOm;
      const w1 = Math.sin(u * omega) / sinOm;
      const alt = 1 + lift * Math.sin(u * Math.PI);
      const vx = (w0 * vA[0] + w1 * vB[0]) * alt;
      const vy = (w0 * vA[1] + w1 * vB[1]) * alt;
      const vz = (w0 * vA[2] + w1 * vB[2]) * alt;
      const p = projectVec3(vx, vy, vz, cosLo, sinLo, cosLa, sinLa, cx, cy, R);
      screenPts.push(p);
      if (p.z > -0.05) {
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      } else {
        started = false;
      }
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Animated traveling light pulse along the arc
    if (!reduced) {
      const uPulse = (tSec * (bright ? 0.55 : 0.36) + (vB[0] + 1) * 0.5) % 1;
      const idx = Math.min(steps - 1, Math.floor(uPulse * steps));
      const p = screenPts[idx];
      if (p && p.z > 0.02) {
        ctx.fillStyle = bright ? '#d1fae5' : '#fef3c7';
        ctx.beginPath();
        ctx.arc(p.x, p.y, bright ? 3.2 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function updateTip(hov, clientX, clientY) {
    if (!hov || hov.kind === 'ocean') {
      if (!tipEl.hidden) tipEl.hidden = true;
      return;
    }
    const {selectedCcs, selectedAdminKeys} = buildSelectedSets();
    let html = '';
    if (hov.kind === 'match') {
      const m = hov.data;
      html = `
        <div class="globe-tip-tag" style="color:${hov.isBest ? '#10b981' : '#38bdf8'}">${hov.isBest ? 'STRONGEST COHORT WINDOW' : `TOP COHORT #${hov.rank}`}</div>
        <div class="globe-tip-title">${m.regionSummary || m.placeName}</div>
        <div class="globe-tip-sub">Score <b>${m.scoreRange || m.score}</b> · Guna <b>${m.gunaRange || m.guna36}/36</b> · ${m.dateWindow || m.displayDate} (${m.timeWindow || m.timeStr})</div>
      `;
    } else if (hov.kind === 'admin') {
      const a = hov.data;
      const on = selectedAdminKeys.has(`${a.cc}:${a.code}`);
      html = `
        <div class="globe-tip-tag">${a.adminLabel.toUpperCase()} · ${a.countryName}</div>
        <div class="globe-tip-title">${a.name}</div>
        <div class="globe-tip-sub">${isSingle ? 'Click to set birth pin here' : on ? 'Selected — click beacon to deselect' : 'Click beacon to select'} · UTC${a.tz >= 0 ? '+' : ''}${a.tz}</div>
      `;
    } else if (hov.kind === 'pin') {
      const t = hov.data;
      html = `
        <div class="globe-tip-tag">SELECTED TARGET</div>
        <div class="globe-tip-title">${t.label || t.name}</div>
        <div class="globe-tip-sub">Click beacon to remove</div>
      `;
    } else if (hov.kind === 'country') {
      const on = selectedCcs.has(hov.cc);
      const adms = hov.meta?.adminCount || 0;
      const lbl = hov.meta?.adminLabel || 'Region';
      html = `
        <div class="globe-tip-tag">${hov.cc} · ${hov.meta?.continent || 'COUNTRY'}</div>
        <div class="globe-tip-title">${hov.name}</div>
        <div class="globe-tip-sub">${adms > 0 ? `${adms} ${lbl}s · ` : ''}${isSingle ? `Click to place birth pin (${hov.lat.toFixed(1)}°, ${hov.lon.toFixed(1)}°)` : pinMode ? 'Click to drop custom pin here' : on ? 'Selected — click to deselect' : 'Click to select'}</div>
      `;
    }
    if (!html) {
      tipEl.hidden = true;
      return;
    }
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const rect = wrap.getBoundingClientRect();
    const tw = tipEl.offsetWidth || 210;
    const th = tipEl.offsetHeight || 66;
    let x = clientX - rect.left + 14;
    let y = clientY - rect.top - th - 12;
    if (x + tw > rect.width - 10) x = clientX - rect.left - tw - 14;
    if (y < 46) y = clientY - rect.top + 16;
    x = clamp(x, 8, Math.max(8, rect.width - tw - 8));
    y = clamp(y, 44, Math.max(44, rect.height - th - 8));
    tipEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  function drawFrame(now) {
    if (destroyed) return;
    const dark = isDarkTheme();
    const reduced = mqReduced.matches;
    const tSec = (now - startTs) * 0.001;

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Gentle idle planetary rotation when untouched & not hovering/zoomed-in
    if (!reduced && !drag && !hovered && now - lastInteractTs > 1800 && targetZoom < 1.55) {
      targetLon += 0.06;
    }

    // Smooth camera interpolation (shortest longitudinal arc)
    let dLon = ((targetLon - rotLon + 540) % 360) - 180;
    rotLon += dLon * 0.14;
    rotLat += (targetLat - rotLat) * 0.14;
    zoom += (targetZoom - zoom) * 0.14;

    const cx = w * 0.5;
    const cy = h * 0.52;
    const baseR = Math.min(w, h) * 0.41;
    const R = baseR * zoom;

    const loR = rotLon * D2R;
    const laR = rotLat * D2R;
    const cosLo = Math.cos(loR);
    const sinLo = Math.sin(loR);
    const cosLa = Math.cos(laR);
    const sinLa = Math.sin(laR);

    // 1. Space Backdrop
    const bgGrad = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, Math.max(w, h) * 0.85);
    if (dark) {
      bgGrad.addColorStop(0, '#0f1b33');
      bgGrad.addColorStop(0.55, '#09101f');
      bgGrad.addColorStop(1, '#050811');
    } else {
      bgGrad.addColorStop(0, '#eef4fb');
      bgGrad.addColorStop(0.6, '#e2ebf5');
      bgGrad.addColorStop(1, '#d5e1ee');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    if (dark) {
      for (const s of stars) {
        const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(tSec * 1.1 + s.ph));
        ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Atmospheric Outer Halo & Earth Ocean Sphere
    const haloGrad = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.18);
    haloGrad.addColorStop(0, dark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(2, 132, 199, 0.16)');
    haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    const oceanGrad = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.08, cx, cy, R * 1.05);
    if (dark) {
      oceanGrad.addColorStop(0, '#17325c');
      oceanGrad.addColorStop(0.65, '#0c1c38');
      oceanGrad.addColorStop(1, '#060f20');
    } else {
      oceanGrad.addColorStop(0, '#dbeafe');
      oceanGrad.addColorStop(0.68, '#bfdbfe');
      oceanGrad.addColorStop(1, '#93c5fd');
    }
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // 3. Subtle Graticule Lines (Lat/Lon Grid every 30 deg)
    ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(30, 58, 138, 0.10)';
    ctx.lineWidth = 0.8;
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let st = false;
      for (let lon = -180; lon <= 180; lon += 8) {
        const [vx, vy, vz] = latLonToVec3(lat, lon);
        const p = projectVec3(vx, vy, vz, cosLo, sinLo, cosLa, sinLa, cx, cy, R);
        if (p.z > 0) {
          if (!st) { ctx.moveTo(p.x, p.y); st = true; }
          else ctx.lineTo(p.x, p.y);
        } else st = false;
      }
      ctx.stroke();
    }
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let st = false;
      for (let lat = -85; lat <= 85; lat += 6) {
        const [vx, vy, vz] = latLonToVec3(lat, lon);
        const p = projectVec3(vx, vy, vz, cosLo, sinLo, cosLa, sinLa, cx, cy, R);
        if (p.z > 0) {
          if (!st) { ctx.moveTo(p.x, p.y); st = true; }
          else ctx.lineTo(p.x, p.y);
        } else st = false;
      }
      ctx.stroke();
    }

    // 4. Natural Earth 110m Country Polygons (Interactive Selection & Hover Glow!)
    const {isWorld, selectedCcs, partialCcs, selectedAdminKeys, selectedPins} = buildSelectedSets();
    if (coastlines) {
      for (const c of coastlines) {
        const isSel = selectedCcs.has(c.cc);
        const isPart = partialCcs.has(c.cc);
        const isInsp = state.inspectCc && c.cc === state.inspectCc;
        const isHov = hovered?.kind === 'country' && hovered.cc === c.cc;

        let fill = dark ? '#1e3a52' : '#d6e3cf';
        let stroke = dark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(71, 85, 105, 0.30)';
        let lw = 0.7;

        if (isWorld) {
          fill = dark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(14, 165, 233, 0.22)';
          stroke = dark ? 'rgba(56, 189, 248, 0.42)' : 'rgba(2, 132, 199, 0.42)';
        }
        if (isPart) {
          fill = dark ? 'rgba(245, 158, 11, 0.30)' : 'rgba(217, 119, 6, 0.26)';
          stroke = dark ? 'rgba(251, 191, 36, 0.72)' : 'rgba(180, 83, 9, 0.68)';
          lw = 1.1;
        }
        if (isSel) {
          fill = dark ? 'rgba(245, 158, 11, 0.58)' : 'rgba(234, 88, 12, 0.46)';
          stroke = dark ? '#fde68a' : '#c2410c';
          lw = 1.4;
        }
        if (isInsp) {
          stroke = dark ? '#22d3ee' : '#0284c7';
          lw = 1.7;
        }
        if (isHov) {
          fill = isSel
            ? (dark ? 'rgba(251, 191, 36, 0.78)' : 'rgba(234, 88, 12, 0.65)')
            : (dark ? 'rgba(56, 189, 248, 0.48)' : 'rgba(2, 132, 199, 0.36)');
          stroke = dark ? '#f8fafc' : '#0f172a';
          lw = 1.6;
        }

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;

        for (const pts of c.rings3d) {
          const n = pts.length / 3;
          let visibleCount = 0;
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < n; i++) {
            const p = projectVec3(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], cosLo, sinLo, cosLa, sinLa, cx, cy, R);
            if (p.z > -0.04) {
              visibleCount++;
              if (!started) { ctx.moveTo(p.x, p.y); started = true; }
              else ctx.lineTo(p.x, p.y);
            } else if (started) {
              // Clamp horizon edge cleanly
              const len = Math.hypot(p.x - cx, p.y - cy) || 1;
              ctx.lineTo(cx + ((p.x - cx) / len) * R, cy + ((p.y - cy) / len) * R);
            }
          }
          if (visibleCount >= 3) {
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
      }
    }

    ctx.restore(); // End sphere clip so arcs & elevated beacons can arch above Earth's horizon!

    // Outer crisp rim highlight
    ctx.strokeStyle = dark ? 'rgba(125, 211, 252, 0.38)' : 'rgba(2, 132, 199, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Great-Circle Resonance Arcs & Interactive Beacons
    hitBeacons = [];
    const homeVec = latLonToVec3(state.home.lat, state.home.lon);
    const homeProj = projectVec3(homeVec[0], homeVec[1], homeVec[2], cosLo, sinLo, cosLa, sinLa, cx, cy, R);

    // Draw resonance arcs from Home to selected targets (cap at 18 arcs for visual clarity)
    const arcNodes = [];
    if (!isWorld) {
      for (const t of state.targets) {
        if (Number.isFinite(t.lat) && Number.isFinite(t.lon)) {
          arcNodes.push({lat: t.lat, lon: t.lon});
        }
        if (arcNodes.length >= 16) break;
      }
    } else if (state.results?.topMatches) {
      for (const m of state.results.topMatches.slice(0, 6)) {
        arcNodes.push({lat: m.lat, lon: m.lon});
      }
    }

    for (const an of arcNodes) {
      const vB = latLonToVec3(an.lat, an.lon);
      drawGreatCircleArc(
        homeVec,
        vB,
        cosLo,
        sinLo,
        cosLa,
        sinLa,
        cx,
        cy,
        R,
        dark ? 'rgba(251, 191, 36, 0.42)' : 'rgba(217, 119, 6, 0.45)',
        1.25,
        tSec,
        reduced,
        false,
      );
    }

    // Best match radiant emerald great-circle arc
    if (state.results?.best) {
      const b = state.results.best;
      const vBest = latLonToVec3(b.lat, b.lon);
      drawGreatCircleArc(
        homeVec,
        vBest,
        cosLo,
        sinLo,
        cosLa,
        sinLa,
        cx,
        cy,
        R,
        dark ? 'rgba(16, 185, 129, 0.85)' : 'rgba(5, 150, 105, 0.82)',
        2.2,
        tSec,
        reduced,
        true,
      );
    }

    // Subdivision beacons for the inspected country (e.g. all 47 Japanese Prefectures or 36 Indian States!)
    if (state.inspectCc && geoCore) {
      const adms = geoCore.adminsByCc.get(state.inspectCc) || [];
      for (const a of adms) {
        const [vx, vy, vz] = latLonToVec3(a.lat, a.lon);
        const p = projectVec3(vx, vy, vz, cosLo, sinLo, cosLa, sinLa, cx, cy, R);
        if (p.z <= 0.04) continue;
        const on = selectedAdminKeys.has(`${a.cc}:${a.code}`);
        const isHov = hovered?.kind === 'admin' && hovered.data.cc === a.cc && hovered.data.code === a.code;
        const rad = on ? 5.2 : isHov ? 4.8 : 3.2;

        ctx.save();
        if (on) {
          const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(tSec * 3.4 + a.idx);
          ctx.strokeStyle = dark ? 'rgba(251, 191, 36, 0.55)' : 'rgba(217, 119, 6, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad + 3 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = on ? '#f59e0b' : isHov ? '#22d3ee' : dark ? 'rgba(125, 211, 252, 0.82)' : 'rgba(2, 132, 199, 0.78)';
        ctx.strokeStyle = dark ? '#09101f' : '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (on || isHov) {
          ctx.font = '700 10px Inter, sans-serif';
          const lbl = a.name.replace(/\s+Prefecture$/i, '');
          const lw2 = ctx.measureText(lbl).width + 8;
          ctx.fillStyle = dark ? 'rgba(9, 16, 31, 0.84)' : 'rgba(255, 253, 249, 0.92)';
          ctx.beginPath();
          ctx.roundRect(p.x - lw2 / 2, p.y - rad - 16, lw2, 13, 4);
          ctx.fill();
          ctx.fillStyle = on ? (dark ? '#fde68a' : '#9a3412') : (dark ? '#f8fafc' : '#0f172a');
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, p.x, p.y - rad - 9.5);
        }
        ctx.restore();

        hitBeacons.push({kind: 'admin', x: p.x, y: p.y, r: Math.max(9, rad + 5), data: a});
      }
    }

    // Selected explicit city / custom pin beacons
    for (const t of selectedPins) {
      const [vx, vy, vz] = latLonToVec3(t.lat, t.lon);
      const p = projectVec3(vx, vy, vz, cosLo, sinLo, cosLa, sinLa, cx, cy, R);
      if (p.z <= 0.04) continue;
      ctx.save();
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      hitBeacons.push({kind: 'pin', x: p.x, y: p.y, r: 10, data: t});
    }

    // Search Result Beacons (Top Matches & Absolute Best Crown)
    if (state.results?.topMatches) {
      state.results.topMatches.slice(0, 8).forEach((m, idx) => {
        const [vx, vy, vz] = latLonToVec3(m.lat, m.lon);
        const p = projectVec3(vx, vy, vz, cosLo, sinLo, cosLa, sinLa, cx, cy, R);
        if (p.z <= 0.04) return;
        const isBest = idx === 0;
        const rad = isBest ? 6.5 : 4.2;
        ctx.save();
        if (isBest) {
          const pulse = reduced ? 0.5 : (tSec * 1.4) % 1;
          ctx.strokeStyle = `rgba(16, 185, 129, ${(0.85 * (1 - pulse)).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad + pulse * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = isBest ? '#10b981' : '#38bdf8';
        ctx.strokeStyle = dark ? '#050811' : '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (isBest) {
          ctx.font = '800 10px Inter, sans-serif';
          ctx.fillStyle = dark ? '#a7f3d0' : '#065f46';
          ctx.textAlign = 'center';
          ctx.fillText(`★ ${m.score}`, p.x, p.y - rad - 5);
        }
        ctx.restore();
        hitBeacons.push({kind: 'match', isBest, rank: idx + 1, x: p.x, y: p.y, r: rad + 6, data: m});
      });
    }

    // Home Birthplace Beacon (Always unmistakable warm orange)
    if (homeProj.z > 0.02) {
      const pulse = reduced ? 0.4 : 0.5 + 0.5 * Math.sin(tSec * 2.6);
      ctx.save();
      ctx.strokeStyle = `rgba(249, 115, 22, ${(0.35 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(homeProj.x, homeProj.y, 9 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(homeProj.x, homeProj.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function loop(now) {
    if (destroyed) return;
    if (canvas.isConnected && canvas.offsetParent !== null) {
      drawFrame(now);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  // Pointer orbit & click-to-toggle interaction (single clean set of listeners!)
  canvas.addEventListener('pointerdown', (e) => {
    lastInteractTs = performance.now();
    drag = {x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false};
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    if (drag) {
      lastInteractTs = performance.now();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 5) drag.moved = true;
      const sens = 0.34 / Math.max(0.8, zoom);
      targetLon -= dx * sens;
      targetLat = clamp(targetLat + dy * sens, -78, 78);
      drag.x = e.clientX;
      drag.y = e.clientY;
      tipEl.hidden = true;
      return;
    }

    const h = resolveHover(lx, ly, rect.width, rect.height);
    hovered = h;
    canvas.style.cursor = isSingle || pinMode
      ? 'crosshair'
      : h && h.kind !== 'ocean'
        ? 'pointer'
        : 'grab';
    updateTip(h, e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerleave', () => {
    hovered = null;
    tipEl.hidden = true;
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const wasClick = !drag.moved;
    drag = null;
    lastInteractTs = performance.now();
    if (!wasClick) return;

    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    if (isSingle) {
      const hit = resolveHover(lx, ly, rect.width, rect.height);
      if (hit && hit.kind === 'admin') {
        const a = hit.data;
        state.home = {name: `${a.name}, ${a.countryName}`, lat: a.lat, lon: a.lon};
        state.inspectCc = a.cc;
        targetLat = a.lat;
        targetLon = a.lon;
        if (targetZoom < 2.2) targetZoom = 2.4;
        if (footBadge) footBadge.innerHTML = `<i style="background:#f97316"></i>${a.lat.toFixed(2)}°, ${a.lon.toFixed(2)}°`;
        if (onPickLocation) onPickLocation({lat: a.lat, lon: a.lon, name: `${a.name}, ${a.countryName}`, tz: a.tz, cc: a.cc});
        return;
      }
      const ll = screenToLatLon(lx, ly, rect.width, rect.height);
      if (ll) {
        const ccHit = hit?.kind === 'country' ? hit.cc : state.inspectCc;
        state.home = {name: `${ll.lat.toFixed(2)}°, ${ll.lon.toFixed(2)}°`, lat: ll.lat, lon: ll.lon};
        if (ccHit) state.inspectCc = ccHit;
        if (footBadge) footBadge.innerHTML = `<i style="background:#f97316"></i>${ll.lat.toFixed(2)}°, ${ll.lon.toFixed(2)}°`;
        if (onPickLocation) onPickLocation({lat: ll.lat, lon: ll.lon, cc: ccHit || ''});
      }
      return;
    }

    if (pinMode) {
      const ll = screenToLatLon(lx, ly, rect.width, rect.height);
      if (ll && onDropPin) onDropPin(ll.lat, ll.lon);
      return;
    }

    const hit = resolveHover(lx, ly, rect.width, rect.height);
    if (!hit || hit.kind === 'ocean') return;
    if (hit.kind === 'admin' && onToggleAdmin) {
      onToggleAdmin(hit.data);
    } else if (hit.kind === 'pin' && onToggleAdmin) {
      onToggleAdmin(hit.data);
    } else if (hit.kind === 'country') {
      if (e.shiftKey && onInspectCountry) onInspectCountry(hit.cc);
      else if (onToggleCountry) onToggleCountry(hit.cc);
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      lastInteractTs = performance.now();
      targetZoom = clamp(targetZoom - e.deltaY * 0.0018, 0.92, isSingle ? 6.5 : 4.2);
    },
    {passive: false},
  );

  wrap.addEventListener('click', (e) => {
    const gv = e.target.closest('[data-gview]')?.dataset.gview;
    if (gv) {
      const spec = CONTINENT_VIEWS.find((v) => v.id === gv);
      if (spec) {
        lastInteractTs = performance.now();
        targetLat = spec.lat;
        targetLon = spec.lon;
        targetZoom = spec.zoom;
        if (isSingle && gv === 'IN') state.inspectCc = 'IN';
      }
      return;
    }
    const gz = e.target.closest('[data-gzoom]')?.dataset.gzoom;
    if (gz !== undefined) {
      lastInteractTs = performance.now();
      targetZoom = clamp(targetZoom + Number(gz), 0.92, isSingle ? 6.5 : 4.2);
      return;
    }
    if (e.target.closest('[data-greset]')) {
      lastInteractTs = performance.now();
      targetLat = state.home.lat || 20;
      targetLon = state.home.lon || 78;
      targetZoom = isSingle ? 1.45 : 1.15;
      return;
    }
    if (pinBtn && e.target.closest('[data-gmode="pin"]')) {
      pinMode = !pinMode;
      pinBtn.setAttribute('aria-pressed', String(pinMode));
      pinBtn.classList.toggle('active', pinMode);
      canvas.style.cursor = pinMode ? 'crosshair' : 'grab';
    }
  });

  return {
    el: wrap,
    setState(next) {
      state = {...state, ...next};
    },
    setPin(lat, lon, z = null, cc = null) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      lastInteractTs = performance.now();
      state.home = {...state.home, lat, lon};
      if (cc) state.inspectCc = cc;
      targetLat = clamp(lat, -76, 76);
      targetLon = lon;
      if (z !== null) targetZoom = clamp(z, 1.0, isSingle ? 6.5 : 4.2);
      if (isSingle && footBadge) {
        footBadge.innerHTML = `<i style="background:#f97316"></i>${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
      }
    },
    flyTo(lat, lon, z = 2.0) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      lastInteractTs = performance.now();
      targetLat = clamp(lat, -76, 76);
      targetLon = lon;
      targetZoom = clamp(z, 0.95, isSingle ? 6.5 : 4.2);
    },
    draw() {
      drawFrame(performance.now());
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
