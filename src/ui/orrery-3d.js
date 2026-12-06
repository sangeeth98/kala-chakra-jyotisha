// Gamified True-3D Perspective Kala-Chakra Celestial Orrery (60 FPS HiDPI Canvas Engine)
// Zero glass domes, zero exploded CAD cutaways — pure luminous interactive 3D Vedic astrolabe
// with non-reversed orbit/pan/zoom, 3D extruded Ashtakavarga Bindu pillars, tilted Saturn rings,
// dynamic motion trails during period warps, selective 3D Drishti light arcs, and clickable 3D orbs.

import {BHAVA_DOMAINS, D2R, GRAHAS, mod, NAKSHATRAS, RASHIS} from '../engine/ephemeris.js';

const CAMERA_PRESETS = {
  orrery: {yaw: 0.42, pitch: 0.66, dist: 760, panX: 0, panY: 16},
  top: {yaw: 0.0, pitch: 1.46, dist: 740, panX: 0, panY: 0},
  horizon: {yaw: 0.55, pitch: 0.28, dist: 720, panX: 0, panY: 36},
};

// Seed deterministic starfield once so cosmos backdrop never flickers
const STARS = Array.from({length: 140}, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 71.9) * 43758.5453;
  return {
    x: s1 - Math.floor(s1),
    y: s2 - Math.floor(s2),
    r: 0.6 + (s3 - Math.floor(s3)) * 1.4,
    phase: (i * 0.73) % (Math.PI * 2),
  };
});

// Planet visual sizing & shading radii (in 3D world units)
const GRAHA_RADII = [14.5, 11.5, 9.8, 8.8, 14.0, 10.8, 12.2, 10.2, 9.6];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

// Brighten hex color slightly for luminous glow in dark cosmos mode
function mixWhite(hex, amt) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) + (255 - ((n >> 16) & 255)) * amt));
  const g = Math.min(255, Math.round(((n >> 8) & 255) + (255 - ((n >> 8) & 255)) * amt));
  const b = Math.min(255, Math.round((n & 255) + (255 - (n & 255)) * amt));
  return `rgb(${r},${g},${b})`;
}

export function createOrrery3D(canvas, {onSelectGraha, onHoverGraha}) {
  const ctx = canvas.getContext('2d');

  // Camera state (target vs smoothed current for silky spring damping)
  const cam = {...CAMERA_PRESETS.orrery};
  const targetCam = {...CAMERA_PRESETS.orrery};
  let focusMode = false;

  // Render inputs updated by Cockpit
  let astro = null;
  let tracked = 4;
  let theme = 'cosmos'; // 'cosmos' | 'studio'
  let opts = {
    showNatal: true,
    showDrishti: true,
    showBindus: true,
    showTrails: true,
    showNakshatras: true,
    alignLagnaEast: true,
  };

  // Dynamic planetary trail ring buffers (store recent sidereal longitudes during scrubbing/warping)
  const trails = Array.from({length: 9}, () => []);
  let lastLonSnap = null;

  // Hitboxes computed each frame for direct 3D clicking & hover cursor
  let hitTargets = [];
  let hoveredGraha = -1;
  let rafId = null;
  let startTs = performance.now();

  // Perspective 3D projection:
  // World plane: X right, Z depth toward viewer, Y up.
  // Rotation order: yaw around Y, then pitch around X.
  function project(wx, wy, wz, w, h, fov = 820) {
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);

    // Rotate around Y (yaw)
    const x1 = wx * cy - wz * sy;
    const z1 = wx * sy + wz * cy;
    // Rotate around X (pitch: positive pitch looks down from above)
    const y2 = wy * cp - z1 * sp;
    const z2 = wy * sp + z1 * cp;

    const depth = cam.dist + z2;
    if (depth < 40) return null;
    // Adapt FOV smoothly on iPad Portrait / narrower large screens so the entire 3D astrolabe fits between HUD wings
    const fitScale = w < 960 ? 0.66 : w < 1260 ? 0.84 : 1.0;
    const scale = (fov * fitScale) / depth;
    return {
      x: w * 0.5 + cam.panX + x1 * scale,
      y: h * 0.5 + cam.panY - y2 * scale,
      scale,
      depth,
    };
  }

  // Convert Sidereal longitude (deg) + radial distance (R) + elevation (Y) to 3D world coords
  function lonToWorld(lonDeg, r, y = 0) {
    const lagnaOffset = opts.alignLagnaEast && astro ? 180 + astro.natal.lagna.lon : -90;
    const ang = (lagnaOffset - lonDeg) * D2R; // Counter-clockwise zodiac
    return [r * Math.cos(ang), y, r * Math.sin(ang)];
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

  function setState(nextAstro, nextTracked, nextOpts, nextTheme) {
    astro = nextAstro;
    tracked = nextTracked;
    if (nextOpts) opts = {...opts, ...nextOpts};
    if (nextTheme) theme = nextTheme;
    recordTrails(nextAstro);
  }

  function setPreset(name) {
    focusMode = false;
    if (name === 'focus' && astro) {
      focusMode = true;
      const g = astro.transit.grahas[tracked];
      const [wx, , wz] = lonToWorld(g.lon, 178, 0);
      targetCam.yaw = Math.atan2(wx, wz) * 0.55;
      targetCam.pitch = 0.56;
      targetCam.dist = 560;
      targetCam.panX = 0;
      targetCam.panY = 12;
      return;
    }
    const p = CAMERA_PRESETS[name] || CAMERA_PRESETS.orrery;
    Object.assign(targetCam, p);
  }

  function zoomBy(delta) {
    targetCam.dist = clamp(targetCam.dist + delta, 400, 1280);
  }

  function resetTrails() {
    lastLonSnap = null;
    trails.forEach((t) => { t.length = 0; });
    if (astro) recordTrails(astro);
  }

  // Spread closely spaced planets slightly in visual angle while keeping radial tick exact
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
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawFrame(now) {
    const tSec = (now - startTs) * 0.001;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    // Smooth camera spring interpolation
    const ease = 0.12;
    cam.yaw += (targetCam.yaw - cam.yaw) * ease;
    cam.pitch += (targetCam.pitch - cam.pitch) * ease;
    cam.dist += (targetCam.dist - cam.dist) * ease;
    cam.panX += (targetCam.panX - cam.panX) * ease;
    cam.panY += (targetCam.panY - cam.panY) * ease;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const isDark = theme === 'cosmos';

    // 1. Atmospheric Backdrop
    if (isDark) {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#161e31');
      bg.addColorStop(0.52, '#0d1220');
      bg.addColorStop(1, '#070a12');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle parallax starfield
      for (const st of STARS) {
        const sx = ((st.x * w - cam.yaw * 42) % w + w) % w;
        const sy = ((st.y * h + cam.pitch * 30) % h + h) % h;
        const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 1.4 + st.phase));
        ctx.fillStyle = `rgba(218, 229, 255, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#fdfbf6');
      bg.addColorStop(0.6, '#f2eee4');
      bg.addColorStop(1, '#e4ded0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    if (!astro) return;
    const {natal, transit, activeDasha} = astro;
    const trackedG = transit.grahas[tracked];

    // Subtle center ambient halo beneath ecliptic plane
    const centerP = project(0, -10, 0, w, h);
    if (centerP) {
      const glowR = 260 * centerP.scale;
      const gHalo = ctx.createRadialGradient(centerP.x, centerP.y, 12, centerP.x, centerP.y, glowR);
      if (isDark) {
        gHalo.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
        gHalo.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
        gHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        gHalo.addColorStop(0, 'rgba(200, 62, 29, 0.09)');
        gHalo.addColorStop(0.6, 'rgba(180, 140, 72, 0.04)');
        gHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = gHalo;
      ctx.beginPath();
      ctx.arc(centerP.x, centerP.y, glowR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Outer 27-Nakshatra Lunar Mansion Ring (R = 264..294)
    if (opts.showNakshatras) {
      const birthNak = natal.grahas[1].nakshatra;
      const currNak = transit.grahas[1].nakshatra;
      for (let i = 0; i < 27; i++) {
        const a0 = i * (360 / 27);
        const a1 = (i + 1) * (360 / 27);
        let fill = isDark
          ? i % 2 === 0 ? 'rgba(148, 163, 184, 0.06)' : 'rgba(15, 23, 42, 0.25)'
          : i % 2 === 0 ? 'rgba(180, 150, 96, 0.11)' : 'rgba(255, 253, 249, 0.55)';
        if (i === birthNak) fill = isDark ? 'rgba(249, 115, 22, 0.34)' : 'rgba(200, 62, 29, 0.24)';
        else if (i === currNak) fill = isDark ? 'rgba(56, 189, 248, 0.32)' : 'rgba(2, 132, 199, 0.22)';
        const stroke = isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(160, 150, 132, 0.38)';
        drawFilledArcBand(264, 294, a0, a1, -4, w, h, fill, stroke, 0.7);

        const [tx, ty, tz] = lonToWorld((a0 + a1) / 2, 279, -3);
        const tp = project(tx, ty, tz, w, h);
        if (tp && tp.scale > 0.72) {
          ctx.font = `${i === birthNak || i === currNak ? '800' : '600'} ${Math.max(7.5, 8.2 * tp.scale).toFixed(1)}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle =
            i === birthNak ? (isDark ? '#fb923c' : '#c83e1d')
            : i === currNak ? (isDark ? '#38bdf8' : '#0284c7')
            : isDark ? 'rgba(203, 213, 225, 0.65)' : 'rgba(90, 96, 108, 0.78)';
          ctx.fillText(NAKSHATRAS[i].name.slice(0, 4), tp.x, tp.y);
        }
      }
    }

    // 3. 12-Rashi Sculpted Zodiac Band (R = 216..264)
    for (let r = 0; r < 12; r++) {
      const a0 = r * 30;
      const a1 = (r + 1) * 30;
      const hNum = mod(r - natal.lagna.rashi, 12) + 1;
      const isLagnaR = r === natal.lagna.rashi;
      const isTrackedR = r === trackedG.rashi;
      const bindus = natal.bindusByRashi[r];

      let fill = isDark
        ? r % 2 === 0 ? 'rgba(30, 41, 59, 0.56)' : 'rgba(15, 23, 42, 0.64)'
        : r % 2 === 0 ? 'rgba(246, 242, 232, 0.85)' : 'rgba(255, 253, 249, 0.92)';
      if (isTrackedR) fill = isDark ? 'rgba(249, 115, 22, 0.22)' : 'rgba(200, 62, 29, 0.14)';
      else if (isLagnaR) fill = isDark ? 'rgba(234, 179, 8, 0.18)' : 'rgba(180, 83, 9, 0.12)';

      const stroke = isDark ? 'rgba(203, 213, 225, 0.24)' : 'rgba(155, 147, 130, 0.55)';
      drawFilledArcBand(216, 264, a0, a1, 0, w, h, fill, stroke, 1.0);

      // Subtle inner house spoke (very faint so center stays clean)
      const [sx, sy, sz] = lonToWorld(a0, 216, 0);
      const [ex, ey, ez] = lonToWorld(a0, 90, 0);
      const sp = project(sx, sy, sz, w, h);
      const ep = project(ex, ey, ez, w, h);
      if (sp && ep) {
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(ep.x, ep.y);
        ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.10)' : 'rgba(160, 152, 136, 0.24)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Rashi Code + House Label on ecliptic plane
      const [lx, ly, lz] = lonToWorld(a0 + 15, 239, 1.5);
      const lp = project(lx, ly, lz, w, h);
      if (lp) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${Math.max(9.5, 11.2 * lp.scale).toFixed(1)}px Inter, sans-serif`;
        ctx.fillStyle = isLagnaR
          ? (isDark ? '#fbbf24' : '#c83e1d')
          : isDark ? '#f1f5f9' : '#1e2430';
        ctx.fillText(`${RASHIS[r].glyph} ${RASHIS[r].code}`, lp.x, lp.y - 5.5 * lp.scale);

        ctx.font = `700 ${Math.max(7.5, 8.4 * lp.scale).toFixed(1)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.88)' : '#5a606c';
        ctx.fillText(`H${hNum}${opts.showBindus ? ` · ${bindus}b` : ''}`, lp.x, lp.y + 6.5 * lp.scale);
      }
    }

    // 4. Concentric Orbital Track Rings (Outer Gochara R=178, Mid Dash R=144, Inner Natal R=112, Medallion R=64)
    drawRingPolyline(216, 0, 96, w, h, isDark ? 'rgba(251, 191, 36, 0.34)' : 'rgba(180, 140, 72, 0.55)', 1.5);
    drawRingPolyline(178, 0, 96, w, h, isDark ? 'rgba(56, 189, 248, 0.26)' : 'rgba(148, 142, 128, 0.45)', 1.2);
    drawRingPolyline(144, 0, 84, w, h, isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(168, 162, 148, 0.32)', 0.9, [4, 5]);
    if (opts.showNatal) {
      drawRingPolyline(112, 0, 84, w, h, isDark ? 'rgba(249, 115, 22, 0.22)' : 'rgba(180, 140, 72, 0.38)', 1.0);
    }
    drawRingPolyline(64, 2, 64, w, h, isDark ? 'rgba(251, 191, 36, 0.42)' : 'rgba(200, 62, 29, 0.42)', 1.5);

    // 5. Udaya Lagna (Eastern Horizon) 3D Golden-Vermilion Pointer Beacon
    const [lag1x, lag1y, lag1z] = lonToWorld(natal.lagna.lon, 296, 2);
    const [lag2x, lag2y, lag2z] = lonToWorld(natal.lagna.lon, 206, 2);
    const [lagOppx, lagOppy, lagOppz] = lonToWorld(mod(natal.lagna.lon + 180, 360), 216, 0);
    const pLag1 = project(lag1x, lag1y, lag1z, w, h);
    const pLag2 = project(lag2x, lag2y, lag2z, w, h);
    const pLagOpp = project(lagOppx, lagOppy, lagOppz, w, h);
    if (pLag1 && pLag2 && pLagOpp) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = isDark ? 'rgba(251, 146, 60, 0.24)' : 'rgba(200, 62, 29, 0.22)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(pLag2.x, pLag2.y);
      ctx.lineTo(pLagOpp.x, pLagOpp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = isDark ? '#fb923c' : '#c83e1d';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pLag1.x, pLag1.y);
      ctx.lineTo(pLag2.x, pLag2.y);
      ctx.stroke();
      ctx.restore();

      const [lbx, lby, lbz] = lonToWorld(natal.lagna.lon, 314, 12);
      const pLb = project(lbx, lby, lbz, w, h);
      if (pLb) {
        const bw = 48 * clamp(pLb.scale, 0.8, 1.15);
        const bh = 18 * clamp(pLb.scale, 0.8, 1.15);
        ctx.fillStyle = isDark ? '#ea580c' : '#c83e1d';
        ctx.beginPath();
        ctx.roundRect(pLb.x - bw / 2, pLb.y - bh / 2, bw, bh, 9);
        ctx.fill();
        ctx.font = `800 ${Math.max(8, 8.8 * pLb.scale).toFixed(1)}px Inter, sans-serif`;
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LAGNA', pLb.x, pLb.y + 0.5);
      }
    }

    // 6. Rahu–Ketu Braided Luminous Eclipse Nodal Axis
    const transitDrawLon = spreadAngles(transit.grahas, 11.5);
    const natalDrawLon = spreadAngles(natal.grahas, 12.5);
    const rahuLon = transitDrawLon.get(7);
    const ketuLon = transitDrawLon.get(8);
    const [rx, ry, rz] = lonToWorld(rahuLon, 178, 16);
    const [kx, ky, kz] = lonToWorld(ketuLon, 178, 16);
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
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.lineTo(pk.x, pk.y);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Dynamic Luminous Orbital Motion Trails (streaks visibly during Play or Period Warp!)
    if (opts.showTrails) {
      for (let i = 0; i < 9; i++) {
        const arr = trails[i];
        if (arr.length < 2) continue;
        const g = transit.grahas[i];
        const col = isDark ? mixWhite(g.color, 0.25) : g.color;
        for (let k = 1; k < arr.length; k++) {
          const a = arr[k - 1];
          const b = arr[k];
          let d = Math.abs(b - a);
          if (d > 180) continue; // skip wrap seam
          const frac = k / arr.length;
          const [x0, y0, z0] = lonToWorld(a, 178, 16);
          const [x1, y1, z1] = lonToWorld(b, 178, 16);
          const p0 = project(x0, y0, z0, w, h);
          const p1 = project(x1, y1, z1, w, h);
          if (!p0 || !p1) continue;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = hexToRgba(g.color, (i === tracked ? 0.65 : 0.36) * frac);
          ctx.lineWidth = (i === tracked ? 3.2 : 1.9) * frac * p1.scale;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }
    }

    // 8. Selective Elevated 3D Bezier Drishti Light Arcs (ONLY for tracked planet — zero internal clutter!)
    if (opts.showDrishti && trackedG) {
      const fromLon = transitDrawLon.get(tracked);
      const [fx, fy, fz] = lonToWorld(fromLon, 178, 18);
      const pf = project(fx, fy, fz, w, h);
      const arcCol = isDark ? mixWhite(trackedG.color, 0.32) : trackedG.color;
      for (const rIdx of trackedG.aspectedRashis) {
        const targetLon = rIdx * 30 + 15;
        const [tx, ty, tz] = lonToWorld(targetLon, 214, 4);
        // Elevated mid-control point arching gracefully over the center
        const [mx, my, mz] = [((fx + tx) * 0.32), 78, ((fz + tz) * 0.32)];
        const pt = project(tx, ty, tz, w, h);
        const pm = project(mx, my, mz, w, h);
        if (!pf || !pt || !pm) continue;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pf.x, pf.y);
        ctx.quadraticCurveTo(pm.x, pm.y, pt.x, pt.y);
        ctx.strokeStyle = hexToRgba(trackedG.color, isDark ? 0.68 : 0.56);
        ctx.lineWidth = 2.0;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        // Glowing landing pulse dot on aspected house cusp
        ctx.fillStyle = arcCol;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 * pt.scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 9. Depth-Sorted 3D Render Queue: Bindu Crystal Columns + Natal Anchors + 9 Luminous 3D Navagrahas
    const queue = [];

    // 9a. 3D Extruded Ashtakavarga Bindu Pillars (rising outside each Rashi center)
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
            const pw = 6.5 * pb.scale;
            const grad = ctx.createLinearGradient(pb.x, pb.y, pt.x, pt.y);
            grad.addColorStop(0, hexToRgba(col, isDark ? 0.25 : 0.30));
            grad.addColorStop(1, hexToRgba(col, isDark ? 0.88 : 0.82));
            ctx.strokeStyle = grad;
            ctx.lineWidth = pw;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pb.x, pb.y);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
          },
        });
      }
    }

    // 9b. Inner Natal Birth Crystal Anchors (R = 112)
    if (opts.showNatal) {
      for (const g of natal.grahas) {
        const dLon = natalDrawLon.get(g.i);
        const isSel = g.i === tracked;
        const [wx, wy, wz] = lonToWorld(dLon, 112, isSel ? 9 : 5);
        const p = project(wx, wy, wz, w, h);
        if (!p) continue;
        queue.push({
          depth: p.depth,
          draw: () => {
            const rad = (isSel ? 9.5 : 7.5) * p.scale;
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.86)' : '#fffdf9';
            ctx.fill();
            ctx.lineWidth = isSel ? 2.4 : 1.5;
            ctx.strokeStyle = isDark ? mixWhite(g.color, 0.22) : g.color;
            ctx.stroke();
            ctx.font = `800 ${Math.max(7, 7.6 * p.scale).toFixed(1)}px Inter, sans-serif`;
            ctx.fillStyle = isDark ? mixWhite(g.color, 0.35) : g.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(g.code, p.x, p.y + 0.5);
            ctx.restore();
          },
        });
      }
    }

    // 9c. Outer 9 Luminous 3D Transit Navagraha Spheres (R = 178, elevated Y = 18..26)
    hitTargets = [];
    const pulse = 0.5 + 0.5 * Math.sin(tSec * 3.4);
    for (const g of transit.grahas) {
      const dLon = transitDrawLon.get(g.i);
      const isSel = g.i === tracked;
      const isHov = g.i === hoveredGraha;
      const elev = isSel ? 26 + pulse * 3 : 18;
      const [wx, wy, wz] = lonToWorld(dLon, 178, elev);
      const [gx, gy, gz] = lonToWorld(dLon, 178, 0);
      const p = project(wx, wy, wz, w, h);
      const pg = project(gx, gy, gz, w, h);
      if (!p || !pg) continue;

      const rad = GRAHA_RADII[g.i] * (isSel ? 1.24 : isHov ? 1.12 : 1.0) * p.scale;
      hitTargets.push({id: g.i, x: p.x, y: p.y, r: Math.max(16, rad + 6), depth: p.depth});

      queue.push({
        depth: p.depth,
        draw: () => {
          // Ground shadow + stem dropping onto ecliptic plane (gives unmistakable 3D floating depth!)
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(pg.x, pg.y, rad * 0.72, rad * 0.32, 0, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.52)' : 'rgba(22, 24, 29, 0.14)';
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(pg.x, pg.y);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = hexToRgba(g.color, isSel ? 0.75 : 0.32);
          ctx.lineWidth = isSel ? 1.6 : 1.0;
          ctx.stroke();

          // Luminous aura glow
          const auraR = rad * (isSel ? 2.45 : 1.75);
          const aura = ctx.createRadialGradient(p.x, p.y, rad * 0.25, p.x, p.y, auraR);
          aura.addColorStop(0, hexToRgba(g.color, isSel ? (isDark ? 0.55 : 0.32) : (isDark ? 0.26 : 0.14)));
          aura.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
          ctx.fill();

          // Back half of Shani's tilted 3D ring
          if (g.i === 6) {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rad * 1.9, rad * 0.56, -0.32, Math.PI, Math.PI * 2);
            ctx.strokeStyle = isDark ? 'rgba(147, 197, 253, 0.72)' : 'rgba(29, 78, 216, 0.55)';
            ctx.lineWidth = Math.max(2, 2.8 * p.scale);
            ctx.stroke();
          }

          // 3D Lit Specular Sphere
          const spGrad = ctx.createRadialGradient(
            p.x - rad * 0.34,
            p.y - rad * 0.36,
            rad * 0.1,
            p.x,
            p.y,
            rad,
          );
          spGrad.addColorStop(0, mixWhite(g.color, 0.72));
          spGrad.addColorStop(0.45, isDark ? mixWhite(g.color, 0.12) : g.color);
          spGrad.addColorStop(1, isDark ? '#0b1020' : hexToRgba(g.color, 0.92));
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fillStyle = spGrad;
          ctx.fill();

          // Selection targeting ring
          if (isSel || isHov) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad + 4.5 + (isSel ? pulse * 1.8 : 0), 0, Math.PI * 2);
            ctx.strokeStyle = isDark ? '#fde68a' : '#16181d';
            ctx.lineWidth = isSel ? 2.0 : 1.3;
            ctx.setLineDash(isSel ? [] : [3, 3]);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Front half of Shani's tilted 3D ring
          if (g.i === 6) {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rad * 1.9, rad * 0.56, -0.32, 0, Math.PI);
            ctx.strokeStyle = isDark ? 'rgba(191, 219, 254, 0.92)' : 'rgba(29, 78, 216, 0.78)';
            ctx.lineWidth = Math.max(2, 2.8 * p.scale);
            ctx.stroke();
          }

          // Crisp glyph inside sphere
          ctx.font = `800 ${Math.max(8, rad * 0.78).toFixed(1)}px Inter, sans-serif`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(g.code + (g.retro && g.i < 7 ? '*' : ''), p.x, p.y + 0.5);

          // Floating readable callout pill above orb
          const pillText = isSel ? `${g.sanskrit} ${Math.floor(g.degInRashi)}°` : g.sanskrit;
          ctx.font = `${isSel ? '800' : '700'} ${Math.max(9.5, (isSel ? 11 : 9.8) * p.scale).toFixed(1)}px Inter, sans-serif`;
          const tw = ctx.measureText(pillText).width + 12;
          const th = 16 * clamp(p.scale, 0.82, 1.12);
          const py = p.y - rad - th * 0.72 - 3;
          ctx.fillStyle = isSel
            ? (isDark ? 'rgba(234, 88, 12, 0.92)' : '#16181d')
            : isDark ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 253, 249, 0.88)';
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

    // Painter's algorithm: farthest depth drawn first, closest drawn last!
    queue.sort((a, b) => b.depth - a.depth);
    for (const item of queue) item.draw();

    // 10. Center Kala-Chakra Live Core Medallion
    const cTop = project(0, 4, 0, w, h);
    if (cTop) {
      const mr = 58 * cTop.scale;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cTop.x, cTop.y, mr, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? 'rgba(12, 18, 32, 0.84)' : 'rgba(255, 253, 249, 0.92)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = isDark ? 'rgba(251, 191, 36, 0.45)' : 'rgba(196, 188, 170, 0.9)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.max(10, 12.5 * cTop.scale).toFixed(1)}px Inter, sans-serif`;
      ctx.fillStyle = isDark ? '#f8fafc' : '#16181d';
      ctx.fillText(trackedG.sanskrit.toUpperCase(), cTop.x, cTop.y - 16 * cTop.scale);

      ctx.font = `700 ${Math.max(8.5, 9.8 * cTop.scale).toFixed(1)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isDark ? '#fb923c' : '#c83e1d';
      ctx.fillText(`${trackedG.rashiName} ${trackedG.degFormatted}`, cTop.x, cTop.y - 1 * cTop.scale);

      ctx.font = `700 ${Math.max(7.5, 8.5 * cTop.scale).toFixed(1)}px Inter, sans-serif`;
      ctx.fillStyle = isDark ? '#94a3b8' : '#5a606c';
      ctx.fillText(`H${trackedG.house} · ${BHAVA_DOMAINS[trackedG.house - 1].short.split(' ')[0]}`, cTop.x, cTop.y + 13 * cTop.scale);

      ctx.font = `700 ${Math.max(7.5, 8.2 * cTop.scale).toFixed(1)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isDark ? '#38bdf8' : '#0284c7';
      ctx.fillText(activeDasha.shortCode, cTop.x, cTop.y + 27 * cTop.scale);
      ctx.restore();
    }
  }

  // Smooth 60 FPS loop (pauses automatically when canvas hidden or disconnected)
  function loop(now) {
    if (canvas.isConnected && canvas.offsetParent !== null) {
      drawFrame(now);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  // Interactive Pointer Controls (Natural non-reversed orbit + right/shift pan + click hit-test)
  let drag = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    drag = {
      x: e.clientX,
      y: e.clientY,
      x0: e.clientX,
      y0: e.clientY,
      mode: e.button === 2 || e.shiftKey ? 'pan' : 'orbit',
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 5) drag.moved = true;

      if (drag.mode === 'pan') {
        // Direct 1:1 screen-aligned pan (NEVER reversed!)
        targetCam.panX = clamp(targetCam.panX + dx, -260, 260);
        targetCam.panY = clamp(targetCam.panY + dy, -200, 200);
      } else {
        // Natural turntable orbit: drag right turns front edge right; drag down tilts sky toward viewer
        targetCam.yaw += dx * 0.0065;
        targetCam.pitch = clamp(targetCam.pitch + dy * 0.0065, 0.16, 1.50);
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      return;
    }

    // Hover hit-test over 3D planet spheres
    let best = -1;
    let bestDepth = Infinity;
    for (const ht of hitTargets) {
      if (Math.hypot(lx - ht.x, ly - ht.y) <= ht.r && ht.depth < bestDepth) {
        best = ht.id;
        bestDepth = ht.depth;
      }
    }
    if (best !== hoveredGraha) {
      hoveredGraha = best;
      canvas.style.cursor = best >= 0 ? 'pointer' : 'grab';
      if (onHoverGraha) onHoverGraha(best);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const wasClick = !drag.moved;
    drag = null;
    if (wasClick) {
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      let best = -1;
      let bestDepth = Infinity;
      for (const ht of hitTargets) {
        if (Math.hypot(lx - ht.x, ly - ht.y) <= ht.r && ht.depth < bestDepth) {
          best = ht.id;
          bestDepth = ht.depth;
        }
      }
      if (best >= 0 && onSelectGraha) onSelectGraha(best);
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
    zoomBy,
    resetTrails,
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
